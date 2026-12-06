# ADR-0010: Frontend stack: React, TypeScript, Vite, CodeMirror

- **Status:** Accepted
- **Date:** 2026-12-06

## Context
A single-page app with an in-browser code editor, a lot of interactive state (the per-problem ladder, quizzes, streaks), installable on phones.

## Decision and reasons
| Choice | Why | Alternative not taken |
|---|---|---|
| **React** | Component model fits the many small interactive pieces; the most widely known UI library | Svelte/Vue: also fine, smaller ecosystem for editor integrations |
| **TypeScript** | Problem files, cards and judge results are structured data; types catch shape mismatches at build time | Plain JS: faster to start, more runtime surprises |
| **Vite** | Fast dev server, built-in code splitting, JSON imports with tree-shaking (ADR-0007), worker bundling | Next.js: server rendering isn't needed for a client-only app |
| **CodeMirror 6** | Lighter than Monaco and works on mobile; good Python mode | Monaco (VS Code's editor): heavier, weak on phones |
| **Plain CSS with design tokens** | Light/dark themes and 5 accent palettes are just CSS variables | Tailwind/CSS-in-JS: more tooling for little gain here |
| **Web Audio for sounds, no assets** | Tiny, no files to load | Audio files: bigger downloads |

## Consequences
- Static output; any static host works (ADR-0011).
- No server rendering, so first paint depends on the JS bundle, hence the budget (ADR-0007).
