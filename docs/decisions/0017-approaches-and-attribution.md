# ADR-0017: Show several verified approaches per problem, in original code with credit

- **Status:** Accepted
- **Date:** 2026-12-07

## Context
Each problem had one reference solution. Some are correct and fast but not the approach an interviewer expects, and many problems have more than one good answer (heap vs bucket sort, quickselect vs heap). The owner compared against NeetCode's solutions and asked for alternatives, saved own code, and to stay legal and cite sources, since the repository is public.

## Options considered
| Option | Tradeoff |
|---|---|
| Keep one solution per problem | Simple; hides real tradeoffs interviewers ask about |
| Copy NeetCode's or LeetCode's published code | Matches a familiar source; copying someone's code into a public repo needs permission, and attribution alone doesn't grant it |
| **Original code for each approach, verified, with credit** | Our own code, checked like the main solution; standard algorithms aren't anyone's property, and NeetCode's video stays linked for another explanation |

## Decision
- `solution` is the recommended approach; optional `approaches` list alternatives with a one-line idea and complexity. `scripts/verify.py` requires each to pass all tests, agree with `solution` on 300 random inputs, and pass the app's speed check on big inputs.
- All code is written for LeetLadder. The Understand tab says so and credits NeetCode's video per problem. Problem statements stay in our own words (ADR-0013).
- The learner's last passing code is saved per problem, synced with their account (ADR-0014), and shown first in the Understand tab for comparison.
- `random` joins the pre-imported modules, matching LeetCode's Python environment.

## Consequences
- Learners see tradeoffs, not just one answer; every alternative is as trustworthy as the main solution.
- Writing alternatives is content work; they're added problem by problem, starting with the classic multi-approach problems.
- Revisit if: a source grants permission to reuse its code (then credit it directly), or learners want to submit their own approaches.

Code: `src/Ladder.tsx` (Understand tab), `scripts/verify.py`, `docs/PROBLEM_FORMAT.md`.
