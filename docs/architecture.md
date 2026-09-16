# SkyTrack — System Architecture

## 1. Context

```mermaid
graph TB
  subgraph Users
    SA[Super Admin]
    ADM[Org Admin / CEO]
    DSP[Dispatcher / OCC]
    CRW[Pilot / Cabin Crew]
    MNT[Maintenance]
    REG[Regulator / KCAA]
  end

  subgraph SkyTrack
    WEB[React 19 SSR App<br/>TanStack Start]
    FN[Typed Server Functions]
    API[Public REST API<br/>/api/public/v1]
    MCP[MCP Tool Server<br/>/mcp]
    DB[(Postgres + RLS)]
  end

  subgraph External
    OSK[OpenSky ADS-B]
    NOAA[NOAA METAR/TAF]
    RV[RainViewer radar]
    OA[OurAirports]
    AIG[AI Gateway]
    PUSH[Web Push / VAPID]
  end

  SA & ADM & DSP & CRW & MNT & REG --> WEB
  WEB --> FN --> DB
  API --> DB
  MCP --> DB
  FN --> OSK & NOAA & RV & AIG & PUSH
  WEB --> OA
```

## 2. Runtime layers

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Client | React 19, TanStack Router, TanStack Query, Zustand, Tailwind v4 | Rendering, optimistic UI, offline outbox |
| Edge SSR | TanStack Start on Cloudflare Workers (`workerd`) | Route loaders, head metadata, server functions |
| Data | Postgres 15 (Supabase) | Storage, RLS authorisation, security-definer RPCs, `pg_cron` + `pg_net` |
| Realtime | Postgres logical replication → Realtime | Live fleet/flight/alert streams, org-scoped topics |
| Offline | Service worker + IndexedDB-backed outbox | App shell, satellite tiles, queued writes |

## 3. Request path for an authenticated read

```mermaid
sequenceDiagram
  participant B as Browser
  participant SW as Service Worker
  participant E as Edge SSR
  participant P as Postgres

  B->>SW: GET /fleet
  SW-->>B: cached shell (instant)
  B->>E: server function (Bearer JWT)
  E->>E: requireSupabaseAuth → verify JWT, bind claims
  E->>P: SELECT ... (role = authenticated, JWT forwarded)
  P->>P: RLS: user_in_org(uid, org_id) AND user_has_category(...)
  P-->>E: rows for this tenant only
  E-->>B: typed payload → TanStack Query cache
```

Authorisation is never decided in React. The database is the enforcement point; the UI only decides what to *render*.

## 4. Offline write path

```mermaid
flowchart LR
  A[User submits form] --> B{navigator.onLine?}
  B -- yes --> C[insert → Postgres]
  B -- no --> D[append to local outbox]
  D --> E[online event]
  E --> F[flush outbox in order]
  F --> C
  C --> G[invalidate query cache]
```

Implemented in `src/lib/offline.ts` (`insertOrQueue`, `useOfflineSync`); status surfaced by `OfflineBadge` in the top bar.

## 5. Multi-tenant, multi-vertical model

```mermaid
graph LR
  ORG[organizations] --> OC[organization_categories]
  OC --> CAT{{flight_school | icao | airline | cargo}}
  ORG --> OM[organization_members]
  OM --> UR[user_roles]
  OM --> UCA[user_category_access]
  ORG --> PP[product_profile]
```

One deployment, four brands. `organization_categories` decides which vertical labels and modules an org sees; `user_category_access` narrows that further per user. `product_profile` (`airline_ops`, `widebody_intl`, `regulator`, `flight_school`, `cargo_ops`, `generic`) drives navigation, terminology, and default dashboards — the KQ, Emirates, and KCAA variants are configuration, not forks.

## 6. Deployment

```mermaid
flowchart LR
  DEV[Local IDE commit] --> GH[GitHub main]
  GH --> CI[CI: typecheck, lint, build]
  CI --> PRE[Preview deploy per PR]
  CI --> PROD[Edge production deploy]
  MIG[supabase/migrations/*.sql] --> DBP[(Postgres)]
  PROD --> DBP
```

Details in [ci-cd.md](ci-cd.md).

## 7. Key trade-offs

- **RLS over app-layer guards** — slower to author, but a bug in a React component cannot leak another airline's fleet.
- **Server functions over a separate API service** — one type system end-to-end; the public REST surface is a deliberate, narrow subset for ERP integration.
- **Edge Workers over Node** — global latency for African + Gulf operators; cost is that Node-native libraries (sharp, puppeteer) are unavailable, so PDF generation uses `pdf-lib`.
- **Read-only external feeds** — ADS-B and weather are never treated as system of record; every ingested position is timestamped and attributed (see `/data-sources`).
