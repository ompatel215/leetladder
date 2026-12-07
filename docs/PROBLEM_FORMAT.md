# Problem file format

Each problem is one file, `src/problems/<id>.json`. `<id>` is the LeetCode slug (e.g. `two-sum-ii-input-array-is-sorted`).
Check every file with:

```
python3 -I scripts/verify.py src/problems/<id>.json
```

A file ships only when it prints `ok`. The checker uses the same judge as the app (`src/harness.py`).

Reference files: `two-sum.json` (checker + generator), `reverse-linked-list.json` (linked list),
`invert-binary-tree.json` (tree), `min-stack.json` (design class).

## Fields

| field | what |
|---|---|
| `id` | LeetCode slug; the file name must be `<id>.json` |
| `title` | LeetCode's title |
| `difficulty` | `Easy` / `Medium` / `Hard`, same as LeetCode |
| `pattern` | the category slug: `arrays-hashing`, `two-pointers`, `sliding-window`, `stack`, `binary-search`, `linked-list`, `trees`, `heap-priority-queue`, `backtracking`, `tries`, `graphs`, `advanced-graphs`, `1-d-dynamic-programming`, `2-d-dynamic-programming`, `greedy`, `intervals`, `math-geometry`, `bit-manipulation` |
| `leetcodeUrl` | `https://leetcode.com/problems/<id>/` |
| `videoUrl` | `https://www.youtube.com/results?search_query=neetcode+<title words joined by +>` |
| `description` | `{ statement, examples, constraints }` (see below) |
| `starter` | what the editor starts with: LeetCode's exact class/method signature, body `pass` |
| `fn` | method name; for design problems, or Codec-style problems with no `Solution` class, the class name (the judge then passes the class to `__invoke__`) |
| `tests` | 6+ hand-picked cases (4+ for design problems), see "Tests" |
| `hints` | 4 graduated hints: nudge → key insight → pattern name → near-pseudocode |
| `brute` | a simpler, correct solution (usually worse complexity). It's cross-checked against `solution` on 300 random inputs, so it must be correct |
| `solution` | the optimal solution, clean and idiomatic (NeetCode-style). Shown line by line in the walkthrough and used to compute expected outputs for random tests |
| `lineNotes` | `{ "<1-based line number>": "why this line exists" }` for the 4–8 lines that matter |
| `complexity` | `{ "time": "O(n)", "space": "O(1)" }` for `solution`. Use `·` for products (`O(m·n)`) |
| `approaches` | optional: other valid approaches, `[{ "name", "idea", "time", "space", "code" }]`. `solution` is the recommended one (the standard approach interviewers expect); add alternatives only when they're genuinely different and worth knowing (heap vs bucket sort, quickselect). Each must pass every test, agree with `solution` on the random inputs, and pass the app's speed check on big inputs |
| `generator` | Python source defining `gen(rng, big)`, see "Generator" |
| `adapt` | optional: how to convert JSON args/results to node objects, see "Adapters" |
| `compare` | optional: `sorted`, `nested-sorted` (order-insensitive lists) or `float` (1e-5 tolerance) |
| `checker` | optional: Python defining `__check__(args, got, expected) -> bool`, used when many answers are valid |
| `prelude` | optional: Python run before user code (extra classes like `Node`, `__adapters__`, `__invoke__`) |
| `design` | `true` for design-class problems (LRU Cache, Trie, ...) |

## Writing rules
- All code is written for LeetLadder. Don't copy solutions from LeetCode, NeetCode or elsewhere; the approaches themselves are standard algorithms, and the Understand tab credits NeetCode's video for another explanation.
- **Never copy LeetCode's wording.** It's copyrighted and this repo is public. Write the statement fresh in plain, friendly English with the same information: what the inputs mean, what to return, edge rules, and guarantees ("exactly one answer exists"). Example inputs/outputs and constraint numbers are facts and may match LeetCode's.
- `statement` markup: `` `code` ``, `**bold**`, paragraphs separated by a blank line, bullet lines starting with `- ` (a bullet block is its own paragraph).
- `examples`: 2–3 (`{ "args": [...], "expected": ..., "explanation"?: "..." }`), with an explanation on at least the first. Design problems use `{ "ops": [...], "args": [...], "expected": [...] }` like LeetCode.
- `constraints`: LeetCode's ranges, written with `≤` and superscripts (`10⁴`, `2³¹`, `−`).
- `starter` for list/tree problems starts with the commented `ListNode`/`TreeNode` definition (see the reference files). Keep LeetCode's method names and type hints exactly, so code from LeetCode pastes straight in.
- Premium problems (Meeting Rooms, Graph Valid Tree, Walls and Gates, Alien Dictionary, Encode and Decode Strings, Number of Connected Components) use LeetCode's premium signatures.

