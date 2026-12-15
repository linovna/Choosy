# ADR-008: Albums are stored once, rankings belong to people

2026-12-15 · Accepted. Why albums come first is in [`product-vision.md`](../product-vision.md).

**Problem.** Albums had to become comparable between people, while playlists already had duels, sharing and profiles.

**Decision.** `album` holds what everyone shares, taken from Deezer once. `playlist` is someone's ranking, of an album
or of a Deezer playlist, never both: duels, members and visibility work on it unchanged. The title and cover of an
album cannot be edited, since they are everyone's.

**Price.** An update corrects the album for everyone, but each ranking follows when its owner updates it. Each
edition of an album (remastered, deluxe) has its own Deezer id: people who ranked different editions are not compared.
Reverting the migration deletes the albums and their rankings.

**Rejected.** Separate tables for the rankings of albums (everything would exist twice). A `kind` column in `playlist`:
tried first, it copied the same title and cover for each person.
