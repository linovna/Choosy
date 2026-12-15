# ADR-001: No Deezer sign-in

2026-03-25 · Accepted

**Problem.** Signing in with Deezer requires an `app_id` and a secret, which are not available.

**Decision.** Use the public Deezer API only. The app keeps its own accounts, so that a Deezer sign-in could be added
later.

**Price.** Only public playlists can be imported, and a ranking cannot be sent back to Deezer.

**Rejected.** Waiting for the keys (it blocked everything else); no accounts at all (rankings belong to people).
