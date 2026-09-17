# ADR 0003 — Edge Workers runtime over a Node server

- Status: Accepted
- Date: 2026-06-15

## Context

Users are dispatchers and crew in Nairobi, Dar es Salaam, Kigali, Addis, and the Gulf, often on mobile networks. Perceived latency on an operations console is a usability requirement, not a nicety. Options: a regional Node host, containers behind a CDN, or SSR on a global edge runtime.

## Decision

TanStack Start SSR deployed to a Cloudflare Workers (`workerd`) runtime, with typed server functions instead of a separate API service.

## Alternatives rejected

- **Single-region Node.** Simplest, full npm compatibility, but every request from Nairobi pays a round trip to the host region.
- **Containers + CDN.** CDN only helps static assets; authenticated operational reads still hit origin.
- **SPA with no SSR.** Hurts first paint on mobile and loses per-route metadata for the public/marketing routes.

## Consequences

- Positive: low global first-byte latency; one type system from database row to React prop; no second deployable.
- Negative: Node-native libraries are unavailable — no `sharp`, `puppeteer`, or `child_process`. PDF generation therefore uses `pdf-lib`.
- Negative: some incompatibilities only appear in a production build, so a real build is part of CI rather than dev-only checks.
- Negative: all npm dependencies must bundle at build time; `ssr.external` must never be set.
