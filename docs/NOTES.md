# Product notes

Running log of feedback and decisions, so each version can be checked against it.

## Feedback on v1 (2026-12-06)
- The UI looks AI-generated. Make it look like Apple made it: Apple's design language and flow.
- The pre-problem quiz assumes you already know the concept. Teach first, then check.
- Remove emojis (combo, streak, done states).
- The palette needs to be brighter and better. TikTok UI references are still to come.
- Add a GitHub/LeetCode-style activity grid: darker green on days with more activity.
- A different layout overall.
- Keep: the code-rebuild puzzle (Parsons).
- Idea: visual sandboxes to *feel* the concept, e.g. Contains Duplicate as a sandbox where you move items around to find the duplicate.
- Look at Duolingo for dopamine-driven UI.
- Streak philosophy: "never miss twice", and "do 10 minutes if you're unmotivated, at least you did it".
- A way to repair a broken streak by doing something (a few problems or a review), limited in frequency.

## Decisions for v1.5
- **Day counts** when you do any one item: a problem pass, a review, a rebuild puzzle, or a concept lesson.
- **Streak:** strict daily. **Reignite** once a week: if you missed 1–2 days, complete 3 items today to fill the gap.
- **Activity grid:** green intensity = items per day.
- **Palette:** Apple system colors. Indigo primary, green for success and the grid, orange for streaks. Follows system light/dark. May change after the TikTok references.
- **Concept teaching:** per pattern: intro cards → interactive sandbox (you make each move) → concrete check questions.
- **Scope:** redesign + streaks + concept teaching on the existing 3 problems. The other 9 come next.

## Backlog
- The 9 remaining starter problems (Min Stack needs design-class tests)
- PWA install + GitHub Pages deploy
- Per-problem sandboxes where they fit (Contains Duplicate)
- Sounds and haptics on wins
- Finish screen stats like Duolingo's lesson summary (time, accuracy)
- Bring-your-own-key AI tutor (v3), MCP server (v4)
