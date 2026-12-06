# ADR-0009: Gate every change with path-scoped CI and a protected main branch

- **Status:** Accepted
- **Date:** 2026-12-06

## Context
A change can break the app, a problem file, the judge, or the security policy. The full content check takes ~10 minutes (it deliberately times slow brute forces). Some bugs only appear in a real browser or under the production security headers.

## Options considered
| Option | Tradeoff |
|---|---|
| Run everything on every PR | Simple; slow feedback |
| Fast checks on PRs, the rest nightly | Fast; breakage lands on main first |
| **Scope expensive checks by changed paths, fall back to "everything" for shared code** | Fast and safe; the path rules must stay correct |

## Decision
Three parallel GitHub Actions jobs on every PR:
1. Lint, typecheck, unit tests, production build, bundle budget.
2. `verify.py` on only the problem files the PR touches (all of them if the judge or verifier changed, and all on pushes to main), 4 in parallel.
3. Playwright in a real browser: every reference solution through the Pyodide judge, a too-slow check, a new user's onboarding, offline mode, and the production build under the real security headers.

`main` is protected: changes only via PRs with all three green, linear history, no force pushes. Dependabot opens weekly update PRs that go through the same gates; CodeQL scans every PR.

## Consequences
- CI has blocked real regressions: a luck-dependent generator, and a major Pyodide upgrade whose file layout changed (now issue #21).
- PR feedback in ~2 minutes instead of ~10.

Code: `.github/workflows/ci.yml`, `.github/dependabot.yml`, `e2e/app.e2e.ts`
