# Contributing to SkyTrack

## Branching

`main` is always deployable. Work happens on short-lived branches: `feat/…`, `fix/…`, `chore/…`, `docs/…`. Every branch opens a PR; CI must be green before merge.

## Commit messages

Conventional Commits, imperative mood, scoped where useful:

```
feat(allocation): cascade offers to rank+1 on expiry
fix(carbon): interpolate emission factor for blended SAF
perf(tracker): batch ADS-B polls into one request per tick
docs(adr): record edge runtime decision
```

A commit that changes behaviour explains *why* in the body, not just what.

## Definition of done

1. `bun run lint` and `bunx tsc --noEmit` clean.
2. `bun run build` succeeds (edge runtime constraints only appear in a real build).
3. New table → `GRANT` + RLS + policies in the same migration, and a cross-tenant read attempted as a second tenant to prove isolation.
4. New write path → uses `insertOrQueue` so it works offline.
5. New route → unique `head()` title and description.
6. New compliance calculation → pure function, cited standard, methodology string in the output.
7. New external feed → an entry in `src/lib/data-sources.ts` with publisher, licence, and cadence.
8. Architectural decision → an ADR in `docs/adr/`.

## Reviewing

Reviewers check three things before style: does this widen a tenant boundary, does it move a compliance number out of a deterministic function, and does it add a Node-only dependency the edge runtime cannot bundle.

## Security

Do not open a public issue for a suspected data-isolation defect. Report it privately to the maintainer, include the query and the roles involved, and expect a same-day acknowledgement.
