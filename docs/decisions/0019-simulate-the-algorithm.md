# ADR-0019: Simulate the algorithm on real data instead of ordering code lines

- **Status:** Accepted (prototype on Top K Frequent Elements)
- **Date:** 2026-12-09

## Context
The Rebuild step was a Parsons puzzle: put the solution's lines in order. It tests memory of the code's shape more than understanding, and lines that could go in several places made it fiddly (fixed in #41 by accepting any order that passes the tests). The owner asked for something more interactive: act out what the algorithm does to the data, like dropping numbers into a counter and then into buckets.

## Options considered
| Option | Tradeoff |
|---|---|
| Keep the code puzzle | Already works for every problem; teaches syntax order, not the idea |
| Watch-only animation of the solution | Easy to generate for many problems; passive |
| **Watch a demo, then do the steps yourself** | Learn by doing, with a checked move at every step; each pattern needs its own small interaction |

## Decision
- A simulation is a small state machine: `moves(state)` lists the valid next moves, each with what to tap, a narration line and the next state. The demo replays the first valid move step by step (with Back); in "your turn" any valid move is accepted and invalid taps get a specific nudge. Steps whose order doesn't matter (which number to bucket first) therefore have no single right answer.
- Problems with a simulation show a Simulate tab in place of Rebuild; the rest keep the puzzle while simulations are added pattern by pattern, reusing pieces (counter, buckets, pointers, window, stack, tree, grid).
- Using it counts like Rebuild for the suggested grade, and finishing your turn earns XP.

## Consequences
- Builds intuition for what the code does, which transfers to new problems.
- Each pattern needs a hand-built interaction; the engine and visual pieces are shared to keep that small.
- Revisit if: simulations prove too costly to build for long-tail problems (fall back to watch-only animations there).

Code: `src/sim/Simulate.tsx` (engine), `src/sim/topk.tsx` (first simulation), `src/sim/index.ts` (registry).
