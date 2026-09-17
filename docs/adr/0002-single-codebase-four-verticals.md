# ADR 0002 — One codebase, four branded verticals

- Status: Accepted
- Date: 2026-07-19

## Context

Flight schools, airlines, cargo carriers, and civil aviation authorities buy different products with the same underlying primitives: aircraft, people, hours, compliance. Each buyer expects their own vocabulary and branding ("SkyTrack Flight Schools", "SkyTrack ICAO"), and must never see another client's existence. Naive routes are: fork per vertical, or ship one undifferentiated app.

## Decision

One deployment. A `skytrack_category` enum (`flight_school`, `icao`, `airline`, `cargo`) plus `organization_categories`, `user_category_access`, and a `product_profile` enum (`airline_ops`, `widebody_intl`, `regulator`, `flight_school`, `cargo_ops`, `generic`) drive branding, navigation, terminology, and default dashboards as **configuration**. Category is also an RLS predicate, so scoping is enforced, not cosmetic.

## Alternatives rejected

- **Fork per vertical.** Four codebases, four security surfaces, four migration histories; a security fix has to be applied four times.
- **Feature flags only.** Flags change what renders but not what is readable; they cannot express "this user is cargo-only within an airline group".

## Consequences

- Positive: KQ, Emirates, and KCAA variants are onboarding configuration, not engineering projects — a demo for a new segment takes minutes.
- Positive: one security model, one migration history, one build to verify.
- Negative: every new feature must ask which profiles it belongs to; profile-aware copy adds indirection.
- Negative: seed and demo data must be category-correct or the wrong module appears for a tenant.
