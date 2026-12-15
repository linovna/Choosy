# ADR-005: Playlist update on demand, hidden tracks

- Status: Accepted
- Date: 2026-12-15

## Context

The tracks of a playlist were frozen at import. Importing again took the latest ones but erased every
rating and duel, which made charts and living playlists impossible to rank over time.

## Decision

- A button updates the playlist **on demand**; nothing is automatic. It costs one Deezer request per
  page of 2000 tracks, and renews the previews on the way.
- Ratings and duels are never erased by an update. `playlist_track.hidden` takes a track out of the
  ranking and of the duels:
  - `gone`: it left the Deezer playlist. If it comes back, so does its rating.
  - `removed`: the owner took it out here. An update brings it back, with its rating, while it is still in the
    Deezer playlist; to lose it for good, remove it there too.
- Removing a track no longer erases its duels: they shaped the ratings of its opponents, which the history
  could not explain any more.
- The two tracks of a duel are locked while its answer is saved, so that simultaneous answers add up.
- A new track starts at 800 and goes through placement matches like any other.
- The title and the cover are not updated, since the user can change them here.

## Consequences

- Every query on the ranking must leave hidden tracks out.
- Hidden tracks pile up in a chart. Measured with 100 visible tracks, 20,000 hidden ones and 50,000 duels:
  every request of the app takes less than 25 ms.
- The ratings can be rebuilt from the history at any time.
- The duels against a hidden track stay in the history and in the count of duels played.
- A track removed by mistake comes back with the next update. At first an update left it out, and only starting
  over brought it back (changed on 2026-12-15, on Lino's decision).
- No track is ever really erased, and no list of removed tracks is shown: the row only explains the history.

## Alternatives considered

- Automatic update: changes would appear in the middle of a ranking session, for no gain.
- Deleting the tracks that left: simpler, but a song that drops out of a chart for a week loses its rating.
