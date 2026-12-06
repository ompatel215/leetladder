# ADR-0001: Run learners' Python in the browser, in a Web Worker

- **Status:** Accepted
- **Date:** 2026-12-06

## Context
Learners type Python and need feedback in seconds. Their code can be wrong, loop forever, or print a lot. The app is a static site with no backend, and running strangers' code on a server means paying for and securing a sandbox.

## Options considered
| Option | Tradeoff |
|---|---|
| Server-side sandbox (containers) | Any language, real CPython; but hosting cost, latency, and an attack surface to defend |
| Python compiled to WebAssembly (Pyodide) on the page's main thread | Free and simple; an infinite loop freezes the tab |
| **Pyodide in a Web Worker, killed on timeout** | Free, safe, UI stays responsive; a timeout costs a few seconds to boot a fresh interpreter |
| Transpile Python to JavaScript | Fast; semantics drift from real Python |

## Decision
Pyodide runs in a dedicated Web Worker. The page sends `{code, problem, stage}` messages; a watchdog timer per stage terminates the worker on timeout and the next run boots a new one (a running interpreter can't be interrupted from outside). The worker starts warming up when a problem opens, since loading takes a few seconds.

## Consequences
- No server ever executes user code, so there's nothing to abuse and no per-run cost.
- First run on a device downloads ~12 MB once (then cached, see ADR-0008).
- Browser-only quirks (32-bit WebAssembly, small stack) need their own testing (ADR-0005).
- Revisit if: languages like Java/C++ are added (they'd need a server-side runner).

Code: `src/runner.ts`, `src/runner.worker.ts`
