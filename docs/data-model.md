# SkyTrack — Data Model

Postgres (Supabase). 24 tables in `public`, all with row-level security enabled. Every tenant-scoped table carries `org_id` and a `category` discriminator.

## 1. Entity relationships

```mermaid
erDiagram
  organizations ||--o{ organization_members : has
  organizations ||--o{ organization_categories : brands
  organizations ||--o{ aircraft : owns
  organizations ||--o{ crew : employs
  organizations ||--o{ invitations : issues
  organization_members ||--o{ user_roles : grants
  organization_members ||--o{ user_category_access : scopes

  aircraft ||--o{ flights : operates
  aircraft ||--o{ maintenance : "work orders"
  flights ||--o{ cargo : carries
  flights ||--o{ crew_assignments : staffed_by
  crew ||--o{ crew_assignments : offered
  crew ||--o{ crew_credentials : holds
  crew ||--o{ pilot_logbook_entries : logs

  organizations ||--o{ alerts : raises
  organizations ||--o{ notifications : pushes
  organizations ||--o{ audit_log : records
  organizations ||--o{ support_tickets : files
  organizations ||--o{ integrations : configures
  organizations ||--o{ marketplace_listings : publishes
  marketplace_listings ||--o{ marketplace_reveal_log : reveals
  pending_users }o--|| organizations : awaits_approval
  push_subscriptions }o--|| organizations : device
```

## 2. Core tables

