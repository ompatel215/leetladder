# ADR-0016: The learner picks the grade; the app suggests one, and gaps are capped

- **Status:** Accepted
- **Date:** 2026-12-07
- **Amends:** ADR-0002

## Context
ADR-0002 graded every solve automatically from evidence (hints, solution viewed, rebuild puzzle, time). In daily use the owner wanted control: only the learner knows whether a solve felt solid or lucky, and an automatic grade that's wrong silently mis-schedules the problem. Separately, the interval formula grows without limit (repeated Easy reached 190+ days), and for interview prep a problem unseen for months is effectively forgotten.

## Options considered
| Option | Tradeoff |
|---|---|
| Automatic grade only (ADR-0002) | No extra tap, can't be gamed; can be wrong, and feels opaque |
| **Learner picks, app suggests** | Learner's judgment decides; the highlighted suggestion and its reason keep it honest |
| Learner picks, no suggestion | Simplest; easy to over-rate |
| Setting: manual or automatic | Both camps served; a setting nobody may need yet (revisit) |

## Decision
- After a solve, the finish screen asks "How did it go?" with four buttons, each with a one-line rule and its next-review date: Again (couldn't solve it on my own), Hard (solved it, but a real struggle), Good (solved it with some effort), Easy (solved it quickly, no doubts).
- The evidence-based grade from ADR-0002 is kept as the highlighted suggestion with its reason ("You used 1 hint"). The learner's pick is final, even after viewing the solution. Leaving without picking applies the suggestion. The Easy XP bonus still comes from the evidence, so it can't be self-awarded.
- The first two passes use learning steps by grade (Again/Hard/Good/Easy: 1/1/2/4 days, then 1/2/3/7), so the pick matters from the first solve. After that, `next gap = last gap × ease × (0.8 Hard, 1.0 Good, 1.3 Easy)`, with ease starting at 2.5 and moving +0.15 Easy, −0.15 Hard, −0.2 Again (floor 1.3). Repeated Easy grows faster than exponentially because ease itself rises.
- Every gap is capped by a setting: 30 days by default (most learners are beginners), or 45 or 60. Mastered problems come back at the cap instead of the old fixed 60 days.

## Consequences
- Grades reflect the learner's judgment; schedules are explainable (each button shows its date).
- One more tap per solve.
- Self-grading can be inflated; the suggestion mitigates it but doesn't prevent it.
- Revisit if: learners ask for one-tap automatic grading (add the manual/auto setting), or review data supports switching to FSRS.

Code: `src/srs.ts` (`schedule`, `gradeAttempt`, `gradeReason`, `MAX_GAPS`), `src/Ladder.tsx` (finish sheet), `src/App.tsx` (settings). Tests: `src/srs.test.ts`.
