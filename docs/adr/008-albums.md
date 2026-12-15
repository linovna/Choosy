# ADR-008: Albums

- Status: Accepted
- Date: 2026-12-15

## Context

Two people rarely have the same playlist, so there was seldom anything to compare between friends. Everyone knows
the same albums.

## Decision

**An album is a playlist of another kind** (`playlist.kind`, `playlist` or `album`), with an `artist`. Duels,
ratings, sharing, visibility and profiles work on it unchanged.

- It is imported from its Deezer link, in the same dialog. A bare number is still a playlist.
- `deezer_playlist_id` holds the Deezer id of the album. An album and a playlist can have the same number there:
  the id never goes without the kind (uniqueness, renewal of the previews, agreement).
- Agreement counts the albums both people ranked alone, like the playlists.
- The tracks of an album do not change, so the date of the last update is not shown. The update button stays: it
  brings back a track removed by mistake.

## Consequences

- Importing an album takes two requests to Deezer, renewing its previews one. Deezer gives an album with its first
  25 tracks only: a longer one takes one more each time, whose tracks do not name
  their album: `get_album_tracks` adds it, otherwise the import would erase the cover of tracks other playlists use.
- Each edition of an album (remastered, deluxe) has its own id on Deezer, and often its own tracks. Two people who
  ranked different editions are not compared.
- Reverting the migration deletes the albums and their duels.

## Alternatives considered

- Separate tables for albums: every track, duel and query would exist twice (see ADR-006).
- Renaming `deezer_playlist_id` and the `/playlists` routes: more exact, but it changes the whole API for no new
  behaviour.
