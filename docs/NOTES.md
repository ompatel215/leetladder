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
- PWA install + GitHub Pages deploy
- Per-problem sandboxes where they fit (Contains Duplicate)
- Haptics on wins (sounds done in v2)
- Lock icon for locked achievements; catalog the other 100 NeetCode 250 problems
- Bring-your-own-key AI tutor (v3), MCP server (v4)

## Feedback on v1.5 (2026-12-06)
- Layout is much better. Colors still undecided (low priority).
- Wants clarity on XP, mastery and activity (answered below).
- Rewards for levels: medals and achievements.
- Home should say "continue where you left off" / "review", not "see you tomorrow" after one item.
- Duolingo-style sounds and pressable 3D buttons.
- More problems (12 total) and a Blind 75 / NeetCode 150 / NeetCode 250 switcher.

## How it works (v2)
- **XP:**
  - Concept check +5, plus 2 per answer in a row.
  - Sandbox or code puzzle +10.
  - Solve: 50 − 10 per hint (min 10), plus 25 for a clean, on-time solve.
  - Practice rep +10. Complexity bonus +5.
  - Level L starts at 50·(L−1)² XP.
- **Mastered (per problem):** 3 reviews in a row graded Good or Easy (at most 1 hint, no solution or puzzle), the last one at least 21 days after the previous review. About 6 reviews over roughly 3 months.
- **Activity:** count of finished items per day (problem solves, code puzzles, concept lessons). Not time.
- **Medals (per pattern):** bronze = all solved once, silver = all passed a review, gold = all mastered.
- **Daily plan:** due reviews (up to 4) plus N new problems (setting: 1, 2 or 3; default 2), new problems in the chosen list's order. "Practice more" is always offered after the plan is done.
- **NeetCode 250:** shows the 150; the other 100 titles aren't catalogued yet (not guessed).

## Feedback on v2 (2026-12-06)
- Liked the sounds, visual effects and how tests work.
- Bug: editor auto-indent was off by one level. Fixed (CodeMirror defaulted to 2-space indent).
- Question: does switching lists change Today? It did. Now **browsing ≠ path**: Learn's switcher only browses, and the path is set in onboarding or Settings (or via "Make X my path").
- Onboarding for new users: experience → path ("Pick for me" option) → already-solved checklist → daily pace.
- Prior work is "trust but verify": "Know it" becomes a check-in review in 1–3 weeks, "Shaky" in 1–3 days. Unverified cards don't count for medals or achievements.
- Beginners get a **Starter** path. Its 12-problem contents are a placeholder, to be decided.
- Appearance setting: theme (System/Light/Dark) + 5 palettes (Indigo, Ocean, Sunset, Forest, Candy). Pick a favorite to make the default.
- Accounts: not yet. Local storage + export/import until real users show up.

## Feedback on v2.1 (2026-12-06)
- Problems need the full LeetCode-level info: parameters, examples, constraints, target complexity. Done in v2.2: own-words descriptions (LeetCode's text is copyrighted), and every example verified against the reference solution.
- Layout: description left, editor right (LeetCode muscle memory). Phones use a Problem / Code switch.
- Collapsible sidebar (icons stay) + ladder logo: two interlocking L's, one bold in the accent color, one upside down.

## Roadblocks to "everyone uses it" (ranked)
1. ~~Content coverage~~ Done in v2.3: all 151 Blind 75 + NC150 problems, each verified by script and in the browser.
2. ~~Test strength~~ Done in v2.3: random and large inputs compared against the reference solution, in the browser (also catches too-slow solutions).
3. Not live: no URL, no install, no reminders.
4. Python only: JavaScript is cheap (runs natively); Java/C++ need a server.
5. Single-device progress (accounts later, by decision).
6. Social accountability (friends, leagues).
7. An end goal: a timed mock-interview mode.

**Chosen next (in order):** stronger tests → JavaScript support → more problems.

## v2.3 notes (2026-12-06)
- Judge known limits: speed is only enforced when 10x the reference + 1s is exceeded, so O(n log n) vs O(n) and O(log n) vs O(n) at LeetCode's small sizes (binary search family, insert interval, reconstruct itinerary) aren't distinguished. LeetCode mostly accepts those too.
- Browser-only bugs caught by running every reference in Pyodide: long node chains crashing on free, 32-bit range overflow, JS turning 2.0 into 2. See the pitfalls section in docs/PROBLEM_FORMAT.md.
- Concept lessons exist for 3 patterns; the other 15 fall back to no lesson until built one at a time.
