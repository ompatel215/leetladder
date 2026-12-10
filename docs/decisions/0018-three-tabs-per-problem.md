# ADR-0018: Three tabs per problem, one editor

- **Status:** Accepted
- **Date:** 2026-12-09

## Context
Each problem had five stages (Concept, Attempt, Understand, Rebuild, Code it), and "Attempt" and "Code it" were two separate editors. In daily use that felt like too many steps: after viewing the solution, the only way back to an editor was "Code it from blank", which opened the second, empty editor instead of the code the learner had almost finished.

## Options considered
| Option | Tradeoff |
|---|---|
| Keep five stages | The full ladder is visible; too many steps, and two editors split the learner's work |
| **Three tabs: Code · Solution · Rebuild, one editor** | Fewer steps; "Try again" always returns to your own saved code; the concept lesson moves out of the problem |
| Two tabs (Rebuild inside Solution) | Simplest; hides the puzzle, which is a useful middle step |

## Decision
- A problem has three tabs, open in any order: Code, Solution, Rebuild. There is one editor; its code is saved as you type (and cleared on passing, so reviews start fresh).
- "Try again" on the Solution and Rebuild tabs returns to that editor with your code intact. The solution stays one tap away, not side by side, so you rebuild from memory. Reset restores the starter code.
- The concept lesson opens from the pattern tag on the problem, and from Learn and Today (it was already optional).
- Opening Solution or Rebuild still feeds the suggested grade (ADR-0016).

## Consequences
- Smoother flow, and no lost or split work.
- "Code it from blank" as a separate rung is gone: to practice from scratch, press Reset.
- Old drafts from the second editor carry over when the attempt editor was untouched.

Code: `src/Ladder.tsx`.
