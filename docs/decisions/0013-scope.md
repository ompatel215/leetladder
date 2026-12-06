# ADR-0013: Scope: Python only, curated lists, own-words problem text

- **Status:** Accepted
- **Date:** 2026-12-06

## Context
A solo project has to choose what not to build.

## Decision
- **Python only.** It's the most common interview language and runs in the browser via Pyodide. JavaScript would be cheap (native in the browser); Java/C++ would need a server (issue #15).
- **Curated lists** (Blind 75, NeetCode 150; NeetCode 250 next) instead of thousands of problems: the goal is mastering patterns, not volume.
- **Problem statements in our own words**, because LeetCode's text is copyrighted and the repo is public. Examples and constraint numbers are facts and may match.
- **Concept lessons one pattern at a time**, each with its own interactive sandbox, rather than generating all of them at once (issue #8).

## Consequences
- Smaller, deeper product; every problem is verified (ADR-0006).
- Revisit if: users ask for other languages.
