# ADR-003: Random ties, shared Deezer quota, renewed previews

2026-12-15 · Accepted

**Problem.** On a new playlist all ratings are equal, and breaking ties by track id made songs of one album always meet
first. Deezer preview links expire after 15 minutes, in the middle of a session. And Deezer accepts about 50 requests per
5 seconds and per address, which all visitors of the app share.

**Decision.** Exact ties are broken at random. A preview link is renewed when it is about to expire: one request renews
the whole playlist, and the result is stored for everyone. A missing one is asked for again in the same way. All requests
go through one gate that stays under the quota and stops when Deezer refuses. Without Deezer, duels go on without sound.

**Price.** The gate lives in memory: several backend processes would each have their own.
Deezer leaves out the previews of music that it does not offer in the country of whoever asks, and here the server asks,
not the visitor. On 2026-12-17, the site of `dev`, hosted in London, got none for three albums offered in the United
Kingdom but not in the United States, and all of those offered in both: Deezer seems to take its address for an American
one. Asking again only helps if that address changes.

**Rejected.** One or two requests per duel, as before: the quota would fall with a few visitors.
