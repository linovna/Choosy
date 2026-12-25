# From answers to ratings

Which reading gives the right order, the right gaps and an honest doubt, as early as possible? The words and the
protocol are in [`method.md`](method.md). Unless stated: 50 tracks, balanced duels, 100 playlists.

**Short answer.** Bradley-Terry refitted on the history, with the spread of the playlist fitted at the same time and a
heavy-tailed prior. For the order alone, an Elo whose step shrinks does nearly as well. The refit earns its cost on the
scale, on strong choices, on the doubt, on groups and on undoing.

## The candidates

| Reading | Idea | Remembers |
| --- | --- | --- |
| Constant-step Elo | Each duel moves two ratings by `K (result - expected)` | Two ratings |
| Shrinking-step Elo | The same, with a step that falls as the track plays: `K ≈ 870 / (m + 1.7)` | Plus a number of duels |
| Glicko | The same, with a doubt stored per track | Plus a doubt |
| Win share | The table of a tournament | Wins and duels |
| Rank Centrality | A random walk from the loser to the winner | All duels |
| Bradley-Terry | The ratings that make all the answers the most likely, held near the start by a prior | All duels |
| Full Bayesian | The whole joint law of the ratings, doubts and links included | All duels, and a matrix |

Three of them are the same thing at different depths. Elo is one gradient step on the Bradley-Terry likelihood of the
last duel; Bradley-Terry takes every step until nothing moves, so that a track also benefits from what is learned
later about its old opponents; the Bayesian reading also keeps how unsure each conclusion is.

## Same duels, different readings

The fairest comparison: one series of duels, chosen once, read in seven ways. Order after 2 and 10 duels per track, 200
playlists (`simulations.regimes`, names starting with `same duels`):

| Reading | Close, 2 | Close, 10 | Marked, 2 | Marked, 10 |
| --- | --- | --- | --- | --- |
| Win share | 67.3% | 78.7% | 72.8% | 81.5% |
| Constant-step Elo | 67.3% | 81.4% | 73.0% | 87.6% |
| Rank Centrality | 66.8% | 81.8% | 73.9% | 91.4% |
| Shrinking-step Elo | 67.8% | 82.1% | 73.8% | 90.3% |
| Full Bayesian | 68.0% | 82.3% | 75.3% | 91.4% |
| Bradley-Terry, spread fitted | 68.0% | 82.4% | 75.3% | 91.0% |
| Bradley-Terry, fixed prior | 68.0% | 82.2% | 75.6% | 91.7% |

- Before 25 answers nothing separates them: 57% of the pairs after 10 answers and 62% after 25, close tastes, whatever
  the reading. Each track has played at most once, so there is nothing to read again.
- Reading the history again pays from 50 answers, and more for marked tastes.
- A win share ignores the strength of the opponents, and balanced duels are precisely those where winning half the
  time is normal for everybody.
- The full Bayesian reading never beats Bradley-Terry by more than the margin. It leaves the race on its cost.

## Order and distance together

Order at 2 / 10 / 20 duels per track, distance in points at the same moments, and scale at 10. "Capped": one strong
choice for five answers, with 10 at the start; "free": no limit ([`answers.md`](answers.md)).

Close tastes (no information: 195 points):

