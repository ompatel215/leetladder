# ADR-0002: Grade attempts from evidence and schedule reviews with spaced repetition

- **Status:** Accepted, amended by [ADR-0016](0016-learner-picks-the-grade.md) (the learner now picks the grade; this grade is the suggestion)
- **Date:** 2026-12-06

## Context
Solving a problem once isn't retention; it fades unless recalled at growing gaps. The app has to decide when each problem comes back, and tell "solved it cold" from "copied the answer". People rate themselves generously (or skip rating), but the app already sees what they did: hints opened, solution viewed, rebuild puzzle used, time taken.

## Options considered
| Option | Tradeoff |
|---|---|
| Fixed schedule ("review in a week") | Simple; ignores how well you know it |
| Self-rated SM-2 / Anki buttons | Proven algorithm; self-reports are unreliable |
| **Evidence-graded SM-2** | Honest grades with no extra clicks; the thresholds are judgment calls |
| Leitner boxes | Easy to explain; coarse |

## Decision
Each attempt gets a grade from what was observed: viewed the solution = 0 (again); 2+ hints or used the rebuild puzzle = 1 (hard); 1 hint or over the time target (Easy 15 / Medium 25 / Hard 40 min) = 2 (good); otherwise 3 (easy). A modified SM-2 turns the grade into the next interval (ease starts at 2.5, floor 1.3; learning steps first, then interval × ease × grade modifier).
- **Mastered** = 3 good passes in a row with the last gap at 21+ days; mastered problems still come back every 60 days.
- Failing a problem also pulls the next-due problem of the same pattern forward, to test the concept, not just that one answer.
- Problems a new user says they've solved become near-future check-ins, not instant mastery (trust, then verify).
- Practicing a problem that isn't due earns XP but doesn't change its schedule.

## Consequences
- No "how hard was that?" buttons; grades can't be gamed by optimism.
- Thresholds (time targets, hint counts) are educated guesses to tune with real data (ADR-0011's analytics).
- Revisit if: enough review history exists to switch to FSRS (a newer, data-fitted scheduler) behind the same `schedule(card, grade)` interface.

Code: `src/srs.ts`, `src/srs.test.ts`
