# ADR-0007: Bundle only a problem index; load each problem and the editor on demand

- **Status:** Accepted
- **Date:** 2026-12-06

## Context
Every visitor downloads the app before seeing anything. With 151 problems and the code editor bundled up front, the first download was 1,370 kB (414 kB gzipped). But the home screen and scheduler need every problem's id, title, difficulty and pattern.

## Options considered
| Option | Tradeoff |
|---|---|
| One bundle | Simple; slow first load, grows with every problem |
| Fetch problems from an API | Small bundle; needs a server |
| **Small eager index + one lazy chunk per problem** | Small first load; two views of the same files |
| Precache everything in a service worker | Fast later; slow first visit |

## Decision
Only the four index fields are bundled up front (the bundler tree-shakes the rest of each JSON file). Opening a problem loads its full file and the editor together, so the screen appears in one step. Today's problems are prefetched in the background. CI fails if the gzipped entry chunk exceeds 120 kB.

## Consequences
- First load: 1,370 kB → 325 kB (gzipped 414 → 97 kB).
- The budget makes growth a deliberate decision instead of a slow creep.

Code: `src/data.ts`, `src/App.tsx`, `.github/workflows/ci.yml`
