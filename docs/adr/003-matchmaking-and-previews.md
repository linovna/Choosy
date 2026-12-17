# ADR-003: Random ties, shared Deezer quota, renewed previews

2026-12-15 · Accepted

**Problem.** On a new playlist all ratings are equal, and breaking ties by track id made songs of one album always meet
first. Deezer preview links expire after 15 minutes, in the middle of a session. And Deezer accepts about 50 requests per
5 seconds and per address, which all visitors of the app share.

**Decision.** Exact ties are broken at random. A preview link is renewed when it is about to expire: one request renews
the whole playlist, and the result is stored for everyone. A missing one is asked for again in the same way, since Deezer
leaves some out at times. All requests go through one gate that stays under the quota
and stops when Deezer refuses. Without Deezer, duels go on without sound.

**Price.** The gate lives in memory: several backend processes would each have their own.

**Rejected.** One or two requests per duel, as before: the quota would fall with a few visitors.
