# SkyTrack — CI/CD & Environments

## 1. Pipeline

```mermaid
flowchart LR
  A[Local commit in IDE] --> B[git push]
  B --> C[GitHub Actions: install]
  C --> D[lint]
  C --> E[typecheck]
  C --> F[production build]
  D & E & F --> G{green?}
  G -- no --> H[block merge]
  G -- yes --> I[preview deploy per PR]
  I --> J[merge to main]
  J --> K[edge production deploy]
```

Workflow definition: `.github/workflows/ci.yml`.

| Stage | Command | Gate |
| --- | --- | --- |
| Install | `bun install --frozen-lockfile` | lockfile must be committed |
| Lint | `bun run lint` | ESLint + Prettier, zero warnings tolerated in `src/` |
| Typecheck | `bunx tsc --noEmit` | generated Supabase types must match live schema |
| Build | `bun run build` | SSR + client bundle for the Workers runtime |

The typecheck stage is the schema-drift alarm: `src/integrations/supabase/types.ts` is generated from the database, so a migration that removes a column or changes an enum fails CI instead of production.

## 2. Environments

| Environment | Trigger | URL |
| --- | --- | --- |
| Local | `bun run dev` | `http://localhost:8080` |
| Preview | any pull request | per-PR preview URL |
| Production | merge to `main` | https://skytrackk.lovable.app |

Stable machine-addressable hosts for external schedulers and webhooks:
- `project--<id>.lovable.app` — production
- `project--<id>-dev.lovable.app` — preview

## 3. Secrets

Configured as repository/deployment secrets, never committed:

```
VITE_SUPABASE_URL              # public
VITE_SUPABASE_PUBLISHABLE_KEY  # public
SUPABASE_URL                   # server
SUPABASE_SERVICE_ROLE_KEY      # server, RLS-bypassing — never in client code
LOVABLE_API_KEY                # server, AI gateway
VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY
```

`.env` is gitignored; `.env.example` documents the required keys with empty values.

## 4. Database changes

Migrations are timestamped SQL in `supabase/migrations/` and are applied forward-only. Rules:

1. One logical change per migration; never edit a migration that has been applied.
2. A migration creating a public table includes `GRANT`s, `ENABLE ROW LEVEL SECURITY`, and its policies in the same file.
3. Destructive changes ship as two migrations (add + backfill, then drop) so a rollback of the app does not orphan data.
4. Regenerate `types.ts` in the same commit as the migration.

## 5. Rollback

- **App:** redeploy the previous green commit — the edge deploy is immutable per build.
- **Schema:** roll forward with a compensating migration. Because the app tolerates the additive step of a two-phase change, an app rollback alone is safe for additive migrations.
- **Data:** point-in-time recovery on Postgres; `audit_log` reconstructs who changed what in the affected window.

## 6. Release checklist

- [ ] CI green (lint, typecheck, build)
- [ ] Migrations applied and `types.ts` regenerated
- [ ] Security scan reviewed, no unresolved critical findings
- [ ] RLS verified for any new table (attempt a cross-tenant read as a second tenant)
- [ ] Head metadata present and unique on new routes
- [ ] Offline outbox flush verified for any new write path
- [ ] `/data-sources` updated if a new external feed was added
