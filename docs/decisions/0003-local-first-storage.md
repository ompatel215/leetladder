# ADR-0003: Keep progress in the browser, with export/import, until accounts are needed

- **Status:** Accepted, amended by [ADR-0014](0014-optional-accounts-and-sync.md)
- **Date:** 2026-12-06

## Context
Cards, streaks, XP and settings must survive reloads. There are no users yet, and accounts mean auth, a database, privacy obligations and hosting cost before anyone has validated the product.

## Options considered
| Option | Tradeoff |
|---|---|
| Backend + accounts | Multi-device; cost and complexity before any users |
| IndexedDB | Large and async; more code for a small amount of data |
| **One JSON blob in localStorage** | Trivial and synchronous; one device, ~5 MB |
| One localStorage key per field | Finer writes; harder to export and migrate |

## Decision
The whole state is one JSON object in localStorage, saved on every change. On load it's spread over a complete default object, so fields added in later versions get defaults (plus a small migration where a field's meaning changed). Write failures (private browsing, full storage) are ignored so the session keeps working. Export/import to a JSON file is the backup and the way to move devices.

## Consequences
- Zero backend, zero cost, works offline.
- Progress lives on one device; clearing site data loses it unless exported.
- Revisit when: real users ask for multi-device sync. Done in ADR-0014: optional sign-in syncs this same blob through Supabase; local storage is still the default.

Code: `src/storage.ts`
