# ADR-0020: Late reviews earn credit, and a backlog pauses new problems

- **Status:** Accepted
- **Date:** 2026-12-13
- **Amends:** ADR-0016

## Context
A missed review stays due, but the app didn't say how late it was, scheduled the next gap from the planned interval even when the learner proved they remembered for longer, and kept adding new problems on top of a growing backlog (only 4 reviews fit per day), so a missed week could never be cleared.

## Options considered
| Option | Tradeoff |
|---|---|
| Keep due-or-not, ignore lateness | Simple; undercounts real retention; backlogs snowball |
| Reschedule missed reviews automatically | No pile-up; hides that reviews were missed and guesses at memory |
| **Show lateness, credit late successes, pause new problems while behind** | Honest and self-correcting; a little more scheduling logic |

## Decision
- Reviews past due show how late they are: "3d late" in Learn (orange, red from a week), "Review · 3 days late" on Today.
- A late pass earns credit for the extra days it was remembered, as Anki does: all of them for Easy, half for Good, none for Hard; Again still returns tomorrow. Mastery counts the real gap (planned + late). Gaps stay capped at the max gap.
- Catch-up: when more reviews (excluding setup check-ins) are due than fit in a day, new problems pause and Today explains why, until the backlog is cleared. Most-overdue reviews come first.
- Streak rules are unchanged (strict daily, weekly reignite).

## Consequences
- Missing days is visible and recoverable; schedules reflect what the learner actually remembered.
- A long absence means a few review-only days before new problems return.
- Revisit if: learners want to keep new problems during a backlog (make catch-up a setting), or FSRS replaces SM-2 (it models lateness directly).

Code: `src/srs.ts` (`daysLate`, `schedule`, `backlog`, `dailyQueue`), `src/App.tsx` (Today, Learn). Tests: `src/srs.test.ts`.
