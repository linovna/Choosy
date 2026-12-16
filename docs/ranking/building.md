# Serving the ranking: cost and data

What the [recommended system](README.md#the-recommended-system) costs, and what it has to store. It is a plan: the
computing times are measured, the requests are counted, neither has been tried on a real database. The order of the
steps is in [`todo.md`](../todo.md).

**Short answer.** The calculation is cheap: under a millisecond per answer on average, for 200 tracks. What costs is the
number of trips to the server and to the database, and that can be reduced without touching the model.

## The calculation

Milliseconds in pure Python, one core, no database (`simulations.product cost`):

| Playlist | One answer, its two tracks | Every track, 3 passes | From scratch, duel by duel | From scratch, one count per pair | Distinct pairs |
| --- | --- | --- | --- | --- | --- |
| 50 tracks, 1,000 duels | 0.1 | 6 | 99 | 18 | 363 |
| 200 tracks, 4,000 duels | 0.1 | 22 | 433 | 141 | 2,798 |
| 200 tracks, 50,000 duels | 1.2 | 377 | 6,678 | 1,435 | 8,161 |

- Refitting the two tracks of a duel only reads their own duels, whatever the size of the playlist.
- Refitting 200 tracks after 4,000 duels takes about 75 ms when starting from the previous ratings (ten passes). Once
  per round, that is less than a millisecond per answer. Twenty answers a second would use less than 2% of a core.
- What grows is the history. Counting per pair bounds it, because the number of pairs stops at 19,900 for 200 tracks,
  and [periods of a year](time-and-people.md#periods-precisely) bound it for good.

The count per pair was timed on win-or-loss duels. With four answers it needs one count per pair *and kind of answer*.

## One answer, one call

| When | What happens | Requests |
| --- | --- | --- |
| Every answer | One call stores the answer, refits its two tracks and returns the next duel | About 8: the account, the playlist, rating, doubt and number of duels of each track, past duels of the two tracks, one insert, two updates, one counter |
| Once per round | In the same call: one `GROUP BY` pair and kind of answer, the refit, one grouped update | 2 more |

- **Choosing the duel** takes one pass over the tracks and three numbers for each: rating, number of duels, and past
  meetings with the least played one. Titles, artists and covers are only needed for the two tracks shown.
- **No background job and nothing in memory** between two calls: everything starts from the database, which suits
  on-demand hosting.
- **The lock.** A full refit changes every rating: lock the row of the playlist for the time of the calculation, not
  only two tracks, or two simultaneous answers would overwrite each other.

### What to remove first

Counted on the code of December 2026, playlist of 200 tracks: 3 calls and 13 SQL statements per duel (7 to store the
answer, 4 for the next duel, 2 to refresh the playlist). Three costs do not depend on the algorithm:

- the playlist is read three times, each time with a count of its duels that grows with the history: store a counter;
- the 200 tracks are loaded with their metadata to choose a duel: 23 ms without any network, most of the time of that
  call;
- the answer and the next duel are two trips instead of one.

## What to store

**Duel.** The fact, never rewritten.

- Five answers: much better, better, draw, worse, much worse.
- The author, the date, and the two global tracks.
- How it was asked: which excerpt played first, and which track was on which side.
- "I do not know this track", stored and not counted.
- Not needed: whether a strong choice was available, since it always is.

**Track in a playlist.** A cache of the reading.

- Rating, doubt, number of duels; rating and doubt at the start of the period.
- The constraint "rating at least zero" has to go: with marked tastes, a refit spreads ratings over more than 1,000
  points on each side of 800.

**Playlist.** Fitted spread, number of duels, answers since the last refit, start of the period.

**Member.** Their threshold for strong choices. For a playlist of one person, it is the owner's.

**Ratings before and after a duel.** They keep their meaning: what the person saw move on the screen, the local update.
They no longer describe the whole playlist, since the other tracks move at the next refit. Curves over time are computed
by replaying the refit at a few dates.

**Indexes.** The duels of a track in a playlist: (playlist, first track) and (playlist, second track).

**Two traps in the existing data.** The author is empty for deleted accounts: those duels must not be read as one very
active person. And the duels of a track removed from the playlist still teach something about the others: keep them in
the calculation.

## Ratings are a cache

Changing the algorithm, cutting the history into periods, correcting a bias once it is measured: none of this loses
anything, as long as duels are kept intact and complete. It is the only thing that cannot wait.

Undoing a duel or removing a track is a new calculation, whose result does not depend on the order of the duels.

The refit stays a pure function, in `services/`, without access to the database. It can then be tested on what the
simulations assert: the same result whatever the order, a person alone who loses nothing, the cases of the [groups
table](time-and-people.md#the-candidates).
