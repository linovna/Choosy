# ADR-003: Random ties in matchmaking, fresh preview URLs

- Status: Accepted
- Date: 2026-12-15

## Context

- On a new playlist every track has the same rating. Ties were broken by track id, so neighbouring
  ids, often songs of one album, always met first.
- Deezer preview URLs are signed and expire. The URL saved at import stopped playing after a while.

## Decision

- The matchmaking priorities do not change; **exact ties are broken at random**. The random source can
  be injected, so tests stay reproducible.
- Cover and preview URLs are **fetched again when a duel is served**, and kept 10 minutes in memory.
  `GET /tracks/{id}/preview` does the same for the playlist page.

## Consequences

Two Deezer calls per duel, in parallel. If Deezer does not answer, the duel still works without sound.
