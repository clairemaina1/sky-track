# ADR 0004 — Deterministic compliance maths, AI only for judgement

- Status: Accepted
- Date: 2026-08-18

## Context

SkyTrack produces numbers that go to a civil aviation authority and to a carbon auditor: duty-time legality, logbook hours, CO₂ tonnes. It also produces advice during disruption, where the useful output is a ranked set of options a human chooses between. A language model is excellent at the second and unacceptable for the first — a regulator cannot be told a figure came from a model whose output is not reproducible.

## Decision

Split the system. Compliance and reporting figures are pure functions over stored data with cited methodology (`carbonCalculator.ts` → ICAO Doc 9501; `duty.ts` → EASA FTL / Annex 6 ceilings). AI is confined to advisory surfaces — IRROPS recovery options and the role-scoped copilot — with schema-validated output, and its suggestions remain subject to the deterministic vetoes.

## Alternatives rejected

- **Model-computed metrics.** Not reproducible, not auditable, and a hallucinated tonnage or duty limit is a regulatory incident.
- **No AI at all.** Loses the genuine value during disruption, where option generation under time pressure is the bottleneck.

## Consequences

- Positive: every compliance number is unit-testable, explainable line by line, and carries its methodology string into the exported report.
- Positive: an unavailable or misbehaving model degrades advice, never correctness.
- Negative: emission factors and FTL tables must be maintained by hand as standards revise.
- Negative: two code paths and two mental models for "the system says".
