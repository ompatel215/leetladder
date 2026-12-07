#!/usr/bin/env python3
"""Check problem files before they ship: python3 -I scripts/verify.py [src/problems/x.json ...]

Uses the same judge as the app (src/harness.py). For each problem:
  - every field is present and sane (tests, examples, hints, line notes, generator)
  - the reference solution passes every hand-written test and example
  - the brute-force solution passes them too, and agrees with the reference on 300 random inputs
    (two independent implementations agreeing is our main evidence that the reference is right)
  - the reference handles the maximum-size inputs quickly; the brute force's time is reported
"""
import glob, importlib.util, json, os, random, signal, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('harness', os.path.join(ROOT, 'src', 'harness.py'))
H = importlib.util.module_from_spec(spec)
spec.loader.exec_module(H)

CROSS_CHECKS = 300
REF_BIG_LIMIT_MS = 1500  # CPython; the browser is ~2-3x slower
BRUTE_BIG_TIMEOUT_S = 8


class Timeout(Exception):
    pass


def _alarm(*_):
    raise Timeout()


def run_all(code, p, cases):
    ns, target = H._load(code, p)
    return ns, [H._call(ns, target, p, c) for c in cases]


def verify(path):
    errors, notes = [], []
    p = json.load(open(path))
    pid = p.get('id', os.path.basename(path))

    need = ['id', 'title', 'difficulty', 'pattern', 'leetcodeUrl', 'videoUrl', 'description', 'starter', 'fn',
            'tests', 'hints', 'brute', 'solution', 'lineNotes', 'complexity', 'generator']
    missing = [k for k in need if not p.get(k)]
    if missing:
        return [f'missing fields: {missing}'], notes
    if os.path.basename(path) != pid + '.json':
        errors.append('file name must be <id>.json')
    if p['difficulty'] not in ('Easy', 'Medium', 'Hard'):
        errors.append('difficulty must be Easy/Medium/Hard')
    d = p['description']
    design = bool(p.get('design'))
    if not d.get('statement') or not d.get('constraints'):
        errors.append('description needs statement and constraints')
    if len(d.get('examples', [])) < (1 if design else 2):
        errors.append('need at least 2 examples (1 for design problems)')
    if len(p['tests']) < (4 if design else 6):
        errors.append(f"need at least {4 if design else 6} hand-written tests, have {len(p['tests'])}")
    if len(p['hints']) < 3:
        errors.append('need at least 3 hints')
    if not set(p['complexity']) >= {'time', 'space'}:
        errors.append('complexity needs time and space')
    lines = p['solution'].split('\n')
    for k in p['lineNotes']:
        if not (k.isdigit() and 1 <= int(k) <= len(lines) and lines[int(k) - 1].strip()):
            errors.append(f'lineNotes key {k} does not point at a non-blank solution line')
    marker = f"class {p['fn']}" if design or 'class Solution' not in p['starter'] else f"def {p['fn']}("
    if marker not in p['starter']:
        errors.append(f'starter must contain "{marker}"')
    try:
        compile(H.PRELUDE + (p.get('prelude') or '') + '\n' + p['starter'], 'starter', 'exec')
    except SyntaxError as e:
        errors.append(f'starter does not compile: {e}')
    if errors:
        return errors, notes

    # hand-written tests and examples, for both reference and brute force
    cases = p['tests'] + d['examples']
    alts = [(f"approach '{a['name']}'", a['code']) for a in p.get('approaches', [])]
    for label, code in [('solution', p['solution']), ('brute', p['brute'])] + alts:
        try:
            ns, outs = run_all(code, p, cases)
        except Exception as e:
            errors.append(f'{label} crashed on a hand-written case: {type(e).__name__}: {e}')
            continue
        for c, got in zip(cases, outs):
            if not H._same(p, ns, c, got, c['expected']):
                errors.append(f'{label} disagrees with expected on {json.dumps(c)[:200]}: got {json.dumps(got, default=repr)[:200]}')
                break
            json.dumps(got, default=repr)
    if errors:
        return errors, notes

    # random cross-check: brute vs reference
    gen = H._generator(p)
    rns, ref = H._load(p['solution'], p)
    bns, brute = H._load(p['brute'], p)
    others = [(label, *H._load(code, p)) for label, code in alts]
    rng = random.Random(7)
    for i in range(CROSS_CHECKS):
        case = H._case(p, gen(rng, False))
        try:
            exp = H._call(rns, ref, p, case)
            for label, ans, alt in others:  # alternative approaches must agree with the reference too
                if not H._same(p, rns, case, H._call(ans, alt, p, case), exp):
                    errors.append(f'{label} disagrees with solution on random case {json.dumps(case)[:300]}')
            if errors:
                break
            got = H._call(bns, brute, p, case)
        except Exception as e:
            errors.append(f'random case crashed: {type(e).__name__}: {e} on {json.dumps(case)[:200]}')
            break
        if not H._same(p, rns, case, got, exp):
            errors.append(f'brute and solution disagree on random case {json.dumps(case)[:300]}: '
                          f'solution {json.dumps(exp, default=repr)[:150]} vs brute {json.dumps(got, default=repr)[:150]}')
            break
    if errors:
        return errors, notes

    # maximum-size inputs
    rng = random.Random(2)
    bigs = [H._case(p, gen(rng, True)) for _ in range(H.BIG_CASES)]
    t = time.perf_counter()
    try:
        exps = [H._call(rns, ref, p, c) for c in bigs]
    except RecursionError:
        return ['reference hit the recursion limit on a big input: keep recursion depth under ~2000'], notes
    ref_ms = (time.perf_counter() - t) * 1000
    if ref_ms > REF_BIG_LIMIT_MS:
        errors.append(f'reference takes {ref_ms:.0f}ms on big inputs (limit {REF_BIG_LIMIT_MS}ms): shrink them')
    # Alternatives are shown as valid answers, so they must also pass the app's speed check on big inputs.
    for label, ans, alt in others:
        t = time.perf_counter()
        outs = [H._call(ans, alt, p, c) for c in bigs]
        ms = (time.perf_counter() - t) * 1000
        if any(not H._same(p, rns, c, o, e) for c, o, e in zip(bigs, outs, exps)):
            errors.append(f'{label} is wrong on a big input')
        elif ms > H.SLOW_FACTOR * ref_ms + H.SLOW_GRACE_MS:
            errors.append(f'{label} is too slow on big inputs ({ms:.0f}ms vs ref {ref_ms:.0f}ms)')
        else:
            notes.append(f'{label} {ms:.0f}ms')
    signal.signal(signal.SIGALRM, _alarm)
    signal.alarm(BRUTE_BIG_TIMEOUT_S)
    t = time.perf_counter()
    try:
        for c, e in zip(bigs, exps):
            got = H._call(bns, brute, p, c)
            if not H._same(p, rns, c, got, e):
                errors.append('brute and solution disagree on a big input')
        brute_ms = (time.perf_counter() - t) * 1000
        notes.append(f'big: ref {ref_ms:.0f}ms, brute {brute_ms:.0f}ms ({brute_ms / max(ref_ms, 1):.0f}x)')
    except Timeout:
        notes.append(f'big: ref {ref_ms:.0f}ms, brute >{BRUTE_BIG_TIMEOUT_S}s (too slow, as intended)')
    except RecursionError:
        notes.append(f'big: ref {ref_ms:.0f}ms, brute hit recursion limit')
    finally:
        signal.alarm(0)
    return errors, notes


def main():
    paths = sys.argv[1:] or sorted(glob.glob(os.path.join(ROOT, 'src', 'problems', '*.json')))
    bad = 0
    for path in paths:
        try:
            errors, notes = verify(path)
        except Exception as e:
            errors, notes = [f'verifier crashed: {type(e).__name__}: {e}'], []
        name = os.path.basename(path)[:-5]
        if errors:
            bad += 1
            print(f'FAIL {name}')
            for e in errors:
                print(f'   - {e}')
        else:
            print(f'ok   {name}  ' + '; '.join(notes))
    print(f'\n{len(paths) - bad}/{len(paths)} problems pass')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
