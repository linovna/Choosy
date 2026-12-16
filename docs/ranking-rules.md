# Ranking rules

The rules of the ranking. They are implemented as pure functions in `backend/app/services/elo_service.py` and
`matchmaking_service.py`; the numbers (K-factors, length of the placement) are the constants of `elo_service.py`
and `backend/app/core/ranking.py`.

The search for better ones, and the known limits of these, are in the [ranking research](ranking/README.md).

## Ratings

- Each track has an Elo rating per playlist. All tracks start with the same one.
- A duel is a win, a loss or a draw, and moves the ratings of both tracks by the standard Elo formula.
- Ratings are floats, never rounded in the computation.
- When several people rank a playlist, there is still one rating per track: each duel counts the same, whoever plays it
  ([social rules](social-rules.md)).

## Common ranking of an album

What everyone thinks of the tracks of an album, computed each time it is read (`backend/app/services/common_ranking.py`).

- The score of a track is the share of the other tracks it is preferred to: for each person, then on average. The best
  track of everyone has 100%, the last one 0%. It is not a rating: those of two people are not on the same scale, and
  their mean would squash every gap.
- One voice per person, however many duels they played. A ranking counts from the moment it has a podium
  (`PODIUM_FROM`), and in it the tracks with enough duels (`COMPARABLE_FROM`).
- A track has no score below `MIN_PEOPLE_FOR_COMMON_SCORES` people, a setting of the [environment](../.env.example).
- It compares the tracks of one album, never two albums: no duel links them.
- Whose rankings count is in the [social rules](social-rules.md#common-ranking-of-an-album).

## Undo

- Someone can undo their last duel in a playlist, then the one before, and so on. An undone duel leaves no trace: both tracks get back the rating and the figures they
  had, and the duel leaves the history.
- In a shared playlist, it is too late once anyone has played another duel with one of the two tracks: that
  duel started from the new ratings.

## Placement

A track is **provisional** during its first duels, then **stable**.

- A provisional track has a higher K-factor, so that it finds its level quickly.
- Each track uses **its own** K-factor: a stable track that meets a provisional one keeps the standard K.
- In a shared playlist, everyone's duels count together for the placement.

## Matchmaking

Each duel should teach as much as possible, to reach a stable order in few duels. By priority:

1. **Provisional tracks first**, or they would delay the whole playlist.
2. **A stable opponent for a provisional track**, when there is one: it serves as an anchor.
3. **Close ratings**: the result of an unbalanced duel is known in advance.
4. **No quick repetition** of a pair seen recently.

**One duel in four is a surprise** (`SURPRISE_CHANCE`): a random pair, whatever the priorities. Without it, a new album
would show each track exactly once before any comes back, which is long and predictable.

All this applies within the dose below, surprises included.

Exact ties are broken at random, otherwise songs of one album would always meet first. The exact formula is free, as long as
these priorities hold.

## Dose

Ranking must not feel repetitive, above all with a short album. So each person ranks a playlist in doses:

- In one session, a track plays two duels at most, with the exception below, and a pair meets once. This comes before the priorities above.
- When every pair left would break that, the dose is done: the app suggests ranking something else.
- From 30 tracks (`LONG_PLAYLIST`), a dose would be too long: the app suggests it every 20 duels instead
  (`DUELS_BEFORE_PAUSE`), even if a dose ends in between. What was heard still counts after such a pause. A shorter
  playlist always reaches the end of its dose, and its podium is there at the first pause: when the last tracks of the
  dose cannot meet, one more duel completes it, where a track may play a
  third time or a pair meet again.
- Whoever keeps going after the end of a dose gets another one, with the same limits again, and so on.
- A track may play two duels in a row, never three, unless the playlist is too short to avoid it.
- In a playlist where at least 80 % of the tracks are stable (`STABLE_SHARE`), a provisional track may go past its two duels against stable ones, up to the end of its placement: otherwise, a track
  added to a ranked playlist would wait for the whole dose. It comes after the tracks still in their dose, and the last
  duels are dearer: before the 4th and the 5th of the session, it must stay away for several duels, longer for the 5th
  (`WAIT_BEFORE_DUEL`). In a new or half-ranked playlist, the limit stays at two.
- A session is the duels of one person in one playlist without a break of more than an hour. Leaving the page does not
  end it, and the duels of the others in a shared playlist do not count.

A dose is about one duel per track: 12 for an album of 12 tracks.
