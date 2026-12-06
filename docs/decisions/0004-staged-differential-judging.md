# ADR-0004: Judge solutions with hand tests, random inputs vs a reference, and a relative speed check

- **Status:** Accepted
- **Date:** 2026-12-06

## Context
A learner's code can pass the 6 hand-picked tests and still be wrong on inputs nobody thought of, or be O(n²) where O(n) is expected. LeetCode catches both with hundreds of hidden tests and time limits. Nobody can hand-write expected outputs for thousands of inputs, and machine speed varies a lot (phones; Pyodide is 2–3× slower than desktop Python).

## Options considered
| Option | Tradeoff |
|---|---|
| Hand tests only | Cheap; weak |
| Big fixed hidden test set with stored outputs | LeetCode-style; huge files, and a fixed time limit doesn't fit every device |
| **Random inputs checked against a reference solution, plus timing relative to the reference** | Strong and device-independent; can't tell O(n log n) from O(n) at small sizes |
| Static complexity analysis of the code | Precise in theory; impractical |

## Decision
Stages run in order and stop at the first failure:
1. Hand-picked tests (shown one by one).
2. 40 seeded random small inputs; the expected output comes from running the reference solution on the same input. A failure shows the exact input.
3. Time the reference on 2 maximum-size inputs in this same browser.
4. Run the learner's code on those inputs: "too slow" if it takes more than 10× the reference + 1 s.

Each stage's watchdog is derived from the measured reference time. If the judge itself crashes (our bug, e.g. a broken generator), the extra stages are skipped instead of failing the learner.

## Consequences
- Wrong-but-lucky and quadratic solutions are caught on any device, without storing outputs.
- The reference solution is the oracle, so it must be right (ADR-0006).
- Known limit: small-input problems (binary search family) can't be told apart by speed (issue #11).

Code: `src/runner.ts` (`runTests`), `src/harness.py` (`judge`)