| Reading | Order | Distance | Scale |
| --- | --- | --- | --- |
| Win share, Swiss rounds | 66.6 / 80.4 / 84.6% | 192 / 121 / 122 | 0.50 |
| Constant-step Elo | 67.0 / 81.1 / 86.7% | 175 / 137 / 114 | 0.34 |
| Shrinking-step Elo | 67.5 / 81.7 / 87.0% | 169 / 115 / 88 | 0.86 |
| Bradley-Terry, fixed prior of 300 | 68.1 / 82.1 / 87.3% | 170 / 133 / 103 | 1.05 |
| Bradley-Terry, imaginary duels against an average track | 68.1 / 81.8 / 87.2% | 166 / 128 / 99 | 0.99 |
| Bradley-Terry, spread fitted | 68.2 / 82.3 / 87.3% | 163 / 107 / 82 | 0.68 |
| Bradley-Terry, spread fitted, heavy tail | 68.2 / 82.3 / 87.3% | 164 / 112 / 84 | 0.79 |
| Shrinking-step Elo, capped | 70.6 / 83.4 / 88.0% | 167 / 125 / 106 | 1.09 |
| Bradley-Terry, spread fitted, capped | 70.8 / 84.9 / 88.7% | 156 / 96 / 75 | 0.84 |
| Bradley-Terry, fixed prior, free | 70.6 / 84.5 / 88.8% | 176 / 122 / 92 | 1.12 |
| Bradley-Terry, spread fitted, free | 70.9 / 84.3 / 88.8% | 156 / 99 / 73 | 0.86 |
| Bradley-Terry, heavy tail, free | 70.7 / 84.6 / 89.1% | 159 / 103 / 72 | 0.93 |
| The same, local update, one refit per round | 70.8 / 84.8 / 89.0% | 159 / 102 / 73 | 0.91 |
| **The same, favourites × 1.5: recommended** | 70.5 / 84.2 / 88.5% | 158 / 104 / 74 | 0.92 |

Marked tastes (no information: 520 points):

| Reading | Order | Distance | Scale |
| --- | --- | --- | --- |
| Win share, Swiss rounds | 72.0 / 86.6 / 88.7% | 410 / 403 / 406 | 0.23 |
| Constant-step Elo | 73.0 / 90.0 / 92.5% | 485 / 439 / 415 | 0.15 |
| Shrinking-step Elo | 73.9 / 90.5 / 94.1% | 430 / 331 / 303 | 0.37 |
| Bradley-Terry, fixed prior of 300 | 75.6 / 91.6 / 94.4% | 420 / 280 / 226 | 0.48 |
| Bradley-Terry, imaginary duels against an average track | 75.1 / 91.3 / 94.4% | 434 / 289 / 223 | 0.46 |
| Bradley-Terry, spread fitted | 75.6 / 91.0 / 94.7% | 453 / 332 / 176 | 0.37 |
| Bradley-Terry, spread fitted, heavy tail | 75.4 / 91.1 / 94.5% | 455 / 307 / 174 | 0.42 |
| Shrinking-step Elo, capped | 77.0 / 91.8 / 94.7% | 390 / 265 / 235 | 0.51 |
| Bradley-Terry, spread fitted, capped | 77.8 / 92.7 / 95.2% | 438 / 227 / 121 | 0.59 |
| Bradley-Terry, fixed prior, free | 79.6 / 93.5 / 95.6% | 381 / 231 / 182 | 0.58 |
| Bradley-Terry, spread fitted, free | 79.3 / 93.5 / 95.6% | 428 / 173 / 103 | 0.72 |
| Bradley-Terry, heavy tail, free | 79.4 / 93.5 / 95.6% | 425 / 163 / 104 | 0.75 |
| The same, local update, one refit per round | 79.7 / 93.4 / 95.8% | 433 / 173 / 110 | 0.73 |
| **The same, favourites × 1.5: recommended** | 79.2 / 93.3 / 95.5% | 424 / 171 / 106 | 0.72 |

The two lines with a local update were run on 60 playlists for the first and 100 for the second.

- On the order, the serious readings hold within two points. On the distance they separate, and not always as
  expected: for close tastes, a Bradley-Terry that assumes 300 points of spread where there are 195 stretches the
  ratings and does worse than the shrinking step.
- The shrinking step does most of the work for close tastes (88 points against 82 at 20 duels). It assumes the same
  spread for everybody, so it stays at 303 for marked tastes where a fitted spread reaches 176, and 104 with strong
  choices.
- Strong choices are what makes the scale arrive early: compare 332 and 173 points at 10 duels, marked tastes.

## The two flaws of a constant step

**It squeezes.** A rating leaves the common start little by little. With even duels, after `m` of them it has gone
`1 - e^(-m/22)` of the way for `K` = 32: 37% at 10 duels. The simulation gives 34% at 10 and 64% at 40 for close
tastes, 15% and 31% for marked ones.

