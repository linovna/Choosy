# ADR-016: Figures stored with what changes them

2026-12-25 · Accepted.

**Problem.** The number of duels of a ranking, how far it is, whether it counts for everyone and how many people rank an album or a playlist were counted
again at each visit, by reading the rankings of everyone. With 10,000 made-up people the suggestions of the home page took 1 s, with 100,000
they took 5 s, the search for an album 9 s and the page of a popular one 3 s.

**Decision.** They are columns of `playlist`, `album` and `deezer_playlist`, written in the same transaction as the duel, the setting or the import that changes
them (`services/figures_service.py`). A ranking that starts to count, or stops, adds or takes one: the others are not counted again. The common ranking of an album is kept for an hour beyond 200 people. A page reads only what concerns its
visitor, and two tests hold it: one counts everything again after each test, the other refuses a page that goes through a table of everyone.
At 100,000 people, these three pages take 45, 12 and 13 ms.

**Price.** Whatever changes a ranking must call that service, and lock the ranking, its owner, then the album or the playlist of Deezer, in this order.

**Rejected.** A cache such as Redis: one more service, and the first visitor still waits. Triggers in the database: the rules would be written
twice, out of sight of the tests on SQLite. Views refreshed now and then: they read everyone each time. Rust: these pages waited
for the database, not for a calculation ([ADR-013](013-rust-module.md)).
