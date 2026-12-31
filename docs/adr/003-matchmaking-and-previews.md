# ADR-003: Random ties, shared Deezer quota, renewed previews

2026-12-15 · Accepted

**Problem.** On a new playlist all ratings are equal, and breaking ties by track id made songs of one album always meet
first. Deezer preview links expire after 15 minutes, in the middle of a session. Deezer accepts about 50 requests per 5
seconds and per address, which all visitors share. And it leaves out the previews of music that it does not offer in the
country of whoever asks: on 2026-12-17, the site of `dev`, hosted in London, got none for three albums offered there but not
in the United States, as if its address were American.

**Decision.** Exact ties are broken at random. A preview link is renewed when it is about to expire, or missing: one request
renews the whole playlist, and the result is stored for everyone. All requests of the server go through one gate that stays
under the quota and stops when Deezer refuses. A preview that the server does not have is asked for by the browser, which
has the country and the quota of the visitor. Without Deezer, duels go on without sound.
A track taken off Deezer is heard from the one that has its ISRC, the same recording, asked by the phone: never from a search.

**Price.** The gate lives in memory: several backend processes would each have their own. Deezer only answers a browser with
a script: it runs in a frame without access to the page. What the browser finds is not shared with others.

**Rejected.** One or two requests per duel from the server: the quota would fall with a few visitors.