**It never settles.** Each duel moves the ratings by `K` times a surprise, even when they are right. At equilibrium
the noise has a standard deviation of `√(K / 2β)`, which depends on `K` only and caps the order. Theory against
simulation, close tastes, random pairs (by script):

| K | Noise predicted | Measured | Ceiling on the order predicted | Measured | Pairs swapped per round |
| --- | --- | --- | --- | --- | --- |
| 8 | 26.4 points | 25.9 | 95.7% | 95.1% | 0.7% |
| 16 | 37.3 | 36.6 | 94.0% | 93.8% | 1.2% |
| 32 | 52.7 | 53.1 | 91.6% | 91.7% | 2.1% |
| 64 | 74.6 | 78.1 | 88.3% | 88.6% | 4.0% |

`K` = 32 is worth a refit that would only remember the last 43 duels of each track. Lowering `K` raises the ceiling
and slows the start by as much: no constant value gives both. Pairing each track with its nearest neighbour changes
the picture: the final order then hardly depends on `K` (93% for all four values, close tastes) and `K` only sets how
stretched the ratings end up, from 0.39 of the real scale at `K` = 8 to 2.46 at 64.

A step in `1/m` removes both flaws: the noise fades and the variance follows the Cramér-Rao bound (stochastic
approximation, Robbins and Monro).

## The spread must be fitted

