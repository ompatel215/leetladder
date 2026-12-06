# LeetLadder

[![CI](https://github.com/ompatel215/leetladder/actions/workflows/ci.yml/badge.svg)](https://github.com/ompatel215/leetladder/actions/workflows/ci.yml)

A LeetCode study app built to be habit-forming, so you keep coming back and the knowledge sticks.

**The idea:** "memorize the solution" and "understand the pattern" aren't opposites. You remember *what the code does* and attach it to *why the pattern works*. LeetLadder turns the hardest moment, your first problem in a new pattern, into a staircase of small wins. Then spaced repetition brings problems back until you can rederive them cold.

## The ladder (per problem)
1. **Concept primer:** a 60-second card plus quick quizzes, shown on the first problem of a pattern.
2. **Attempt:** write Python and run the tests in the browser. Hints unlock gradually.
3. **Understand:** line-by-line walkthrough of the optimal solution, with a link to the NeetCode video.
4. **Rebuild:** a Parsons puzzle (put the shuffled solution lines in the right order).
5. **Code it from blank:** all tests pass, then confetti, and the problem enters spaced repetition.

## Spaced repetition
Your grade comes from *how* you passed: whether you viewed the solution, how many hints you used, whether you needed the rebuild step, and how long it took. You don't rate yourself. Scheduling is a modified version of SM-2 (the classic Anki algorithm). A problem counts as **mastered** after 3 consecutive unaided passes, with the last gap at 21 days or more.

## Problem sets
All of Blind 75 and NeetCode 150 (151 problems, Python). Statements are in our own words, with a link to LeetCode. Each problem is judged on hand-picked edge cases, 40 random inputs checked against the reference solution, and maximum-size inputs that fail too-slow code. Every problem file is verified by `python3 -I scripts/verify.py` (see `docs/PROBLEM_FORMAT.md`). NeetCode 250's extra 100 come later.

## Run it
```
npm install
npm run dev
npm test                              # unit tests
npx playwright test                   # browser judge: every reference solution in real Pyodide
python3 -I scripts/verify.py          # content checks (~10 min for all; pass files to check a few)
```

## CI/CD
Every pull request runs lint, typecheck, unit tests and the build; verifies the problem files it touches (all of them if the judge changed); and runs the Playwright browser judge. `main` only changes through PRs that pass. Vercel builds a preview URL for every PR; production deploys are off until launch (`vercel.json`).

## Design decisions
Why things are built the way they are, with the options considered: [`docs/decisions/`](docs/decisions/).

## Security
- Strict Content Security Policy and security headers (`vercel.json`). E2E tests run the production build under the same headers, so a change that breaks the policy fails CI.
- Pyodide is self-hosted from the pinned npm package (lockfile integrity hash), not loaded from a CDN.
- User code runs only in the browser, inside a Web Worker. Nothing is executed on a server.
- Dependabot (weekly updates, security fixes), CodeQL code scanning, secret scanning with push protection.

## Roadmap
- v0: scaffold
- v1: the ladder for 3 problems, with an in-browser Python runner
- v1.5: Apple-style redesign, activity grid, strict streak + weekly reignite, concept lessons with sandboxes
- v2: 12 problems, Blind 75 / NC 150 / NC 250 lists, continue-where-you-left-off home, medals, achievements, level-ups, sounds, pressable buttons
- v2.2: full problem descriptions, LeetCode-style layout, collapsible sidebar
- v2.3: all Blind 75 + NeetCode 150, random and too-slow tests, Mock Interview preview
- next: concept lessons for every pattern (one at a time, each with its own sandbox), installable PWA + deploy
- v3: bring-your-own-key AI tutor
- v4: MCP server (use your Claude/ChatGPT subscription), AI mock interviews
