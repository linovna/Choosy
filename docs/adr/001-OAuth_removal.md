# ADR-001: No Deezer sign-in

2026-03-25 · Accepted

**Problem.** Signing in with Deezer requires an `app_id` and a secret, which are not available.

**Decision.** Use the public Deezer API only. The app keeps its own accounts, so that a Deezer sign-in could be added
later.

**Price.** Only public playlists can be imported, and a ranking cannot be sent back to Deezer.
Still so on 2026-12-31: Deezer [said in October 2025](https://en.deezercommunity.com/features-feedback-44/api-auth-impossible-80857)
that new access is closed to individuals, without a date. The app gives a file instead, for a service of transfer.

**Rejected.** Waiting for the keys (it blocked everything else); no accounts at all (rankings belong to people).
