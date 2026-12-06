# ADR-0006: Generate problem content with AI, and ship only what passes automated cross-checks

- **Status:** Accepted
- **Date:** 2026-12-06

## Context
Each problem needs a statement, starter code, tests, hints, an optimal solution, line-by-line notes, complexity and an input generator. 151 by hand is weeks of work. AI agents can draft them in parallel, but drafts can be subtly wrong, and a wrong reference solution would silently poison every random test (ADR-0004).

## Options considered
| Option | Tradeoff |
|---|---|
| Write and review everything by hand | Trustworthy; slow |
| Generate and spot-check | Fast; unknown error rate |
| **Generate, then gate on independent cross-checks** | Catches most errors automatically; two implementations could share the same wrong idea |
| Scrape an existing judge | Copyright and terms-of-service problems |

## Decision
AI agents (Claude Code) drafted problems in parallel batches against a written spec (`docs/PROBLEM_FORMAT.md`). A file ships only when `scripts/verify.py` prints `ok`:
- Two independent implementations (optimal `solution` and simple `brute`) agree on 300 random inputs, every hand test and every example.
- The reference finishes maximum-size inputs within a time limit (the brute force's time is reported, to show the speed check has teeth).
- Structural checks: required fields, line notes point at real lines, starter code compiles.
- Then the browser test runs it again in real Pyodide (ADR-0005).

Statements are written in our own words; only facts (examples, constraint numbers) match LeetCode.

## Consequences
- 151 problems (all of Blind 75 and NeetCode 150) in a day, each machine-verified.
- The gates caught real errors, e.g. a Gas Station generator that only worked by luck (it timed out on CI's slower machines).
- Human role: write the spec, define the gates, review reports and failures, decide what ships.

Code: `scripts/verify.py`, `docs/PROBLEM_FORMAT.md`
