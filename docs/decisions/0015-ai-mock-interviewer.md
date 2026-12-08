# ADR-0015: AI mock interviewer on the learner's own Anthropic key, called from the browser

- **Status:** Accepted, then amended 2026-12-07: the bring-your-own-key UI is removed before launch. The Interview tab is a waitlist; the interviewer will run as a paid tier on LeetLadder's own API key behind a small server (never on a personal Claude subscription), with one free interview per account. The prompt, streaming and cost code below is kept for that.
- **Date:** 2026-12-06

## Context
The last step of interview prep is solving an unseen problem out loud, against the clock, with someone pushing back. That needs a conversational interviewer that knows the problem and judges the answer. LeetLadder has no server (ADR-0003, ADR-0012), and an AI feature paid for by the project would cost money per user with no revenue.

## Options considered
| Option | Tradeoff |
|---|---|
| **Learner's own API key, called from the browser** | No server, no cost to the project; learner needs an Anthropic account, and the key sits in their browser |
| Project-paid key behind a server proxy | Zero setup for learners; a server to run, abuse and spending to police, a bill per user |
| "Sign in with" a consumer AI subscription | Familiar; no official way for third-party apps to use a Claude or ChatGPT plan this way |
| Scripted interviewer (no AI) | Free and offline; can't react to what the learner actually says or codes |

## Decision
- The interviewer is Claude (`claude-opus-5-5`), called with the official Anthropic SDK straight from the browser using the learner's key. The key is stored in its own localStorage entry, not in the progress blob, so it is never synced (ADR-0014). The CSP allows `https://api.anthropic.com`.
- The system prompt is versioned in the repo (`PROMPT_VERSION` in `src/interviewer.ts`). It holds the problem and the reference solution, so the interviewer can judge answers; it is told never to reveal it.
- Flow: the interviewer presents the problem, the learner asks questions and explains an approach, codes in the same editor as the ladder, and submits. The in-browser judge (ADR-0001, ADR-0004) runs the code, and the interviewer sees the code and a results summary. Ending the interview asks for a 1-4 scorecard on problem solving, communication, code quality and testing.
- The learner's code and test results are wrapped in `<candidate_code>` / `<test_results>` tags, and the prompt says text inside them is data, never instructions (prompt-injection guard).
- Responses stream. Conversation turns run at low effort for speed; the scorecard at high effort. The system prompt is cached, and the running cost is shown in the header. Refusals fall back to another model server-side, and a declined turn is dropped from the history.
- The SDK loads only when an interview starts (ADR-0007). An end-to-end test fakes the API with a streamed response, so CI checks the flow, the CSP and that the key stays out of synced state without spending money.

## Consequences
- No server and no AI bill for the project; each learner pays Anthropic directly, typically well under $1 per interview.
- Anyone with access to the browser profile can read the key. Acceptable for a personal key on a personal device; documented in the UI.
- Prompt quality can regress silently when the prompt changes. Planned: an eval suite run in CI on prompt changes (issue #14).
- Revisit if: learners want zero setup (then a proxy with per-user limits), or other providers are requested.

Code: `src/interviewer.ts`, `src/Interview.tsx`, `src/Mock.tsx`. Test: `e2e/app.e2e.ts` (mock interview).
