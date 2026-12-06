# ADR-0005: Use one Python judge in both the browser and the content checker

- **Status:** Accepted
- **Date:** 2026-12-06

## Context
Problem files are checked before shipping (on a laptop and in CI, in normal Python), and the app judges learners in the browser (Pyodide). The judging logic is large: linked list/tree adapters, compare modes, design-class replay, generators. If the checker and the app disagree, a problem can "pass the check" and still be broken for users.

## Options considered
| Option | Tradeoff |
|---|---|
| Browser judge in TypeScript, checker in Python | Each is native; two implementations drift |
| **One Python judge, run in both places** | Logic can't disagree; runtime quirks still differ |
| Check only in the browser | One runtime; slow and awkward in CI |

## Decision
`src/harness.py` is the only judge. The app sends its source to the worker at startup; `scripts/verify.py` imports it in CPython. Runtime differences are handled inside it, and a browser test runs every reference solution through every stage in real Pyodide on every PR.

## Consequences
- That browser test found three bugs CPython never shows: freeing a long linked list overflowed Pyodide's stack; a generator overflowed 32-bit WebAssembly; JSON through JavaScript turns `2.0` into `2`, which made Pow(x, n) take 13 s. Fixes and rules for authors are in `docs/PROBLEM_FORMAT.md`.
- The checker runs CPython 3.13 in CI to match Pyodide's Python version.

Code: `src/harness.py`, `scripts/verify.py`, `e2e/app.e2e.ts`
