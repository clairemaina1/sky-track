# ADR 0005 — Offline-first with a local write outbox

- Status: Accepted
- Date: 2026-09-16

## Context

The people entering the most valuable data are on an apron, in a hangar, or at an uncontrolled airstrip. Connectivity there is intermittent. If an instructor cannot sign a logbook entry or an engineer cannot close a work order without signal, the data is written on paper and typed in later — or never.

## Decision

Ship a PWA. A service worker caches the app shell, assets, and satellite tiles while bypassing auth, API, and database traffic. Writes go through `insertOrQueue`: online, straight to Postgres; offline, appended to a local outbox and replayed in order on reconnect. A top-bar badge always shows `Synced` / `Offline` / `n to sync`.

## Alternatives rejected

- **Online-only.** Loses the field data that makes the product credible.
- **Full local replica with CRDT merge.** Handles concurrent edit conflicts properly, but the complexity and the risk of a wrong automatic merge on a compliance record are not justified at this stage.

## Consequences

- Positive: field entry never blocks; queued items are visible so nothing is silently lost.
- Positive: satellite map remains usable without signal.
- Negative: RLS rejection is deferred until flush, so a queued write can fail later and must surface clearly.
- Negative: ordered replay only — genuine concurrent-edit conflicts are last-write-wins and are deliberately out of scope for now.
- Negative: every new write path must use `insertOrQueue` or it silently loses offline support; this is on the release checklist.