### `aircraft`
`id`, `tail_number`, `model`, `airline`, `base_airport`, `current_airport`, `status` (`aircraft_status`), `health_score numeric`, `flight_hours_total`, `next_maintenance_due`, `fuel_capacity_kg`, `current_fuel_kg`, `icao24_hex` (ADS-B transponder address, joins live traffic to the tenant's own tail), `metadata jsonb`, `org_id`, `category`, `approval_status`/`approved_by`/`approved_at`, `created_by`, `last_updated`.

### `flights`
`flight_number`, `aircraft_id`, `origin_icao`, `destination_icao`, scheduled vs `actual_departure`/`actual_arrival` (the delay ground truth), `status`, `delay_reason`, `fuel_planned_kg` vs `fuel_actual_kg` (the fuel-burn variance signal), `route_waypoints jsonb`, `progress_pct`, plus tenant/approval columns.

### `crew`
`employee_id`, `full_name`, `role`, `certifications text[]`, `base_airport`, `status` (`crew_status`), `duty_time_remaining_hrs`, `rest_period_end`, `current_assignment`, `total_flight_hours`, `user_id` (links a roster record to an auth identity so a pilot sees only their own file).

### `crew_assignments`
The allocation ledger: `flight_id`, `crew_id`, `layer` (`pilot`|`cabin`), `rank` (cascade order), `status` (`assignment_status`), `offered_at`, `responded_at`, `expires_at`, `reason`. Immutable-by-convention history of who was offered what, when, and why they were skipped.

### `crew_credentials`
`credential_type`, `reference`, `issued_on`, `expires_on`, `issuing_authority`, `notes`. Drives automated credential auditing and the `crew_is_clear` gate.

### `maintenance`
`work_order_number`, `aircraft_id`, `title`, `description`, `status` (`work_order_status`), `priority`, `triggered_by` (`manual` | `threshold` | `predictive`), `assigned_team`, `parts_required jsonb`, `estimated_hours` vs `actual_hours`, `opened_at`, `completed_at`.

### `cargo`
`awb_number`, `flight_id`, `shipper`, `consignee`, `origin_icao`, `destination_icao`, `weight_kg`, `commodity_type`, `status` (`cargo_status`), `delay_notified`, `special_handling text[]`.

### `pilot_logbook_entries`
Student/pilot hours with instructor approval state — the source for the one-click CAA-formatted PDF, including the verification hash and telemetry provenance (GPS/ACARS vs manual).

### Governance & platform tables
`organizations`, `organization_members`, `organization_categories`, `user_roles`, `user_category_access`, `pending_users`, `invitations`, `audit_log` (append-only, `ip inet`), `notifications`, `push_subscriptions`, `push_dispatch_config` (no client policies — server-only), `alerts`, `integrations`, `support_tickets`, `marketplace_listings`, `marketplace_reveal_log`.

## 3. Enumerated types

| Enum | Values |
| --- | --- |
| `app_role` | admin, dispatcher, crew, maintenance, super_admin |
| `skytrack_category` | flight_school, icao, airline, cargo |
| `product_profile` | airline_ops, widebody_intl, regulator, flight_school, cargo_ops, generic |
| `org_tier` | commercial, flight_school |
| `aircraft_status` | In-Flight, On-Ground, AOG, Maintenance, Delayed, Standby |
| `crew_status` | On-Duty, Off-Duty, On-Leave, Fatigue-Hold, In-Flight |
| `crew_layer` | cabin, pilot |
| `assignment_status` | offered, accepted, declined, expired, cascaded, locked, auto_assigned |
| `work_order_status` | Open, In-Progress, Pending-Parts, Completed, Escalated |
| `cargo_status` | Loaded, In-Transit, Delayed, Offloaded, Held-Customs |
| `notification_priority` | critical, high, normal, low |

## 4. Authorisation primitives (security-definer functions)

Roles are stored in a dedicated `user_roles` table — never on a profile row — and read through `SECURITY DEFINER` functions so policies never recurse:

| Function | Purpose |
| --- | --- |
| `has_role(uid, role)` | role check used by every privileged policy |
| `is_super_admin(uid)` | single cross-tenant escape hatch (platform owner only) |
| `user_in_org(uid, org)` | tenancy predicate |
| `user_has_org_role(uid, org, role)` | role within a specific tenant |
| `user_has_category(uid, org, cat)` | vertical scoping (flight school vs airline vs cargo) |
| `user_is_provisioned(uid)` | blocks unapproved sign-ups from all data |
| `crew_is_clear(crew_id, days)` | credential/medical validity gate for allocation |
| `approve_pending_user(...)` | admin-only provisioning with role + categories |
| `create_organization_with_admin(name, tier)` | atomic tenant bootstrap |
| `emit_notification(...)` | priority-tagged, role-targeted notification write |
| `enqueue_push_for_notification()` | trigger → `pg_net` → Web Push dispatch |
| `marketplace_public_listings()` / `marketplace_reveal_contact(id)` | listing discovery without exposing contact PII until reveal, which is logged |
| `org_admin_count`, `prevent_creator_or_last_admin_demotion/removal` | lockout protection |

## 5. RLS shape

Every tenant table follows the same pattern:

```sql
GRANT SELECT, INSERT, UPDATE, DELETE ON public.<t> TO authenticated;
GRANT ALL ON public.<t> TO service_role;
ALTER TABLE public.<t> ENABLE ROW LEVEL SECURITY;

CREATE POLICY "<t>_tenant_access" ON public.<t>
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid())
         OR (public.user_in_org(auth.uid(), org_id)
             AND public.user_has_category(auth.uid(), org_id, category)))
  WITH CHECK (...same, plus approval_status defaults);
```

Consequences enforced by the database, not the client:
- An airline cannot see another airline's tails, crew, cargo, or work orders.
- A pilot sees their own logbook, credentials, and offers — not payroll or colleagues' PII.
- New records land as `pending` and require an approver of higher rank.
- `audit_log` is insert-only for tenants and readable only by admins and the platform owner.
- `push_dispatch_config` has no client-facing policies at all.

## 6. Migration discipline

`supabase/migrations/` holds timestamped, immutable SQL. Each migration that creates a public table includes its `GRANT`s, RLS enable, and policies in the same file. Schema drift is caught because `src/integrations/supabase/types.ts` is generated from the live schema and typechecked in CI.