Balanced duels say almost nothing about the scale at first
([why](method.md#close-duels-measure-the-order-distant-ones-the-scale)), so the ratings inherit the scale that the
prior assumes. Scale found by Bradley-Terry, by spread assumed:

| Spread assumed | Close: 2 duels | 10 | 40 | Marked: 2 duels | 10 | 40 |
| --- | --- | --- | --- | --- | --- | --- |
| 150 points | 0.16 | 0.47 | 0.74 | 0.09 | 0.22 | 0.42 |
| 300 points | 0.39 | 1.04 | 1.09 | 0.21 | 0.48 | 0.70 |
| 600 points | 0.70 | 1.96 | 1.38 | 0.38 | 0.93 | 0.98 |
| Fitted with the ratings | 0.26 | 0.68 | 0.91 | 0.13 | 0.37 | 0.87 |

The fit is one line, repeated at each pass. With `μᵢ` the rating relative to the start and `σᵢ` its doubt (the inverse
of the curvature of the likelihood):

```
s² = (5 × 300² + Σ (μᵢ² + σᵢ²)) / (5 + n)
```

It is maximum marginal likelihood under a Laplace approximation, held at 300 points by five imaginary tracks. Error on
the ratings in shares of the spread of the playlist, at 10 / 20 / 40 duels per track, 200 playlists:

| Reading | Close | Marked |
| --- | --- | --- |
| Shrinking-step Elo | 0.59 / 0.45 / 0.34 | 0.64 / 0.59 / 0.54 |
| Bradley-Terry, fixed prior | 0.69 / 0.54 / 0.36 | 0.54 / 0.43 / 0.32 |
| Full Bayesian, same duels | 0.62 / 0.46 / 0.32 | 0.59 / 0.51 / 0.41 |
| Bradley-Terry, spread fitted | 0.55 / 0.42 / 0.31 | 0.64 / 0.35 / 0.19 |
| The same, strong choices capped | 0.50 / 0.38 / 0.27 | 0.44 / 0.23 / 0.14 |
| Rank Centrality, same duels | 0.70 / 0.69 / 0.70 | 0.84 / 0.84 / 0.82 |

- The price: before about 15 duels per track, a marked listener's spread is underestimated, and a fixed prior does
  better. Over six situations (sure, average or hesitant, with or without strong choices), the fitted spread has
  the smallest worst-case error at 10 duels per track, and the smallest, or within the margin of it, in each at 20.
- The case that rules out a fixed prior is a hesitant listener with close tastes: ratings stretched by half, an error
  of 2.0 spreads, and 14% of the pairs declared settled in the wrong order. The fitted spread brings the error to 1.2
  and the scale to 1.0.
- **How strongly to hold it.** A weight of 25 or 50 tracks instead of 5 protects marked tastes early (301 points
  against 332 at 10 duels, win or loss) and hesitant listeners less. The table below shows why 5 was kept.

Distance at 10 / 20 duels per track, strong choices capped, 60 playlists:

| Listener | Fixed prior | Weight 25 | Weight 5 | Weight 5, heavy tail | Shrinking step |
| --- | --- | --- | --- | --- | --- |
| Sure, close tastes | 157 / 118 | 158 / 110 | 159 / 106 | 149 / 102 | 223 / 203 |
| Sure, marked | 723 / 633 | 564 / 299 | 381 / 190 | 382 / 200 | 789 / 763 |
| Hesitant, close | 196 / 155 | 159 / 125 | 119 / 92 | 140 / 97 | 219 / 213 |
| Hesitant, marked | 114 / 83 | 113 / 83 | 124 / 85 | 120 / 86 | 127 / 93 |

Two dead ends: choosing the spread by cross-validation, which is biased because the duels were chosen from the answers;
and a heavy tail as a way of *finding the scale*, which has no effect.

## A heavy tail, for the track far ahead

A normal prior holds each rating back in proportion to its lead, so it shaves the one that really stands out. A
Student law with 4 degrees of freedom lets go. Share of its real lead on the runner-up given to a track far ahead,
*uneven* playlists, free strong choices, at 5 / 10 / 20 duels per track:

| Prior | 12 tracks | 50 tracks | 100 tracks |
| --- | --- | --- | --- |
| Normal, spread fitted | 0.61 / 0.76 / 0.85 | 0.37 / 0.62 / 0.78 | 0.28 / 0.63 / 0.83 |
| Heavy tail, spread fitted | 0.79 / 0.89 / 0.92 | 0.63 / 0.87 / 0.93 | 0.63 / 0.86 / 0.93 |

The complete system gives 0.80 / 0.89 / 0.93 on 50 tracks. With a win or a loss only, it takes 40 duels per track to
find 60% of the lead with a normal prior, 87% with capped strong choices: a large gap is learned from "much better".

What it costs, free strong choices:

- ordinary listeners with close tastes: 4 points of distance at 10 duels per track, nothing at 20;
- hesitant listeners with close tastes: 134 points against 119 at 10 duels, 91 against 87 at 20;
- sure listeners with marked tastes: 323 against 306 at 10, 180 against 161 at 20;
- the first of 100 ordinary tracks is slightly overrated: a lead of 546 points found for 508.

It is retained because a favourite that does not stand out is a visible mistake, and a few points of distance are not.

## The doubt, and what may be claimed

Bradley-Terry gives each rating a doubt `σ`. A pair is **settled** when its gap exceeds `2 √(σᵢ² + σⱼ²)`.

| Duels per track | 10 | 20 | 40 |
| --- | --- | --- | --- |
| Pairs settled, close / marked, free strong choices | 34% / 60% | 49% / 76% | 61% / 84% |
| Of which in the right order | 98.8% / 99.9% | 99.3% / 99.9% | 99.7% / over 99.9% |

(Spread fitted; 100 playlists, 60 at 40 duels. With capped strong choices and 60 playlists: 32% and 52% at 10. With a
win or a loss only: 20% and 29% at 10, 40% and 65% at 20, 55% and 80% at 40, again at least 99% right. The complete
system: 36% and 60% at 10, 98.4% and 99.9% right.)

"This one is above that one" is therefore nearly always true. "By so many points" is not, for marked tastes. The doubt
should cover about 95% of the real gaps; it covers, at 2 / 10 / 20 duels per track:

| Tastes and listener | Fixed prior | Spread fitted | Complete system |
| --- | --- | --- | --- |
| Close | 96 / 88 / 87% | 94 / 93 / 93% | 94 / 92 / 93% |
| Marked | 66 / 59 / 56% | 51 / 75 / 84% | 51 / 74 / 82% |
| Close, sure listener | 82 / 83 / 82% | 68 / 82 / 87% | – |
| Marked, sure | 32 / 22 / 19% | 25 / 56 / 71% | – |
| Close, hesitant | 96 / 67 / 64% | 99 / 86 / 86% | – |
| Marked, hesitant | 94 / 93 / 93% | 86 / 91 / 92% | – |
| Close, win or loss | 99 / 91 / 88% | 94 / 94 / 94% | – |
| Marked, win or loss | 68 / 59 / 54% | 51 / 48 / 68% | – |

(Free strong choices unless the line says otherwise.) The fitted spread is honest for close tastes, and too confident
about the size of the gaps while it underestimates marked ones. It improves with duels, where the fixed prior gets
worse. The doubt is also too optimistic for a very hesitant listener with close tastes: 91% of the settled pairs in
the right order instead of 99%.

Nothing can show that two tracks are equal. Eight tracks whose ratings are spread by 10 points are still spread over
88 to 133 points after 10 duels per track and 55 to 73 after 40, as the Cramér-Rao bound predicts. Only the doubt puts
them back together: tied for now.

But pairs that are not settled are not all ties. At first, "tied" was said of every one of them, and a group took from the top all
the tracks not settled with its first one. A real ranking then joined two tracks at 406 and 68, and left out the one at 483. Two causes, two
changes:

- The groups were cut wherever the limit fell. Now the closest tracks are put together first, as long as all those of a group are tied.
- Just under the limit, the order is already right about 98 times out of 100. One doubt instead of two still tied nine tracks out of ten:
  a sign that is everywhere says nothing. Lino wants ties to be the exception, so the limit is a twentieth of the doubt, where the order is a toss-up.

On the 7,500 rankings of the development database, nearly all simulated albums with 3 to 15 duels per track, closest first:

| Limit, in doubts on the gap | 1 | 0.5 | 0.25 | 0.1 | 0.05 | 0.02 |
| --- | --- | --- | --- | --- | --- | --- |
| Tracks in a group | 93% | 83% | 65% | 39% | 23% | 10% |
| Rankings without any tie | 0% | 0% | 0% | 5% | 20% | 50% |
| Groups in a ranking | 3.7 | 4.2 | 3.9 | 2.6 | 1.6 | 0.7 |

In simulations of the application, close and marked tastes together, tracks tied at 0.05 after 1 / 2 / 5 / 10 duels per track: 88 / 31 / 18 / 13% of an album
of 12, 90 / 63 / 37 / 28% of 30 tracks, 94 / 92 / 78 / 64% of 100. A long list packs its ratings within a few points of each other: there, ties
stay common until late.

## Stability

After 40 duels per track. "Swapped": pairs that change order during the last round, 60 to 200 playlists by line.

| Reading | Order, close / marked | Distance | Swapped per round |
| --- | --- | --- | --- |
| Constant-step Elo | 89.8% / 95.0% | 82 / 367 | 3.3% / 2.5% |
| Win share, Swiss rounds | 89.0% / — | 98 / — | — |
| Shrinking-step Elo | 91.0% / 96.0% | 66 / 287 | 1.2% / 1.0% |
| Bradley-Terry, fixed prior | 91.0% / 96.3% | 71 / about 165 | 1.3% / 0.8% |
| Bradley-Terry, spread fitted | 91.0% / 96.5% | 59 / 95 | 1.2% / 0.6% |
| Shrinking step, capped strong choices | 91.9% / 96.5% | 85 / 216 | 1.2% / 1.0% |
| Spread fitted, capped | 92.0% / 96.7% | 53 / 72 | 1.1% / 0.5% |
| Heavy tail, capped | 92.0% / 96.7% | 53 / 75 | 1.3% / 0.5% |
| Spread fitted, free | 92.3% / 96.9% | 51 / 65 | 1.2% / 0.5% |
| The same, local update | 92.1% / 97.0% | 52 / 66 | 1.2% / 0.5% |

A step that shrinks and a refit keep improving; a constant step keeps shuffling the ranking for ever. Between a
perfect ranking and these lies the hesitation of the listener, not the algorithm: with a listener who is never wrong,
Bradley-Terry puts 97.8% of the pairs in order after 10 rounds.

## Does it hold elsewhere?

Order, and error in shares of the spread, after 10 duels per track, win or loss, 100 to 200 playlists:

| Case | Close: shrinking step | Fixed prior | Spread fitted | Marked: shrinking step | Fixed prior | Spread fitted |
| --- | --- | --- | --- | --- | --- | --- |
| Reference, 50 tracks | 82.0%, 0.59 | 82.2%, 0.69 | 82.2%, 0.55 | 90.6%, 0.64 | 91.7%, 0.54 | 91.2%, 0.64 |
| Sure listener | 89.0%, 0.55 | 89.6%, 0.45 | 89.1%, 0.59 | 93.8%, 0.81 | 94.7%, 0.75 | 94.5%, 0.77 |
| Hesitant listener | 71.9%, 1.63 | 71.8%, 2.04 | 72.3%, 1.23 | 85.4%, 0.48 | 85.7%, 0.47 | 85.4%, 0.52 |
| One answer in ten at random | 79.8%, 0.66 | 79.8%, 0.77 | 80.5%, 0.60 | 88.9%, 0.65 | 89.8%, 0.57 | 89.5%, 0.69 |
| Steady listener | 81.9%, 0.60 | 82.2%, 0.70 | 82.3%, 0.56 | 90.7%, 0.64 | 91.5%, 0.54 | 91.2%, 0.65 |
| 20 tracks | 81.6%, 0.63 | 82.8%, 0.68 | 83.2%, 0.56 | 91.6%, 0.62 | 92.5%, 0.52 | 92.1%, 0.57 |
| 100 tracks | 81.3%, 0.60 | 81.9%, 0.70 | 81.8%, 0.57 | 90.2%, 0.65 | 91.1%, 0.55 | 90.6%, 0.70 |
| 200 tracks | 81.4%, 0.59 | 81.7%, 0.70 | 81.8%, 0.62 | 90.0%, 0.65 | 90.9%, 0.55 | 90.4%, 0.75 |
| A fifth of favourites | 81.7%, 0.60 | 81.7%, 0.71 | 81.9%, 0.56 | — | — | — |

- **Size hardly matters at equal duels per track**: less than 2 points from 20 to 200 tracks. The cost of a ranking is
  thus proportional to its length: 10 duels per track are 100 answers for 20 tracks and 1,000 for 200.
- A hesitant listener puts every method level on the order: what they do not say, no reading invents.
- One random answer in ten costs about two points to everyone. A steady listener changes nothing: reading the same
  answer twice does not distort the refit.

Ordinary playlists with close tastes, strong choices capped, spread fitted: 98 / 67 points at 10 / 20 duels per track
for 12 tracks, 97 / 70 for 24 and 99 / 72 for 100; with the heavy tail 96 / 69, 99 / 73 and 108 / 76.

With free strong choices, the spread fitted on *uneven* playlists of 12 tracks reads 108 / 74 points at 10 / 20 duels
per track and 98 / 75 on 100 tracks (heavy tail: 106 / 74 and 102 / 74). For *favourites* on 50 tracks: 97 / 73, and
103 / 73 with the heavy tail. The complete system reads 109 / 76 on *uneven* playlists of 50 tracks, for 82.4% and
87.1% of the pairs in order.

## What only a fit on the history gives

| Need | Shrinking-step Elo | Refit |
| --- | --- | --- |
| Right gaps | One spread for all | The spread of each playlist |
| A doubt per rating | From the number of duels only | From the calculation |
| Strong choices | A fixed meaning, the same for all | The threshold of each person |
| Undo, remove a track, change a setting | Replay everything in order | Run it again: the order of the duels does not matter |
| Several people | The most active wins | One voice each |

## The local update

Refitting everything after each answer is not needed. Refitting only the two tracks of the duel, from their own duels,
and all of them once per round gives the same ratings within a few points: 102 points against 103 at 10 duels per track
for close tastes, 173 against 163 for marked ones; 73 against 72 and 110 against 104 at 20.

Waiting longer does cost: with one full refit every four rounds, the distance for marked tastes at 10 duels goes from
232 to 284 points (capped strong choices), because the spread is only fitted at that moment. Times are in
[`building.md`](building.md).
