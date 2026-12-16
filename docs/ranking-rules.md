# Ranking rules

The rules of the ranking. They are implemented as pure functions in `backend/app/services/elo_service.py` and
`matchmaking_service.py`; the numbers (K-factors, length of the placement) are the constants of `elo_service.py`
and `backend/app/core/ranking.py`.

What simulations say about these rules, and about other ways of ranking, is in the [ranking study](ranking-study.md).

## Ratings

- Each track has an Elo rating per playlist. All tracks start with the same one.
- A duel is a win, a loss or a draw, and moves the ratings of both tracks by the standard Elo formula.
- Ratings are floats, never rounded in the computation.
- When several people rank a playlist, there is still one rating per track: each duel counts the same, whoever plays it
  ([social rules](social-rules.md)).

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

These priorities apply within the dose below.

Exact ties are broken at random, otherwise songs of one album would always meet first. The exact formula is free, as long as
these priorities hold.

## Dose

Ranking must not feel repetitive, above all with a short album. So each person ranks a playlist in doses:

- In one session, a track plays two duels at most and a pair meets once. This comes before the priorities above.
- When every pair left would break that, the dose is done: the app suggests ranking something else.
- Whoever keeps going gets another dose, with the same limits again, and so on.
- The same track does not play two duels in a row, unless nothing else is left in the dose.
- A session is the duels of one person in one playlist without a break of more than an hour. Leaving the page does not
  end it, and the duels of the others in a shared playlist do not count.

A dose is about one duel per track: 12 for an album of 12 tracks.
