# ADR-006: Friends and shared playlists

- Status: Accepted
- Date: 2026-12-15

## Context

Every playlist belonged to one account and only its owner could rank it. The app becomes social: people
are friends with each other, and several of them can rank the same playlist.

## Decision

**One kind of playlist.** A playlist keeps its owner (`playlist.user_id`). The new table `playlist_member`
lists the other people who rank it. A personal playlist is simply one without members: sharing it, or
taking everyone out, converts nothing and loses nothing.

**One common rating.** In a shared playlist, every duel moves the same Elo, whoever plays it, with the same
weight.

**Each duel says who played it.** `comparison.user_id`, filled with the owner for the duels played before.
If that account is deleted, the duel stays without a name, since the ratings depend on it.

**Friendship is one row per pair** (`friendship`), the lower user id first, so that two people cannot have
two contradictory links. It is a request until `accepted_at` is set. People are found by exact username:
there is no directory, and an email address is never shown to anyone else.

**Who can do what:**

| | Owner | Member |
|---|---|---|
| See, play duels | yes | yes |
| Update from Deezer, remove a track | yes | no |
| Rename, change the cover, start over, delete | yes | no |
| Add a friend, take someone out | yes | no |
| Leave | no | yes |

- Only a friend can be added, without a second confirmation: the friendship was one, and leaving is always
  possible.
- Ending a friendship changes nothing in the playlists already shared.
- Starting over erases everyone's duels but keeps the members.
- Guests of the demo have no friends and share nothing: their account disappears after 24 hours.

## Consequences

- Access goes through `accessible_to` (owner or member) or `PlaylistService.get_owned_playlist`. No other
  query should compare `playlist.user_id` with the current user, except to look for a personal copy.
- A very active member weighs more than the others, by the number of duels played. The members list shows
  that number.
- Someone can own a personal copy of a Deezer playlist and be a member of a friend's: two separate rankings.

## Alternatives considered

- Two tables, personal and collaborative: every track, duel and query would exist twice, and sharing a
  playlist would mean moving its history.
- One rating per person and a computed common ranking: fairer, but each member must play all the placement
  duels before the ranking means anything. It stays possible later: `comparison.user_id` is enough to
  compute it from the history.
