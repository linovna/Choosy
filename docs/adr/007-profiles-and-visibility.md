# ADR-007: Visibility, profiles, suggestions, agreement

- Status: Accepted
- Date: 2026-12-15

## Context

Friends could rank a playlist together, but saw nothing of each other. A social app needs profiles, which need
a rule on who sees what.

## Decision

**One choice for the whole account** (`app_user.visibility`), public by default:

| | Who sees the profile, with its playlists and albums |
|---|---|
| `public` | anyone with an account, guests of the demo excluded |
| `friends` | friends |
| `private` | nobody else |

- A playlist or an album can be hidden (`playlist.is_hidden`): it leaves the profile and only the people who rank it
  can open it.
- The others see a name and a button to ask, nothing else: no figures, no friends in common, no direct link to a ranking.
- People who already rank a shared playlist stay in it, whatever its owner chooses.
- A visitor sees the ranking and plays the previews. Duels and the list of members are for those who rank it.
- The API says which of the three someone is: `role` is `owner`, `member` or `viewer`.
- The visitor can import the same playlist or album to rank it on their side.
- Guests are outside of all this: they see no profile and nobody sees theirs.

This replaced, on the day it was written, three levels on each playlist plus a private profile: the two crossed, and a
"public" playlist of a private profile was in fact for friends. Migration 0010 shows nothing to more people than
before: an account that showed nothing became `private`, and playlists narrower than their account became hidden.

**Profiles** are reached by username, like friend requests: user ids would let anyone list the accounts.

- Username, arrival date, friends, duels played, friends in common. The duels include those of hidden playlists,
  without naming them.
- The first page is an overview: agreement, favourites, and the five most ranked playlists and albums. Each kind then has
  its own page with everything, a search and an order, since a regular has dozens of playlists and hundreds of albums.
- The playlists and albums this person owns. A shared one is on its owner's profile only. One sees one's own hidden
  ones, marked as such.
- Their favourites: the best placed tracks of those playlists, once settled, in playlists far
  enough along to show a podium. Compared by rank within each
  playlist, since ratings of two playlists are not on the same scale. Shared playlists are left out: their
  ratings are those of a group.
- Guests have no profile and see none.

**Agreement** between two people who each ranked the same Deezer playlist alone: the share of pairs of songs that
both put in the same order. 50% is chance, 100% the same ranking. Only tracks with two duels on each side count,
and at least five of them are needed. Hidden playlists of the other person are left out, otherwise the score
would reveal them. The visitor's own can be hidden: only they see the result.

**Suggestions** are the friends of friends, most friends in common first. Anyone can leave the suggestions in the
settings (`app_user.is_suggested`).

## Consequences

- One rule of visibility, `open_to` in `playlist_service`, for profiles and playlists alike. Besides it, `accessible_to`
  (ranks it) and `get_owned_playlist` (may change it).
- Ending a friendship closes a `friends` profile at once.
- Showing some playlists to everyone and others to friends only is no longer possible.
- The full lists are sent at once and sorted in the browser: 140 albums are 48 kB. To page if people reach thousands.
- Agreement is computed at each visit of a profile; nothing is stored.

## Alternatives considered

- A level on each playlist: more precise, but hard to predict along with the account, see above.
- Public or private only: sharing with friends would mean showing to everyone.
- A correlation coefficient: more usual, but "you agree on 72% of the pairs" can be explained in one sentence.
