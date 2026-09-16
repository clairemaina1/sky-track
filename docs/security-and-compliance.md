# SkyTrack — Security & Compliance

## 1. Threat model

The primary risk in a multi-airline platform is not intrusion, it is **cross-tenant leakage**: one operator seeing another's fleet, crew, rates, or delays. Second is **privilege escalation** — a pilot reading payroll or approving their own hours. Both are addressed in the database.

## 2. Authorisation

- Roles live in `user_roles` (`admin`, `dispatcher`, `crew`, `maintenance`, `super_admin`), never on a user/profile row, so a user cannot edit their own role row into privilege.
- All policy predicates are `SECURITY DEFINER` functions (`has_role`, `user_in_org`, `user_has_category`, `is_super_admin`, `user_is_provisioned`) with `search_path = public` pinned and `EXECUTE` revoked from `anon`/`public`.
- RLS is enabled on all 24 public tables; `push_dispatch_config` exposes no client policy at all.
- New sign-ups land in `pending_users` and can read nothing until `approve_pending_user` assigns a role and categories. Only the platform owner issues invitations; only an approver of higher rank than the subject can approve records.
- `prevent_creator_or_last_admin_demotion` / `_removal` make tenant lockout impossible.
- Server functions re-verify role server-side (`has_role`) before privileged work — a hidden button is not a control.
- Realtime topics are org-scoped via `realtime_topic_org_id`, so a subscription cannot be widened by editing a channel name in the client.

## 3. Secrets

Service-role credentials, VAPID private keys, and gateway keys are read from `process.env` inside server handlers only. The client bundle receives publishable keys exclusively. The admin (RLS-bypassing) client is imported dynamically, after the caller has been verified, and is never reachable from route modules that ship to the browser.

## 4. Auditability

`audit_log` is append-only for tenants (insert allowed, update/delete denied), records actor, action, entity, metadata, and source IP, and is readable only by admins and the platform owner. Audit exports are signed and hash-verifiable, as are logbook PDFs, so a downstream authority can detect tampering.

## 5. Data protection — Kenya DPA 2019 & GDPR

| Principle | Implementation |
| --- | --- |
| Lawful basis & purpose limitation | Personal data is collected for roster, licensing, and safety obligations only; notice shown at every entry point (`DataProtectionNotice`) |
| Data minimisation | Crew records carry operational fields, not payroll or medical detail; contact PII in marketplace listings is withheld until an explicit, logged reveal |
| Accuracy | Hours and block times prefer GPS/ACARS telemetry over manual entry |
| Storage limitation | Credentials and logbook entries retained for the statutory period required by the civil aviation authority, then archivable per tenant |
| Integrity & confidentiality | TLS in transit, encryption at rest, RLS per tenant, least-privilege roles, signed exports |
| Accountability | Every read of another person's record by an approver is attributable through `audit_log` |
| Data subject rights | A crew member can view their own file, logbook, and credentials; export produces a portable PDF; correction flows through the approver chain |
| Cross-border transfer | Edge compute processes requests without persisting personal data outside the primary Postgres region |

Aviation-specific alignment: ICAO Annex 1 (licensing record format), Annex 6 (flight and duty time limitations, operations manual), Annex 19 / SMS (hazard, alert, and occurrence trail), CORSIA / ICAO Doc 9501 (emissions methodology and reporting).

## 6. Verification performed

- Repeated security scans with findings remediated: public access revoked on security-definer functions, Realtime message RLS closed, cross-org Realtime topics blocked, marketplace PII gated behind a logged reveal, audit-log and approval policies tightened, insert defaults forced to `pending`.
- Every migration creating a public table is checked for `GRANT` + RLS + policy in the same file.
- `src/integrations/supabase/types.ts` is generated from the live schema, so a policy or column change that breaks an assumption fails the typecheck rather than production.

## 7. Known limitations

- FTL tables are conservative defaults, not a substitute for an operator's approved Operations Manual; they must be reconciled per AOC before operational use.
- ADS-B coverage is community-fed and has gaps over oceanic and low-coverage regions; positions are advisory, not a surveillance source of record.
- Magic-link deliverability requires a verified sending domain; until one is connected, mail may be filtered.
