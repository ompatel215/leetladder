# Shared judge. Runs in the browser (Pyodide worker, see runner.worker.ts) and in CPython
# (scripts/verify.py), so the app and the content checks can never disagree.
#
# A problem's tests are hand-written cases plus, when it has a generator, RANDOM_CASES small random
# inputs and BIG_CASES maximum-size inputs whose expected outputs come from the reference solution.
import copy, inspect, json, linecache, random, sys, time, traceback

RANDOM_CASES = 40
BIG_CASES = 2
SLOW_FACTOR = 10  # a big-input run may take this many times the reference...
SLOW_GRACE_MS = 1000  # ...plus this much, before it's "too slow"

# Names LeetCode's Python environment provides, plus the node classes its problems use.
PRELUDE = '''
from typing import *
from collections import *
import heapq, math, bisect, itertools, functools, string, re, random  # what LeetCode pre-imports
from functools import cache, lru_cache
from math import inf

__nodes__ = []  # every node stays alive until the judge unlinks it (see _unlink)

class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next
        __nodes__.append(self)

class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right
        __nodes__.append(self)
'''

# Helpers available to every problem's generator: gen(rng, big) -> args list (or {'ops','args'}).
GEN_HELPERS = '''
def rand_ints(rng, n, lo, hi):
    return [rng.randint(lo, hi) for _ in range(n)]

def rand_str(rng, n, alphabet='abc'):
    return ''.join(rng.choice(alphabet) for _ in range(n))

def _level_order(vals, left, right):
    out, q, k = [], [0], 0
    while k < len(q):
        x = q[k]
        k += 1
        if x == -1:
            out.append(None)
            continue
        out.append(vals[x])
        q += [left[x], right[x]]
    while out and out[-1] is None:
        out.pop()
    return out

def rand_tree(rng, n, lo=-100, hi=100):
    """Random binary tree as a LeetCode level-order list; expected depth O(log n)."""
    if n == 0:
        return []
    vals = [rng.randint(lo, hi) for _ in range(n)]
    left, right = [-1] * n, [-1] * n
    for i in range(1, n):
        while True:
            par = rng.randrange(i)
            side = left if rng.random() < 0.5 else right
            if side[par] == -1:
                side[par] = i
                break
    return _level_order(vals, left, right)

def rand_bst(rng, n, lo=-1000, hi=1000):
    """Random BST of n distinct values (random insertion order), as a level-order list."""
    if n == 0:
        return []
    if hi - lo < 2**30:
        vals = rng.sample(range(lo, hi + 1), n)
    else:  # Pyodide is 32-bit: len() of a range this wide overflows
        seen = set()
        while len(seen) < n:
            seen.add(rng.randint(lo, hi))
        vals = list(seen)
        rng.shuffle(vals)
    left, right = [-1] * n, [-1] * n
    for i in range(1, n):
        cur = 0
        while True:
            side = left if vals[i] < vals[cur] else right
            if side[cur] == -1:
                side[cur] = i
                break
            cur = side[cur]
    return _level_order(vals, left, right)
'''

sys.setrecursionlimit(5000)


def _to_list(ns, vals):
    head = None
    for v in reversed(vals):
        head = ns['ListNode'](v, head)
    return head


def _from_list(node, limit=200_000):
    out = []
    while node is not None and len(out) < limit:
        out.append(node.val)
        node = node.next
    return out


def _to_tree(ns, vals):
    if not vals or vals[0] is None:
        return None
    T = ns['TreeNode']
    it = iter(vals)
    root = T(next(it))
    q = [root]
    i = 0
    while i < len(q):
        n = q[i]
        i += 1
        for side in ('left', 'right'):
            v = next(it, StopIteration)
            if v is StopIteration:
                return root
            if v is not None:
                child = T(v)
                setattr(n, side, child)
                q.append(child)
    return root


def _from_tree(root):
    out, q, i = [], [root], 0
    while i < len(q):
        n = q[i]
        i += 1
        if n is None:
            out.append(None)
            continue
        out.append(n.val)
        q += [n.left, n.right]
    while out and out[-1] is None:
        out.pop()
    return out


# kind -> (decode JSON into objects, encode result back to JSON). A problem's prelude may add more
# by defining __adapters__ = {'name': (decode, encode)}.
def _adapters(ns):
    return {
        'list': (lambda v: _to_list(ns, v), _from_list),
        'tree': (lambda v: _to_tree(ns, v), _from_tree),
        'nodeval': (None, lambda n: None if n is None else n.val),
        **ns.get('__adapters__', {}),
    }


def _load(code, p):
    # __decode__/__encode__ let a prelude's __invoke__ reuse the built-in adapters.
    ns = {'__decode__': lambda kind, v: _adapters(ns)[kind][0](v), '__encode__': lambda kind, v: _adapters(ns)[kind][1](v)}
    exec(PRELUDE + (p.get('prelude') or ''), ns)
    # Named and registered with linecache, so tracebacks point at the learner's own lines like a terminal would.
    linecache.cache[USER_FILE] = (len(code), None, code.splitlines(True), USER_FILE)
    exec(compile(code, USER_FILE, 'exec'), ns)
    if p.get('checker'):
        exec(p['checker'], ns)  # defines __check__(args, got, expected)
    # Design problems (and Codec-style problems with no Solution class) target the class itself.
    target = ns[p['fn']] if p.get('design') or 'Solution' not in ns else getattr(ns['Solution'](), p['fn'])
    return ns, target


