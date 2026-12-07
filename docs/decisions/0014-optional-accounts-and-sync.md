# ADR-0014: Optional sign-in with Google or GitHub, syncing progress through Supabase

- **Status:** Accepted
- **Date:** 2026-12-06
- **Amends:** ADR-0003
- **Update 2026-12-06:** GitHub sign-in is turned off for now (Google only, using Google's standard sign-in button). It can be re-enabled in Supabase and `src/sync.ts`.

## Context
Progress lives on one device (ADR-0003). Learners study on a laptop and review on a phone, so they need the same progress on both. Forcing an account would add friction before the first problem and break the "open it and start" experience, so sign-in has to be optional and the app has to keep working fully without it.

## Options considered
| Option | Tradeoff |
|---|---|
| **Supabase (Postgres + auth)** | Google/GitHub sign-in built in; row-level security lets the browser talk to the database directly, so no server code; free tier |
| Firebase | Similar features; NoSQL document store, more lock-in |
| Own backend (API + database + OAuth) | Full control; a server to write, host, secure and pay for |
| Export/import file (status quo) | No backend; manual, easy to forget |

| Sync approach | Tradeoff |
|---|---|
| Last write wins (whole blob) | Simplest; a stale device silently wipes newer progress |
| **Merge both copies field by field** | No lost reviews; a little merge code, needs tests |
| Event log replayed on each device | Exact; much more code and storage |

## Decision
- Sign-in with Google or GitHub via Supabase Auth (OAuth 2.0 / OpenID Connect with PKCE). Signing in and signing up are the same step. Without keys configured, the feature is hidden.
- Local storage stays the source of truth. A signed-in device also keeps one row per user in a `progress` table holding the same JSON blob.
- Row-level security: every policy is `auth.uid() = user_id`, so the public browser key can only read and write the signed-in user's own row. Deleting the account deletes the row (`on delete cascade`).
- Sync: on sign-in and when the tab comes back into view, pull the cloud copy, merge, save locally and push. Local changes push 2 s after they happen. Nothing pushes until the first merge finishes, so a fresh device can't overwrite the account.
- Merge rules only move forward, so merging in any order, any number of times, gives the same result: per problem the more recent review wins; XP and daily activity take the max; badges and seen patterns take the union.
- Prompts: buttons on the welcome screen, a dismissible "Save your progress across devices" card on Today after the first solve, and an Account section in Progress (sign out, delete cloud copy). A privacy page explains what is stored.
- The Supabase client loads lazily so it doesn't grow the first download (ADR-0007).

## Consequences
- Multi-device progress with no server code to run; the free tier covers a hobby-scale user count.
- Two devices earning XP offline on the same day undercount (max, not sum). Fixing it needs per-device counters.
- Google requires a consent screen and a privacy policy; the CSP allows `https://*.supabase.co`.
- Revisit if: users need exact XP across devices, or features need server-side logic (then add Supabase Edge Functions).

Code: `src/sync.ts`, `src/Account.tsx`, `supabase/migrations/`. Tests: `src/sync.test.ts`.
