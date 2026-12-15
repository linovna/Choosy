# ADR-003: Random ties in matchmaking, fresh preview URLs

- Status: Accepted
- Date: 2026-12-15

## Context

- On a new playlist every track has the same rating. Ties were broken by track id, so neighbouring
  ids, often songs of one album, always met first.
- Deezer preview URLs are signed and expire 15 minutes after Deezer gives them (measured on 2026-12-15).
  The URL saved at import stopped playing in the middle of a session.
- The public Deezer API accepts about 50 requests per 5 seconds and per IP address: every visitor of the
  app shares the same allowance.

## Decision

- The matchmaking priorities do not change; **exact ties are broken at random**. The random source can
  be injected, so tests stay reproducible.
- Covers are read from the database only.
- A preview URL carries its own end date. When one of the two previews of a duel is about to expire,
  **one request renews the whole playlist**, and the result is stored for the next duels and the other
  users. A track that left the Deezer playlist is renewed alone.
- If a link still expires in the browser, on a duel left open, the player asks for a fresh one by itself, once,
  whatever started the preview.
- Every guest of the demo gets the same copy of the playlist, kept 10 minutes in memory.
- All requests go through one gate: 40 per 5 seconds at most, and none for 10 seconds after a quota error
  (5 minutes after a 403 or a 429).

## Consequences

About one Deezer request per playlist and per quarter of an hour of play, whatever the number of duels. If
Deezer does not answer, the duel still works, without sound.

The gate and the demo copy live in memory: with several backend processes, each would have its own.
