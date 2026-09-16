# SkyTrack — Custom Logic & Workflows

The rules below are the product. Each one is deterministic, unit-testable, and traceable to a published standard; AI is used only where judgement (not arithmetic) is required, and never as the source of a compliance number.

## 1. Carbon accounting — ICAO Doc 9501 / CORSIA

`src/lib/carbonCalculator.ts`

Emission factors (kg CO₂ per kg fuel):

| Fuel | Factor |
| --- | --- |
| Jet A-1 / Jet A | 3.16 |
| Avgas 100LL | 3.10 |
| Neat SAF (lifecycle basis) | 0.15 |

```
grossCO2 = fuelBurnKg × EF
```

For a blended SAF uplift at fraction `p` the factor is linearly interpolated, which is what makes the number defensible on an audit:

```
EF_blend   = 3.16 × (1 − p) + 0.15 × p
safSaving  = fuelBurnKg × (3.16 − EF_blend)
netCO2     = max(0, grossCO2 − verifiedOffsetKg)
```

Derived intensity metrics reported to management and regulators: `CO₂ per pax` = `netCO2 / paxCount`, `CO₂ per NM` = `netCO2 / distanceNm`, and both gross and net in tonnes. Offsets are subtracted only when a verified offset quantity exists, and never below zero. Every result carries its methodology string so an exported report states the basis it was computed on.

**Optimisation loop.** Actual burn (`flights.fuel_actual_kg`) is differenced against plan (`fuel_planned_kg`) per tail, route, and flight level. Persistent positive variance ranks tails and city pairs on the fuel-burn heatmap, which is where the recoverable tonnes — engine wash, weight reduction, route/level change, SAF allocation — are actually found.

## 2. Duty-time enforcement — EASA FTL / ICAO Annex 6 shape

`src/lib/duty.ts`

Maximum flight duty period by sector count (acclimatised start):

| Sectors | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Max FDP (h) | 13 | 12.5 | 12 | 11.5 | 11 | 10.5 | 10 | 9 |

An assignment is rejected if **any** of these hold:

```
requestedFDP > maxFDP(sectors)
restAvailable < max(10, requestedFDP)
hoursLast7Days  + requestedFDP > 60
hoursLast28Days + requestedFDP > 190
```

The check returns every failing reason, not just the first, so a dispatcher sees the whole obstacle at once. This is a hard block in the allocation UI: a crew member who fails cannot be offered the flight, which is how fatigue-driven delay and violation risk are removed rather than merely reported. Thresholds are intentionally conservative defaults, overridable per operator's approved Operations Manual.

## 3. Dual-layer crew allocation with cascade

`src/routes/_authenticated/allocation.tsx`, ledger in `crew_assignments`

Pilot and cabin layers are solved independently (`crew_layer`), because a cabin shortfall must not block a flight-deck decision.

**Eligibility filter** — a crew record enters the candidate pool only if all hold:
1. `status` not in (`On-Leave`, `Fatigue-Hold`)
2. `checkDutyAssignment(...)` passes (§2)
3. `crew_is_clear(crew_id, days)` — no licence, medical, or type rating expiring inside the flight window
4. base/positioning is feasible for the departure station
5. required `certifications` cover the aircraft type

**Ranking** — surviving candidates are ordered by: duty-hours headroom (most rested first), then base match (no positioning cost), then currency on type, then total hours as a stability tiebreak. The resulting order is written to `crew_assignments.rank`.

**Cascade** — the operations manager sets the response window `W`. Rank 1 receives a priority-coded push notification with `expires_at = now() + W` and a visible countdown. Then:

```
accept              → status = accepted, subsequent ranks voided
decline             → status = declined,  offer moves to rank+1
now() > expires_at  → status = expired,   offer moves to rank+1 (auto-decline)
pool exhausted      → status = cascaded,  escalate to dispatcher + marketplace
```

Every transition is timestamped with a reason, which yields an audit trail explaining exactly why the person who flew was the person who flew — the artefact a regulator asks for after an incident.

## 4. Automated maintenance ticket generation

`/predictive`, `/mro`, table `maintenance`

Two generators write work orders, both stamped in `triggered_by`:

**Threshold.** When `aircraft.flight_hours_total` crosses a scheduled interval or `next_maintenance_due − now()` falls under the planning horizon, an `Open` work order is created with priority derived from remaining margin. Duplicate suppression keys on (aircraft, title, open state) so a recurring check does not spawn a queue of identical tickets.

**Predictive (RUL).** A health score per tail is a weighted composite of: fuel-burn variance vs type baseline, open defect count and age, cycles since last heavy check, and hours-to-due margin. The score is trended; remaining useful life is the linear extrapolation of that trend to the intervention threshold. Crossing the alert band raises a `predictive` work order plus a priority alert, and drops the tail's utilisation forecast so scheduling stops assigning it revenue flights it will not be able to fly.

Status flow: `Open → In-Progress → Pending-Parts → Completed`, with `Escalated` for AOG risk. `estimated_hours` versus `actual_hours` feeds back into the next estimate.

## 5. Delay mitigation and IRROPS recovery

`src/lib/disruptionRecovery.functions.ts`

Deterministic layer: departure risk per flight is assembled from inbound aircraft position (ADS-B), turn-time feasibility, crew readiness, station weather (METAR/TAF), and NOTAM constraints. This produces the delay-prediction chip on every flight row.

Judgement layer: a dispatcher or admin — enforced server-side with `has_role`, not by hiding a button — requests a recovery plan. The server function returns strictly validated JSON: three ranked options drawn from `Aircraft_Swap`, `Crew_Reallocation`, `Route_Divert`, `Delay_Accept`, `Cancellation`, `Charter_Substitute`, `Wet_Lease`, `Pax_Reprotection`, each with concrete steps, estimated delay-minutes recovered, estimated USD cost, and a confidence value, plus explicit regulatory caveats. Options are advisory; the duty and credential rules in §2 and §3 still veto anything that is not legal to fly.

## 6. Asset utilisation

Per tail and per fleet: revenue hours ÷ available hours, where available hours exclude AOG, maintenance, and standby-by-necessity. Utilisation is intersected with health score to separate *idle because unsold* from *idle because unserviceable* — the two conditions look identical on a schedule and demand opposite responses. Surplus capacity can be published to the marketplace (wet lease, dry lease, charter, crew) without exposing contact PII until a reveal, which is logged in `marketplace_reveal_log`.

## 7. Logbook verification and CAA export

`src/lib/logbookPdf.ts`

Entries preferentially originate from telemetry — GPS block times or ACARS OUT/OFF/ON/IN — rather than typing, and the provenance is recorded per entry. An instructor approval is required before an entry counts. Export emits an ICAO Annex 1-style PDF: standard column set, page and grand totals, signature and stamp block, and a verification hash over the entry set so an authority can detect post-signature alteration.

## 8. AI containment

The copilot (`src/routes/api/chat.ts`) never queries with elevated privilege. It builds a Supabase client from the caller's own JWT, verifies organisation membership, resolves the role, and exposes tools accordingly — `performanceOverview` exists only for admins and dispatchers. Cross-tenant leakage is therefore impossible even if the model is prompt-injected: RLS refuses the read.
