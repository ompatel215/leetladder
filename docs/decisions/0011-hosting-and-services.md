# ADR-0011: Hosting and services: Vercel, GitHub Actions, Sentry, PostHog

- **Status:** Accepted
- **Date:** 2026-12-06

## Context
A static app that needs preview links per PR, easy rollback, error visibility and product analytics, at hobby-project cost.

## Decision and reasons
| Need | Choice | Why | Alternatives |
|---|---|---|---|
| Hosting | **Vercel** | Preview URL for every PR, one-click rollback, security headers in `vercel.json`, free tier | Cloudflare Pages (similar), GitHub Pages (no previews or headers) |
| CI | **GitHub Actions** | Lives next to the code and PRs; branch protection uses its checks | CircleCI/Jenkins: another system to run |
| Errors | **Sentry** | Stack traces per environment (production/preview/dev) | Log-only: no grouping or alerts |
| Analytics | **PostHog** | Custom events and funnels (does onboarding finish? which patterns stall?); free tier | Vercel Analytics: page views only on the free plan; Google Analytics: heavier, privacy concerns |
| Accounts + sync | **Supabase** | Google/GitHub sign-in and Postgres with row-level security, no server code; free tier ([ADR-0014](0014-optional-accounts-and-sync.md)) | Firebase (NoSQL, more lock-in), own backend (a server to run) |
| AI interviewer | **Anthropic API (Claude)**, learner's own key | No server or AI bill for the project ([ADR-0015](0015-ai-mock-interviewer.md)) | Project-paid proxy (cost and abuse), scripted interviewer (can't react) |

Every PR gets a preview deploy; merges to `main` deploy to production (turned on 2026-12-06 so the owner can use the app daily on one stable URL). Sentry and PostHog are wired but stay off until their keys are set, and load lazily so they don't grow the first download. Events are anonymous: `onboarding_completed`, `problem_solved`; no autocapture.

## Consequences
- Near-zero cost until real traffic.
- Revisit if: bandwidth for self-hosted Pyodide (~12 MB per new device) outgrows the free tier.
