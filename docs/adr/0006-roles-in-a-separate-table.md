# ADR 0006 — Roles in a dedicated table, read via security-definer functions

- Status: Accepted
- Date: 2026-06-11

## Context

SkyTrack has five roles (`admin`, `dispatcher`, `crew`, `maintenance`, `super_admin`) and an approval chain in which a person may only approve records below their own rank. The obvious shortcut — a `role` column on the user's own profile row — is a privilege-escalation vulnerability: any policy that lets a user update their profile lets them make themselves an admin. A second problem is recursion: a policy on a table that reads the same table to decide access deadlocks or errors.

## Decision

Roles live in `user_roles(user_id, role, unique(user_id, role))`, separate from any user-editable record. Policies never read role rows directly; they call `SECURITY DEFINER STABLE` functions with `search_path = public` pinned — `has_role`, `user_has_org_role`, `is_super_admin`, `user_has_category` — and `EXECUTE` is revoked from `anon` and `public`. Role assignment happens only through `approve_pending_user` and admin flows, and `prevent_creator_or_last_admin_demotion/removal` guard against tenant lockout. Server functions re-verify role server-side before privileged work.

## Alternatives rejected

- **`role` column on profiles.** Direct escalation path; rejected outright.
- **Role claims in the JWT only.** Stale until token refresh, and a revocation must take effect immediately.
- **Reading `user_roles` inline in policies.** Causes recursive RLS evaluation.

## Consequences

- Positive: escalation requires database-level privilege, not an API call; multi-role users are natural rows.
- Positive: policies stay short and readable, and the predicate set is auditable in one place.
- Negative: security-definer functions bypass RLS by design and must be reviewed carefully and kept narrow.
- Negative: a role check costs a function call per policy evaluation; the functions are `STABLE` so Postgres can cache within a statement.
