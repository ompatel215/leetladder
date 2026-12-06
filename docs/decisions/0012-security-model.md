# ADR-0012: Security model: no server-side execution, strict CSP, self-hosted runtime

- **Status:** Accepted
- **Date:** 2026-12-06

## Context
The app runs arbitrary user code, will load third-party analytics, and is a public repo.

## Decision
- **User code never leaves the browser**: it runs in a Web Worker (ADR-0001), so there's no server to attack through it.
- **Content Security Policy** (`vercel.json`): scripts only from our origin; `wasm-unsafe-eval` only because Pyodide compiles WebAssembly; network calls only to our origin, Sentry and PostHog; no framing. Plus `nosniff`, referrer and permissions policies.
- **Self-hosted Pyodide** from the exact-pinned npm package instead of a CDN. Workers can't use Subresource Integrity, so the lockfile's integrity hash is what pins and verifies the runtime.
- **Tested, not assumed**: an E2E test runs the production build under the real headers; removing `wasm-unsafe-eval` makes it fail.
- **Supply chain**: Dependabot updates and security fixes, CodeQL scanning, secret scanning with push protection. Secrets live in environment variables, never the repo.

## Consequences
- New third-party scripts or endpoints need a deliberate CSP change (and the E2E catches mistakes).
- Future AI features must treat the user's code as untrusted input to the model (prompt injection) and never store users' API keys on a server (issue #13).
