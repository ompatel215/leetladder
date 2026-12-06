# ADR-0008: Work offline with a service worker that caches by URL type

- **Status:** Accepted
- **Date:** 2026-12-06

## Context
Practicing on a plane or the subway should work: after one online session, the app should open and run Python with no network, and still pick up new versions as soon as it's online.

## Options considered
| Option | Tradeoff |
|---|---|
| No offline support | Simple; useless without signal |
| Cache-first for everything | Fast; users never see deploys or runtime upgrades |
| Network-first for everything | Always fresh; wasted requests for files that never change |
| **Per-path strategy by whether the URL is content-hashed** | Fresh and fast; old hashed files accumulate in the cache |

## Decision
A ~40-line service worker (`public/sw.js`, no library):
- Hashed build files (`/assets/…`, never change) are cache-first.
- Everything else (the page, Pyodide) is network-first with a cache fallback; any page URL falls back to the cached app shell.
- The app shell is cached at install by fetching `/` and reading its asset links, because the first visit loads before the worker exists.
- Cache lookups ignore `Vary`: servers send `Vary: Origin`, and module scripts (requested with an Origin header) otherwise never match. Found by the offline E2E test.

## Consequences
- Installs to the home screen and runs code offline after one online session.
- Old hashed assets pile up (~100 kB per deploy); prune or precache from a build manifest if it matters.

Code: `public/sw.js`, `src/main.tsx`, `e2e/app.e2e.ts` ("works offline")
