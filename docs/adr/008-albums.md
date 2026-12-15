# ADR-008: Albums first

- Status: Accepted
- Date: 2026-12-15

## Context

Two people rarely have the same playlist, so there was seldom anything to compare between friends. Everyone knows
the same albums, and their tracks hardly ever change.

## Decision

**Albums are what people come for, playlists come second** (Lino's decision). Albums are first on the home page, in
the side bar, on profiles and in the demo. Both work the same way: same pages, same duels, same sharing.

**What everyone shares is stored once.** `album` holds the title, artist, date and cover of an album, under its
Deezer id, and `track` knows its album and its position there.

**What belongs to someone stays in `playlist`**, which is a ranking: of an album (`album_id`) or of a Deezer playlist
(`deezer_playlist_id`), never both. Ratings, duels, members and visibility work on it unchanged.

- An album is imported from its Deezer link, in the same dialog. A bare number is still a playlist.
- An album is taken from Deezer the first time someone ranks it; the next people get it from the database.
- Its title and its cover cannot be changed here, since they are everyone's. Those of a playlist still can.
- The update button corrects the album for everyone, and the tracks of the ranking it is pressed on. Other people's
  rankings follow when they update. No rating is erased.
- The API gives `kind` and `deezer_id`: the number means nothing without the kind, since an album and a playlist can
  have the same one on Deezer.
- The demo gives an album (`DEMO_ALBUM_ID`) and a playlist (`DEMO_PLAYLIST_ID`); either can be left out.

## Consequences

- An album stays in the database when nobody ranks it any more, like the tracks.
- Deezer gives an album with its first 25 tracks. A longer one takes a second request, whose tracks do not name
  their album: `get_album_with_tracks` adds it.
- Each edition of an album (remastered, deluxe) has its own id on Deezer, and often its own tracks. Two people who
  ranked different editions are not compared. `album` is where editions could be linked later.
- Reverting the migration deletes the albums and their rankings.

## Alternatives considered

- Separate tables for the rankings of albums: every duel, member and query would exist twice (see ADR-006).
- Everything in `playlist`, with a `kind`: the first version, never released. The same title and cover were copied
  for each person, and a column named after playlists held the ids of albums.