# Freeing a long node chain recurses once per node, which overflows Pyodide's small stack and kills
# the interpreter. So nodes are never freed mid-run; afterwards their links are cleared first.
def _unlink(ns):
    nodes = ns.get('__nodes__', [])
    for n in nodes:
        n.__dict__.clear()
    nodes.clear()


def _call(ns, target, p, case):
    try:
        return _call_raw(ns, target, p, case)
    finally:
        _unlink(ns)


def _call_raw(ns, target, p, case):
    args = copy.deepcopy(case['args'])
    if '__invoke__' in ns:  # escape hatch for unusual signatures (e.g. LCA's node arguments, Codec round trips)
        return ns['__invoke__'](target, args)
    if p.get('design'):
        obj = target(*args[0])
        return [None] + [getattr(obj, op)(*a) for op, a in zip(case['ops'][1:], args[1:])]
    ad = p.get('adapt') or {}
    A = _adapters(ns)
    kinds = (ad.get('args') or []) + [None] * len(args)
    real = [A[k][0](a) if k else a for k, a in zip(kinds, args)]
    # JSON from the browser loses "2.0" -> 2; restore floats where the signature asks for one (Pow(x, n))
    params = list(inspect.signature(target).parameters.values())
    real = [float(a) if type(a) is int and i < len(params) and params[i].annotation in (float, 'float') else a
            for i, a in enumerate(real)]
    res = target(*real)
    if 'inplace' in ad:  # function mutates an argument and returns None; judge the argument
        i = ad['inplace']
        return A[kinds[i]][1](real[i]) if kinds[i] else real[i]
    return A[ad['ret']][1](res) if ad.get('ret') else res


def _close(a, b):
    if isinstance(a, float) or isinstance(b, float):
        return isinstance(a, (int, float)) and isinstance(b, (int, float)) and abs(a - b) <= 1e-5
    if isinstance(a, (list, tuple)) and isinstance(b, (list, tuple)):
        return len(a) == len(b) and all(_close(x, y) for x, y in zip(a, b))
    return a == b


def _same(p, ns, case, got, exp):
    if '__check__' in ns:
        return bool(ns['__check__'](copy.deepcopy(case['args']), got, exp))
    c = p.get('compare')
    try:
        if c == 'sorted':
            return sorted(got) == sorted(exp)
        if c == 'nested-sorted':
            return sorted(sorted(x) for x in got) == sorted(sorted(x) for x in exp)
        if c == 'float':
            return _close(got, exp)
        if isinstance(got, tuple):
            got = list(got)
        return got == exp
    except Exception:
        return False


def _case(p, generated):
    return generated if p.get('design') else {'args': generated}


def _generator(p):
    g = {}
    exec(PRELUDE + GEN_HELPERS + p['generator'], g)
    return g['gen']


USER_FILE = 'solution.py'


def _trace(e):
    """A Python-style traceback showing only the learner's code (not the judge's frames)."""
    frames = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == USER_FILE]
    tail = ''.join(traceback.format_exception_only(type(e), e))
    if not frames:
        return tail.strip()
    return ('Traceback (most recent call last):\n' + ''.join(traceback.format_list(frames)) + tail).strip()


def _err():
    return _trace(sys.exc_info()[1])


_BIG = {}  # problem id -> (cases, expected outputs, reference ms), filled by 'bench'


def judge(code, problem_json, stage, seed=1):
    p = json.loads(problem_json)
    try:
        ns, target = _load(code, p)
    except Exception:
        return json.dumps({'error': _err()})

    if stage == 'tests':
        results = []
        for case in p['tests']:
            try:
                got = _call(ns, target, p, case)
                results.append({'pass': _same(p, ns, case, got, case['expected']), 'got': got})
            except Exception as e:
                results.append({'pass': False, 'got': None, 'error': _trace(e)})
        return json.dumps({'results': results}, default=repr)

    rns, ref = _load(p['solution'], p)
    gen = _generator(p)

    if stage == 'random':
        rng = random.Random(seed)
        for i in range(RANDOM_CASES):
            case = _case(p, gen(rng, False))
            exp = _call(rns, ref, p, case)
            try:
                got = _call(ns, target, p, case)
                ok = _same(p, ns, case, got, exp)
                err = None
            except Exception as e:
                got, ok, err = None, False, _trace(e)
            if not ok:
                fail = {'case': case, 'expected': exp, 'got': got, 'error': err}
                return json.dumps({'passed': i, 'total': RANDOM_CASES, 'fail': fail}, default=repr)
        return json.dumps({'passed': RANDOM_CASES, 'total': RANDOM_CASES})

    if stage == 'bench':
        rng = random.Random(seed + 1)
        cases = [_case(p, gen(rng, True)) for _ in range(BIG_CASES)]
        t = time.perf_counter()
        outs = [_call(rns, ref, p, c) for c in cases]
        ms = (time.perf_counter() - t) * 1000
        _BIG[p['id']] = (cases, outs, ms)
        return json.dumps({'ms': ms})

    if stage == 'big':
        cases, outs, ref_ms = _BIG[p['id']]
        t = time.perf_counter()
        for case, exp in zip(cases, outs):
            try:
                got = _call(ns, target, p, case)
            except Exception as e:
                return json.dumps({'status': 'fail', 'error': _trace(e)})
            if not _same(p, ns, case, got, exp):
                return json.dumps({'status': 'fail'})
        ms = (time.perf_counter() - t) * 1000
        slow = ms > SLOW_FACTOR * ref_ms + SLOW_GRACE_MS
        return json.dumps({'status': 'slow' if slow else 'pass', 'ms': ms, 'refMs': ref_ms})

    raise ValueError(stage)