## Tests
`tests` are hand-picked edge cases, each catching a different mistake: empty or minimal input, single element, all equal, duplicates, negatives/zeros, already sorted or reversed, answer at the very start or end, maximum values. LeetCode's own examples count too. Values must respect the constraints.

## Generator
`gen(rng, big)` returns the argument list (or `{"ops": [...], "args": [...]}` for design problems), using `rng` (a `random.Random`) only.
- `big=False`: **small** random inputs (n around 0–10, small value ranges so duplicates and edge cases come up often). 40 run in the app and 300 in the checker, compared against `solution`.
- `big=True`: **maximum-size** input that catches too-slow solutions. Size it so `solution` takes ≤ ~300 ms in CPython (the checker limit is 1500 ms for both big cases together; the browser is 2–3× slower), and a worse-complexity brute force is ideally 10×+ slower. The checker prints both times.
- Keep recursion depth under ~2000 on big inputs (Pyodide's stack is small): use balanced trees (`rand_tree`, `rand_bst`), and an iterative `solution` when depth would grow with n.
- Every generated input must satisfy the problem's guarantees (e.g. "exactly one answer exists"). If it can't, use a `checker`.
- Available helpers: `rand_ints(rng, n, lo, hi)`, `rand_str(rng, n, alphabet='abc')`, `rand_tree(rng, n, lo, hi)` and `rand_bst(rng, n, lo, hi)` (both return LeetCode level-order lists).

## Adapters
`"adapt": { "args": ["list", null], "ret": "list" }` converts each JSON argument (`null` = leave as is) and the return value:
- `list`: JSON array ↔ `ListNode` chain
- `tree`: LeetCode level-order array (with `null`) ↔ `TreeNode`
- `nodeval`: (return only) a node → its `val`
- `"inplace": i`: the method returns nothing and mutates argument `i`; that argument is judged (e.g. Rotate Image, Reorder List)

Custom adapters go in `prelude` as `__adapters__ = {"name": (decode, encode)}` (encode may be `None` for argument-only adapters). For anything stranger, define `__invoke__(method, args) -> result` in `prelude` and the judge calls it instead; inside it, `__decode__('tree', vals)` / `__encode__('list', head)` reuse the built-in adapters. Examples:
- Linked List Cycle: an argument like `[[3,2,0,-4], 1]` with a `cyclelist` adapter that links the tail to index `pos`.
- Lowest Common Ancestor: `__invoke__` builds the tree, finds the `p`/`q` nodes by value, calls the method and returns the answer's `val`.
- Encode and Decode Strings: `__invoke__` returns `decode(encode(strs))`.
- Clone Graph / Copy List with Random Pointer: define `Node` in `prelude` and adapters to and from adjacency lists or `[val, random_index]` pairs. The checker can also confirm the copy shares no nodes with the input.

## Browser (Pyodide) pitfalls
`verify.py` runs CPython; the app runs 32-bit Pyodide with a small stack. Three things pass the checker but break in the browser:
- A node class defined in `prelude` must end its `__init__` with `__nodes__.append(self)` (as `ListNode`/`TreeNode` do), or freeing a long chain crashes Pyodide.
- No `rng.sample(range(a, b))` with `b - a ≥ 2³⁰`: `len()` overflows on 32-bit. Draw with `randint` into a set instead.
- Float arguments must be annotated `float` in the starter: JSON passing through JavaScript turns `2.0` into `2`.
