# Which duel to ask next

The words and the protocol are in [`method.md`](method.md); the reading of the answers in [`ratings.md`](ratings.md).

**Short answer.** The track that has played least meets the closest rating, with a price on pairs that already met.
It does as well as the cleverest choices, takes one pass over the tracks, and keeps everyone playing, the extremes
included. Letting the best fifth play 1.5 times as often keeps the favourites in sight for almost nothing.

## The landscape

Five families were tried.

| Family | Candidates | Idea |
| --- | --- | --- |
| Simple rules | Balanced, closest rating without a price on repeats, random pairs | Fair shares, close levels |
| Tournaments | Swiss rounds | Everyone plays once a round, against their level |
| Sorting | Binary insertion, merge sort, quicksort | Fewest comparisons if nobody is ever wrong |
| Information | The duel that teaches most, Thompson sampling, the duel that most shrinks the doubt on gaps | Compute what each duel would bring |
| More than duels | Three piles, then duels | [`answers.md`](answers.md#piles-a-first-sort-by-hand) |

Order after 2 and 10 duels per track, 50 tracks, win or loss, 200 playlists (± 0.6). All are read by Bradley-Terry
with a fixed prior, so that only the duels differ, except where the line says otherwise:

| Duels | Close, 2 | Close, 10 | Marked, 2 | Marked, 10 |
| --- | --- | --- | --- | --- |
| Three piles, then balanced | 69.5% | 82.6% | 79.7% | 91.9% |
| **Balanced** | 68.0% | 82.2% | 75.6% | 91.7% |
| Closest rating, repeats cost nothing | 68.0% | 82.0% | 75.6% | 91.3% |
| Swiss rounds | 67.9% | 82.2% | 75.2% | 91.4% |
| The duel that teaches most, every pair examined | 67.6% | 82.2% | 75.5% | 91.6% |
| The opponent that teaches most to the least played | 67.7% | 81.9% | 75.3% | 91.5% |
| The duel that most shrinks the doubt, full Bayesian | 68.0% | 82.4% | 75.6% | 91.3% |
| Thompson sampling | 67.8% | 81.5% | 74.8% | 90.2% |
| Merge sort, repeated | 67.7% | 81.0% | 74.1% | 90.0% |
| Random pairs | 67.0% | 80.9% | 73.2% | 88.1% |
| Quicksort, repeated | 62.3% | 79.8% | 67.2% | 89.2% |
| Binary insertion alone (earlier series) | 60.3% | 75.1% | 64.0% | 87.9% |
| Swiss rounds, read by the share of wins | 66.8% | 80.4% | 72.5% | 86.6% |

- **Sensible choices are equal.** Fair shares and close levels are enough; computing the best duel does not pay.
- **Random pairs are not absurd**: one point behind for close tastes, 3.6 for marked ones. Distance at 10 / 20 duels per
  track: 118 / 89 points against 133 / 103 for balanced duels with close tastes, because some of their duels are far
  apart and correct a wrong prior; 297 / 233 against 280 / 226 with marked ones.
- Thompson sampling wins a little at 25 answers (67.7% against 65.9% for marked tastes) and loses it afterwards, like
  any rule that accepts a wider range of opponents: within 300 points, 67.7%.

### When the choice of duels matters

Not at the start, if the reading is good. Answers needed for 75% close / 80% marked, win or loss, all read by
Bradley-Terry, 400 playlists: 116 / 74 with balanced duels, 119 / 74 with duels chosen between the closest ratings of
the playlist by an Elo. The gap comes later: after 20 duels per track, with one strong choice for five answers, 88.6%
against 86.3% for close tastes and 95.3% against 93.5% for marked ones. Changing the reading alone thus gives most of
the early gain; changing the duels gives the rest of the way.

### Why sorting algorithms do not fit

They assume that an answer is true for good.

- *Binary insertion* is close to the theoretical minimum for a listener who is never wrong: 100% at round 9 for 50
  tracks, when balanced duels are at 97.8% after ten. With a real listener an error is never corrected, and the order
  stops around 75% for close tastes. It is also slow to become useful: while a fraction `f` of the tracks is placed,
  only `50% + f/2` of the pairs can be right.
- *Insertion, then balanced duels* repairs the errors and reaches 81.5% at 10 duels per track for close tastes, but
  keeps the slow start: 157 answers for 75% and 219 for 80%, against 112 and 195 for balanced duels alone. For marked
  tastes, 107 and 140 against 48 and 72. The Bayesian reading is the soft version of the same idea: a dichotomy on all
  the tracks at once that can change its mind.
- *Quicksort* compares each track to a pivot: half of every answer measures the pivot once more.

Answers needed for 75% / 80% of the pairs, 50 tracks, win or loss, 200 playlists:

| Algorithm | Close tastes | Marked tastes |
| --- | --- | --- |
| Theoretical limit of duels | 74 / 141 | 20 / 24 |
| Three piles, then balanced duels | 95 / 178 | 41 / 54 |
| Balanced duels, Bradley-Terry | 112 / 195 | 48 / 72 |
| Full Bayesian | 113 / 190 | 49 / 72 |
| Closest pair of the playlist by an Elo, read by Bradley-Terry | 117 / 215 | 49 / 74 |
| Binary insertion, then balanced duels | 157 / 219 | 107 / 140 |

## Balanced duels, precisely

1. Take the track with the fewest duels. Ties are drawn at random.
2. Among the others, take the smallest `gap + 100 points × number of past meetings`. Ties are drawn at random.

**The whole history counts in step 2.** With a memory of the last 50 duels only, pairs come back, and a listener who
always repeats the same answer teaches nothing: 82.9% of the pairs in order instead of 86.4% at 20 duels per track.

**Opponents should be close, not only neighbours.** If each track only ever met the few tracks next to it, the ranking
would be a chain: each link is right, the ends drift. Calculation from the information matrix, for an order already
known, 50 tracks (by script, linear approximation: compare the columns, the values are not forecasts):

| Opponents among the nearest | 2 | 4 | 8 | 16 | 32 | Anyone |
| --- | --- | --- | --- | --- | --- | --- |
| Close tastes, 10 duels per track: pairs in order | 51% | 52% | 56% | 65% | 76% | 80% |
| error, in shares of the spread | 1.10 | 1.07 | 1.01 | 0.87 | 0.70 | 0.64 |
| 40 duels per track: pairs in order | 54% | 60% | 73% | 85% | 90% | 90% |
| Marked tastes, 10 duels per track | 52% | 55% | 62% | 74% | 81% | 77% |
| error, in shares of the spread | 0.99 | 0.97 | 0.91 | 0.82 | 0.74 | 0.79 |
| 40 duels per track | 58% | 67% | 83% | 93% | 94% | 92% |

Balanced duels avoid the chain by themselves: the early ratings are wrong enough to mix everyone, and the price on past
meetings pushes each track further away.

## Do the extremes keep playing?

A rule that looks for the best duel looks for close ratings, and a track alone at the top has no neighbour: it stops
playing just when one would like to know how far ahead it is. Starting from the least played track removes the problem
by construction, whatever reads the answers.

Spread fitted, free strong choices, 60 to 100 playlists. "Best tenth": duels played by the best tenth of the tracks,
the mean being 1.

Close tastes:

| Choice of the duel | Order at 2 / 20 | Distance at 10 / 20 | Best tenth | Worst tenth | Best fifth found |
| --- | --- | --- | --- | --- | --- |
| Balanced | 70.9 / 88.8% | 99 / 73 | 0.99 | 0.98 | 78% |
| One duel in five at 400 points | 71.3 / 88.7% | 95 / 70 | 1.01 | 1.01 | 80% |
| One in five starts from a favourite | 70.7 / 88.8% | 99 / 72 | 1.01 | 0.97 | 78% |
| **Favourites × 1.5** | 70.9 / 88.3% | 100 / 76 | 1.29 | 0.88 | 78% |
| Favourites × 2 | 70.1 / 88.3% | 100 / 75 | 1.51 | 0.79 | 81% |
| The duel that teaches most | 70.2 / 89.1% | 96 / 71 | 0.96 | 0.96 | 80% |
| Closest pair of the playlist | 71.1 / 89.0% | 103 / 80 | 0.60 | 0.65 | 79% |

Marked tastes:

| Choice of the duel | Order at 2 / 20 | Distance at 10 / 20 | Best tenth | Worst tenth | Best fifth found |
| --- | --- | --- | --- | --- | --- |
| Balanced | 79.3 / 95.6% | 173 / 103 | 0.99 | 0.99 | 90% |
| One duel in five at 400 points | 77.8 / 95.6% | 157 / 95 | 0.99 | 0.99 | 91% |
| One in five starts from a favourite | 79.1 / 95.6% | 179 / 105 | 1.03 | 0.98 | 91% |
| **Favourites × 1.5** | 79.6 / 95.5% | 173 / 102 | 1.31 | 0.89 | 91% |
| Favourites × 2 | 79.0 / 95.4% | 177 / 111 | 1.57 | 0.81 | 90% |
| The duel that teaches most | 79.1 / 95.8% | 156 / 96 | 0.77 | 0.76 | 91% |
| Closest pair of the playlist | 80.0 / 95.4% | 182 / 136 | 0.46 | 0.45 | 90% |

"The duel that teaches most" is slightly more precise and neglects the extremes; it also examines every pair, 19,900
for 200 tracks, for a few tenths of a point, and finds 68% of the lead of a standout at 20 duels per track. The
closest pair of the playlist starves them outright, and finds only 30% of that lead where balanced duels find 78%.

### Favourites in sight

Meeting one's favourites often is pleasant, and it costs little. At × 1.5 the best tenth plays 1.3 times its share, for
half a point of order at 20 duels per track and at most 3 points of distance. In the complete system, the price is 0.6
point of order for close tastes and at most 5 points of distance. At × 2 the price grows (0.7 point of order on
*uneven* playlists) and the ranking gains nothing. It also finds a standout a little better: 87% of its lead at 20
duels per track instead of 78%.

**Would a stronger accent make the first tracks more precise?** `simulations/favourites.py` plays the code in use, 1000 playlists
for each kind, the same listeners for each rule. On an album of 12 tracks, nothing changes, whatever the accent: everyone has to
play about as much within a dose, and the top 5 gets the same duels. On 50 tracks, after 10 duels per track, close tastes / marked ones, against today
(± two standard errors):

| | Today | No accent | Fifth × 2 | Fifth × 3 | Tenth × 3 |
| --- | --- | --- | --- | --- | --- |
| Tracks of the true top 3 found | 62.9 / 81.6% | −5.7 / −2.9 ± 1.9 | +0.7 / +1.8 ± 1.8 | +3.1 / +2.5 ± 1.8 | +2.4 / +3.4 ± 1.9 |
| Tracks of the true top 5 found | 67.6 / 84.9% | −4.1 / −1.8 ± 1.4 | +1.4 / +1.6 ± 1.2 | +2.6 / +1.8 ± 1.3 | +1.6 / +1.0 ± 1.3 |
| All pairs in order | 83.9 / 92.9% | +0.2 / +0.3 ± 0.2 | −0.4 / −0.2 ± 0.2 | −0.8 / −0.5 ± 0.2 | −0.4 / −0.3 ± 0.2 |
| Answers to gold | 142 / 142 | −1 / −1 | +1 / +1 | +3 / +2 | +1 / +1 |
| Answers to platinum | 292 / 290 | −25 / −23 | +31 / +29 | +99 / +88 | +31 / +27 |

After 5 duels per track, no stronger accent is better than today beyond the margin. Today's accent is therefore worth keeping, and a stronger one buys
two or three points on the top 3 of a long playlist, late, for a longer way to platinum: a tenth more answers, or a third more
with the best fifth at × 3. If the top had to weigh more, the best tenth at × 3 is the one to take: the gain of the fifth at × 3 on the top 3
for the price of × 2. Not retained: the rule stays as it is until Lino decides.

### Far duels, for the scale

A duel between distant tracks says almost nothing about the order and a lot about the scale
([why](method.md#close-duels-measure-the-order-distant-ones-the-scale)). One duel in five at about 400 points brings
the distance from 173 to 157 points at 10 duels per track for marked tastes, and delays the very first order: 77.8%
instead of 79.3% at 2 duels. Half of the duels would be too many: the order falls to 82.4% at 10
duels per track, close tastes, instead of 84.9% (capped strong choices). An option for later rounds, once
the order is there; that switch is not simulated.

## Repetition, sessions and the dose

[`ranking-rules.md`](../ranking-rules.md#dose) asks that ranking never feels repetitive: in a session, two duels per
track at most and a pair only once, for about one duel per track. Balanced duels go the same way, since everyone plays
once before anyone plays twice and pairs that met are pushed back; a dose is then about one round, which is also the
pace of the full refit. Favourites at × 1.5 stay within two duels per dose. The two together have not been simulated.

## Duels chosen before the last answers

What a device has ready was chosen without the answers in between. In the application as it is, that costs nothing one can
measure: over 300 to 400 simulated rankings, the share of pairs in the right order after 10 duels a track is, with 0, 1, 2 and 3 duels
ahead (`simulations/ahead.py`):

| Tracks | Tastes | 0 | 1 | 2 | 3 |
| --- | --- | --- | --- | --- | --- |
| 8 | narrow | 85.1% | 84.9% | 85.4% | 84.7% |
| 8 | wide | 93.4% | 93.0% | 93.0% | 93.8% |
| 12 | narrow | 85.1% | 85.6% | 84.6% | 85.3% |
| 12 | wide | 93.6% | 93.4% | 93.7% | 93.2% |

The choice rests on who played least and on ratings that one answer hardly moves. One trap: keeping the songs of the duels
ahead apart in a short list. With 8 tracks and 3 duels ahead, the same four pairs then come back for ever, and the order
stops at 76%. They are kept apart only while half of the tracks are left.

## Limits of the rules in force

Kept here for [`ranking-rules.md`](../ranking-rules.md) and for `backend/tests/test_convergence.py`, which watches them.
All but the last come from the matchmaking once the placement is over. The simulations play its priorities alone,
without the dose nor the random duels:

- The closest pair of the whole playlist is chosen, whatever the number of duels played. After 30 duels per track on
  average, some tracks have 5 and others more than 80. The best tenth plays half its share (0.52), the middle 1.34.
- The rule against quick repetition only breaks exact ties, which real ratings almost never produce. Removing it
  changes nothing.
- With a listener who always gives the same answer, random pairs do better in the long run (83.9% against 79.3% of the
  pairs at 20 duels per track). This is the expected failure in the test; it has to be unmarked when the matchmaking
  changes.
- The constant step squeezes: after 10 duels per track the ratings cover 34% of the real spread for close tastes and
  15% for marked ones, and their distance at 20 is still 124 and 425 points.

Order at 10 / 20 duels per track, close tastes, 50 tracks, all read by the Elo in force (`simulations.convergence`, 80
playlists, ± 0.5):

| Duels | Hesitating listener | Steady listener |
| --- | --- | --- |
| Rules in force | 80.7 / 84.0% | 79.0 / 79.3% |
| Random pairs | 80.5 / 85.4% | 79.5 / 83.9% |
| Placement, then balanced | 81.3 / 86.6% | 80.9 / 86.4% |
