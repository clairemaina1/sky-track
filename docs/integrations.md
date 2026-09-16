# SkyTrack — Integrations

## 1. Live data feeds

| Source | Publisher | Feeds | Cadence |
| --- | --- | --- | --- |
| OpenSky Network REST | OpenSky (research licence) | ADS-B positions, altitude, heading, velocity joined to tenant tails by `icao24_hex` | ~10 s poll |
| NOAA Aviation Weather | US NOAA / NWS (public domain) | METAR, TAF for departure/arrival risk | hourly + specials |
| RainViewer | RainViewer | precipitation radar overlay | ~10 min |
| OurAirports | OurAirports (public domain) | airport reference: ICAO/IATA, name, coordinates | static, periodic refresh |
| Esri World Imagery / CARTO | Esri, CARTO | satellite basemap and English boundary/place labels | tiled, cached offline |
| ICAO Doc 9501 / CORSIA | ICAO | emission factors, methodology | per revision |
| ICAO Annex 6 / EASA FTL | ICAO, EASA | duty and rest ceilings | per revision |

Full citations, licences, and refresh cadence are published in-app at `/data-sources` and defined in `src/lib/data-sources.ts`. External feeds are advisory inputs; the tenant's own records remain the system of record.

## 2. Operator system adapters

`integrations` table: `provider`, `status`, `config jsonb`, `last_sync_at`, `last_error`. Each adapter is plug-and-play — enabled per tenant from Settings → Integrations, with no code change.

| Provider | Direction | Contract |
| --- | --- | --- |
| **ACARS** | inbound | OUT/OFF/ON/IN block-time messages → `flights.actual_departure`/`actual_arrival` and logbook hours, provenance marked as telemetry |
| **SITA** (Type B / messaging) | in/out | movement, load, and delay messages; delay codes map to `flights.delay_reason` |
| **AMOS** (and comparable M&E) | in/out | aircraft/component master, work orders, parts availability → `maintenance` |
| **GPS log import** | inbound | CSV/GPX block times for flight schools without ACARS |
| **CSV import** | inbound | fleet, crew, flights bootstrap at `/import`, with validation and dry-run preview |

Sync failures surface `last_error` on the integration card rather than failing silently, and adapters write through the same RLS as a human user.

## 3. Public REST API

Base: `https://skytrackk.lovable.app/api/public/v1` — OpenAPI 3.1 at `/api/public/v1/openapi.json`, browsable docs at `/docs/api`.

```
GET  /aircraft      POST /aircraft
GET  /flights       POST /flights
GET  /crew
GET  /openapi.json
```

Bearer auth with an org-scoped token issued in Settings → Integrations. Tokens inherit RLS, so an API caller can never exceed the permissions of the organisation it belongs to. JSON only, ISO-8601 UTC timestamps, 120 req/min per token. Public routes verify the caller inside the handler; webhook endpoints verify provider signatures with a timing-safe comparison before touching a payload.

## 4. Agent / MCP surface

`/mcp` exposes OAuth-secured tools (fleet, flights, crew, cargo, and summaries) so an external AI agent can query a tenant's operations under that tenant's own permissions. Tool definitions live in `src/lib/mcp/tools/`.

## 5. Notifications

Priority-coded (`critical`/`high`/`normal`/`low`) in-app notifications are written by `emit_notification`. A trigger calls `enqueue_push_for_notification`, which dispatches through `pg_net` to the Web Push endpoint (`src/routes/api/public/push-dispatch.ts`, VAPID-signed). Devices register in `push_subscriptions`; dispatcher configuration lives in `push_dispatch_config`, which has no client-side access.
