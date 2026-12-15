# ADR-005: Updating a playlist hides tracks, never deletes them

2026-12-15 · Accepted

**Problem.** Tracks were frozen at import, and importing again erased every rating and duel.

**Decision.** A button updates the playlist on demand and keeps ratings and duels. A track that left Deezer, or that the
owner removed, is hidden (`playlist_track.hidden`). It comes back with its rating at the next update if Deezer has it.
Its duels stay: they shaped the ratings of the others, and the ratings can be rebuilt from the history.

**Price.** Every query on a ranking must leave hidden tracks out. They pile up, without harm: every request stayed
under 25 ms with 20,000 of them. A track removed here but still on Deezer comes back with the next update.

**Rejected.** Automatic updates (changes in the middle of a session); deleting the tracks (a song that leaves a chart for
a week would lose its rating).
