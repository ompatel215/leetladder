# Architecture decision records

Short records of the decisions that shape LeetLadder: the context, the options considered, what was chosen, and what it costs. New decisions get a new numbered file; superseded ones are marked, not deleted.

## How this was built
LeetLadder was built with an AI pair programmer (Claude Code). The owner set the product direction and requirements, chose between the options in these records, and defined the automated checks that AI-written code and content must pass before shipping (ADR-0006, ADR-0009).

## Index
| # | Decision |
|---|---|
| [0001](0001-run-python-in-the-browser.md) | Run learners' Python in the browser, in a Web Worker |
| [0002](0002-evidence-graded-spaced-repetition.md) | Grade attempts from evidence and schedule reviews with spaced repetition |
| [0003](0003-local-first-storage.md) | Keep progress in the browser, with export/import, until accounts are needed |
| [0004](0004-staged-differential-judging.md) | Judge solutions with hand tests, random inputs vs a reference, and a relative speed check |
| [0005](0005-one-judge-two-runtimes.md) | Use one Python judge in both the browser and the content checker |
| [0006](0006-ai-content-with-verification-gates.md) | Generate problem content with AI, and ship only what passes automated cross-checks |
| [0007](0007-load-on-demand.md) | Bundle only a problem index; load each problem and the editor on demand |
| [0008](0008-offline-service-worker.md) | Work offline with a service worker that caches by URL type |
| [0009](0009-ci-gates.md) | Gate every change with path-scoped CI and a protected main branch |
| [0010](0010-frontend-stack.md) | Frontend stack: React, TypeScript, Vite, CodeMirror |
| [0011](0011-hosting-and-services.md) | Hosting and services: Vercel, GitHub Actions, Sentry, PostHog |
| [0012](0012-security-model.md) | Security model: no server-side execution, strict CSP, self-hosted runtime |
| [0013](0013-scope.md) | Scope: Python only, curated lists, own-words problem text |
| [0014](0014-optional-accounts-and-sync.md) | Optional Google/GitHub sign-in that syncs progress through Supabase |
| [0015](0015-ai-mock-interviewer.md) | AI mock interviewer on the learner's own Anthropic key, called from the browser |
| [0016](0016-learner-picks-the-grade.md) | The learner picks the grade (the app suggests one); review gaps are capped at 30/45/60 days |
| [0017](0017-approaches-and-attribution.md) | Several verified approaches per problem, in original code with credit; the learner's passing code is saved |
| [0018](0018-three-tabs-per-problem.md) | Three tabs per problem (Code, Solution, Rebuild) with one editor; Try again returns to your code |
| [0019](0019-simulate-the-algorithm.md) | Simulate the algorithm on real data (watch, then do it yourself) instead of ordering code lines |
| [0020](0020-late-reviews-and-catch-up.md) | Late reviews show how late they are and earn credit; a backlog pauses new problems |
