# Serving the ranking: cost and data

What the [recommended system](README.md#the-recommended-system) costs, and what it stores. The computing times are
measured on the calculation alone; the statements are those of the application, counted by a test.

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

### The shipped code, in Rust

It also reads draws, repeats and the threshold of each person. Milliseconds, ten passes from the previous ratings, 20 duels per
track in all, before and after [its move to Rust](../../backend/native/README.md) on 2026-12-23, on the same computer:

| Refit of every track | Alone, Python | Alone, Rust | 5 people, Python | 5 people, Rust |
| --- | --- | --- | --- | --- |
| 12 tracks | 2.4 | 0.05 | 4.7 | 0.09 |
| 200 tracks | 70 | 1.8 | 77 | 2.1 |
| 1,000 tracks | 360 | 12 | 413 | 14 |

The two tracks of one answer go from 0.1–0.4 ms to 0.01–0.2 ms, and the [ranking of everyone](everyone.md) on an album of 14 tracks from
13 to 1 ms for 100 people, and from 123 to 18 ms for 1,000. What is left is mostly Python handing its lists over.

What a person waits for is the whole request that saves an answer, here with a PostgreSQL on the same computer:

| One answer | Python | Rust | Of which refit, before |
| --- | --- | --- | --- |
| Album of 12 tracks, alone or with 5 people | 15–25 | the same | 0–6 |
| 200 tracks, alone, at the end of a round | 124 | about 55 | 71 |
| 200 tracks, 5 people, every answer | 118 | about 50 | 78 |
| 1,000 tracks, 5 people, every answer | 553 | about 190 | 416 |

So albums gain nothing one can feel. Long playlists ranked by several people do. The rest is the
database, 14 to 18 statements, and the objects that SQLAlchemy builds for every track.

What compares many people followed on 2026-12-29. Milliseconds, on made-up people, albums of 15 tracks, without the database:

| | Python | Rust |
| --- | --- | --- |
| How alike I am with 100 people, 10 albums each | 125 | 1.8 |
| The same with 200 people, 30 albums each | 891 | 10 |
| The duel that divides 20 friends, on 20 albums | 6.6 | 3.0 |
| The same for 100 friends, on 50 albums | 64 | 21 |
| Who answers to a name, among 15,000 people | 29 | 5 |
| The same among 100,000 | 191 | 35 |

The database then still reads every name: beyond, the search needs an index, not a faster loop.

## One answer, one call

One call stores the answer, refits its two tracks and returns the next duel with the figures of the playlist: at most 14
statements, whatever the history. Once per round it also reads the count per pair and kind of answer of the whole
playlist, instead of that of the two tracks, and refits everything.

- **Choosing the duel** takes one pass over the tracks and three numbers for each: rating, number of duels, and past
  meetings with the least played one. Titles, artists and covers are only read for the two tracks shown.
- **No background job and nothing in memory** between two calls: everything starts from the database, which suits
  on-demand hosting.
- **The lock.** A refit changes every rating: the row of the playlist is locked for the time of the calculation, or
  two simultaneous answers would overwrite each other.

### What must stay light

- The answer is committed before anything else, and a next duel that fails, or that has to wait for Deezer, is left out:
  the app then asks for it with its own request.
- The number of duels of a playlist needs no stored counter: it is the sum of `matches_played` of its tracks, hidden ones
  included, divided by two.

## What is stored

**Duel.** The fact, never rewritten: the answer, the author, the date, the two tracks with their side, and which
excerpt played first. A skipped duel is stored too, and counted nowhere. Whether a strong choice was available is not
needed, since it always is.

**Track in a playlist.** A cache of the reading: rating and doubt, now and at the start of the period.

**Playlist.** Fitted spread, answers since the last refit, start of the period and last duel put away.

**Voice.** One per person and playlist, with their threshold of "much better", their margin for draws and how much they repeat their answers. It stays when the
account is deleted: otherwise all the duels without an author would be read as one very active person.

**Ratings before and after a duel.** What the person saw move on the screen, the local update. The ratings before it are
those of the ranking at that moment, refits included: they draw the [history](../pages.md#history) in one statement, without any
calculation (`history_service.py`). Between two duels of a track, its small moves at the refits are not known. Reading it takes about
30 ms after 500 duels, 0.6 s after 50,000.

**The duels of a track** are found by the indexes on each side of the duel. Those of a track removed from the playlist stay in the
calculation, since they still teach something about the others.

## Ratings are a cache

Changing the algorithm, cutting the history into periods, correcting a bias once it is measured: none of this loses
anything, as long as duels are kept intact and complete. It is the only thing that cannot wait.

Undoing a duel or removing a track is a new calculation, whose result does not depend on the order of the duels.

The refit is a pure function, in `services/`, without access to the database. It is tested on what the
simulations assert: the same result whatever the order, a person alone who loses nothing, the cases of the [groups
table](time-and-people.md#the-candidates).
