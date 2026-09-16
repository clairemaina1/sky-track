# SkyTrack

Multi-tenant aviation operations platform for delay mitigation, asset utilisation, and audit-ready carbon reporting.

SkyTrack runs one codebase across four separately branded verticals — **Flight Schools**, **ICAO / Regulator**, **Airlines**, and **Cargo** — with strict tenant isolation enforced in the database, not in the UI.

- Live app: https://skytrackk.lovable.app
- Data provenance and citations: https://skytrackk.lovable.app/data-sources
- Public API + OpenAPI: https://skytrackk.lovable.app/docs/api

## What it does

| Capability | Where |
| --- | --- |
| Live ADS-B tracker (OpenSky), satellite basemap, FIR/NOTAM overlays | `/tracker`, `src/components/tracker/` |
| Delay prediction, IRROPS recovery plans, what-if AOG simulator | `/disruption`, `/simulator`, `src/lib/disruptionRecovery.functions.ts` |
| Dual-layer crew allocation with duty-time hard blocks and offer cascade | `/allocation`, `src/lib/duty.ts` |
| Predictive maintenance, RUL gauges, auto work-order generation | `/predictive`, `/mro` |
| ICAO Doc 9501 carbon + SAF blend accounting | `/carbon`, `src/lib/carbonCalculator.ts` |
| Pilot logbook with instructor approval and CAA-ready PDF export | `/logbook`, `src/lib/logbookPdf.ts` |
| Credential auditing (licences, medicals, type ratings) | `/approvals`, `crew_credentials` |
| Offline-first PWA with outbox autosync | `public/sw.js`, `src/lib/offline.ts` |
| Role-scoped AI copilot (no cross-tenant leakage) | `src/routes/api/chat.ts` |
| Signed audit-log export, MCP tool server, Web Push | `/audit`, `/mcp`, `src/lib/push.server.ts` |

## Architecture at a glance

React 19 + TypeScript + Vite 7, TanStack Start (SSR + typed server functions) deployed to a Cloudflare Workers edge runtime. Postgres (Supabase) with row-level security on every table. See [docs/architecture.md](docs/architecture.md).

## Documentation

| Doc | Contents |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | System, request, and deployment diagrams (Mermaid) |
| [docs/data-model.md](docs/data-model.md) | All 24 tables, 11 enums, ER diagram, RLS model |
| [docs/algorithms.md](docs/algorithms.md) | Carbon, crew-matching, duty-limit, maintenance-trigger logic with formulas |
| [docs/security-and-compliance.md](docs/security-and-compliance.md) | Tenancy, RLS, roles, Kenya DPA 2019 / GDPR posture |
| [docs/integrations.md](docs/integrations.md) | ADS-B, weather, ACARS/SITA/AMOS adapter contracts, public API |
| [docs/ci-cd.md](docs/ci-cd.md) | Pipeline, environments, secrets, rollback |
| [docs/adr/](docs/adr/) | Architecture Decision Records |
| [docs/skytrack-white-paper.md](docs/skytrack-white-paper.md) | Industry problem analysis → SkyTrack response |

## Local development

```bash
git clone <repo-url> && cd skytrack
bun install          # or: npm install
cp .env.example .env # fill in the Supabase + gateway values
bun run dev          # http://localhost:8080
```

Scripts: `dev`, `build`, `build:dev`, `preview`, `lint`, `format`.

### Environment

| Variable | Scope | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | browser | RLS-scoped client |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | server only | privileged server functions |
| `LOVABLE_API_KEY` | server only | AI gateway (copilot, recovery plans) |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | server only | Web Push |

Server-only values are read inside handlers and never reach the client bundle.

## Database migrations

Every schema change is a timestamped, reviewable SQL file in `supabase/migrations/`. Each new public table ships with explicit `GRANT`s, `ENABLE ROW LEVEL SECURITY`, and policies in the same migration — no table is ever reachable without a policy.

## Licence

Proprietary. © SkyTrack. All rights reserved.
