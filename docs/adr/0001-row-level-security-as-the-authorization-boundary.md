# ADR 0001 — Row-level security is the authorisation boundary

- Status: Accepted
- Date: 2026-06-11

## Context

SkyTrack hosts competing operators in one database: an airline, a cargo carrier, a flight school, and a regulator may all be tenants simultaneously. The catastrophic failure mode is one operator seeing another's fleet, rates, crew, or delay record. That single leak ends the company, regardless of how good the product is.

Authorisation could live in (a) React, (b) a service layer between the app and the database, or (c) the database itself.

## Decision

Every tenant-scoped table has RLS enabled with policies built from security-definer predicates (`user_in_org`, `user_has_category`, `has_role`, `is_super_admin`, `user_is_provisioned`). Queries run as `authenticated` with the caller's JWT forwarded. The UI decides only what to *render*; the database decides what is *readable*.

## Alternatives rejected

- **Guard in React / route loaders.** A single forgotten `.eq("org_id", …)` leaks another airline's data. Too many call sites, no central enforcement.
- **Middleware service layer.** Centralises the check but still relies on every query going through it; adds a hop and a second deployable.
- **Database per tenant.** Strongest isolation, but migrations, cross-tenant super-admin views, and the marketplace become intractable at the size of team that exists.

## Consequences

- Positive: a bug in a component cannot cause cross-tenant leakage — the read simply returns nothing. The AI copilot is safe by construction because it queries with the caller's own token.
- Positive: the public API and MCP tools inherit the same rules for free.
- Negative: policies are harder to author and debug than application `if` statements; every new table costs GRANT + RLS + policy work in the same migration.
- Negative: the RLS-bypassing service-role client must be quarantined to verified server paths and imported dynamically.
