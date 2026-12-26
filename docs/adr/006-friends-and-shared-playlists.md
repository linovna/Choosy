# ADR-006: A shared playlist is a playlist with members

2026-12-15 · Replaced by [ADR-018](018-one-ranking-each.md), except for the friendships.

**Problem.** A playlist belonged to one account, and only its owner could rank it.

**Decision.** The table `playlist_member` lists the people who rank a playlist with its owner; a personal playlist simply
has none, so sharing converts nothing. Everyone's duels move one common rating, and each duel says who played it.
A friendship is one row per pair, lower id first, so that two people cannot have contradictory links.

**Price.** A very active member weighs more than the others. The list of members shows how many duels each played.

**Rejected.** Separate tables for shared playlists (everything would exist twice). One rating per person and a computed
common ranking: fairer, but each member would have to play all the placement duels first. `comparison.user_id` keeps it
possible.
