# ADR-007: Visibility, profiles, suggestions, agreement

- Status: Accepted
- Date: 2026-12-15

## Context

Friends could rank a playlist together, but saw nothing of each other. A social app needs profiles, which need
a rule on who sees what.

## Decision

**Three levels per playlist** (`playlist.visibility`), chosen by its owner:

| | Who can open it |
|---|---|
| `private` | the people who rank it |
| `friends` | them and the owner's friends |
| `public` | anyone with an account, guests of the demo excluded |

- Playlists that existed before are private. A new import is public.
- A guest's playlists are seen by nobody else, whatever their visibility, until the guest becomes an account.
- A visitor sees the ranking and plays the previews. Duels and the list of members are for those who rank it.
- The API says which of the three someone is: `role` is `owner`, `member` or `viewer`.
- A guest of the demo cannot change the visibility: nobody could reach their profile.
- The visitor can import the same Deezer playlist to rank it on their side.

**A profile is public by default, and can be made private** (`app_user.is_private`). Those who are not friends then
see a name and a button to ask, nothing else: no figures, no friends in common, no playlists. Public playlists of
a private profile are for friends, also by their direct link; their own setting is kept for the day the profile
opens again. People who already rank a shared playlist stay in it.

**Profiles** are reached by username, like friend requests: user ids would let anyone list the accounts.

- Username, arrival date, friends, duels played, playlists ranked, friends in common. The figures cover all
  playlists, private ones included, and never name them.
- The playlists this person owns and the visitor may open. A shared playlist is on its owner's profile only.
  One sees all of one's own, private ones included, with who else can see each.
- Their favourites: the best placed tracks of those playlists, once settled, in playlists far
  enough along to show a podium. Compared by rank within each
  playlist, since ratings of two playlists are not on the same scale. Shared playlists are left out: their
  ratings are those of a group.
- Guests have no profile and see none.

**Agreement** between two people who each ranked the same Deezer playlist alone: the share of pairs of songs that
both put in the same order. 50% is chance, 100% the same ranking. Only tracks with two duels on each side count,
and at least five of them are needed. Only playlists the visitor may open are compared, otherwise the score
would reveal a private one. The visitor's own can be private: only they see the result.

**Suggestions** are the friends of friends, most friends in common first. Anyone can leave the suggestions in the
settings (`app_user.is_suggested`).

## Consequences

- Three rules of access in `playlist_service`: `accessible_to` (ranks it), `visible_to` (may look at it), and
  `get_owned_playlist` (may change it).
- Ending a friendship closes the `friends` playlists at once.
- Agreement is computed at each visit of a profile; nothing is stored.

## Alternatives considered

- Public or private only: sharing with friends would mean showing to everyone.
- A correlation coefficient: more usual, but "you agree on 72% of the pairs" can be explained in one sentence.
