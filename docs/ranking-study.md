# Ranking study

What simulations say about the ranking: how fast the current rules converge, and what other ways of reading the
answers and choosing the duels would bring. The rules in force are in [`ranking-rules.md`](ranking-rules.md); the
proposals here are not implemented, and what is retained from them is in [`todo.md`](todo.md). The simulations are
in `backend/simulations/`, with their commands in [`backend/README.md`](../backend/README.md).

## Measured convergence

`backend/simulations/convergence.py` gives every track a hidden rating, lets a simulated listener answer, and
compares the ranking found with the hidden one. Share of the pairs in the right order (50% = random order), for 50
tracks, hidden ratings around 1000 ± 200, mean of 80 playlists, margin about ± 0.5 points:

| Matchmaking | Noisy, 10 duels per track | Noisy, 20 | Steady, 10 | Steady, 20 |
| --- | --- | --- | --- | --- |
| current | 80.7% | 84.0% | 79.0% | 79.3% |
| random pairs | 80.5% | 85.4% | 79.5% | 83.9% |
| current placement, then balanced | 81.3% | 86.6% | 80.9% | 86.4% |

A noisy listener may change their mind when a pair comes back; a steady one always repeats the same answer.
"Balanced": the track with the fewest duels meets the closest rating, each past meeting counting as 100 points.

Known limits of the current matchmaking, once the placement is over:

* The closest pair of the whole playlist is chosen whatever the number of duels played: after 30 duels per track on
  average, some tracks still have 5 and others more than 80.
* Rule 4 only breaks exact ties, which real ratings almost never produce: removing it (`without_repeat_rule`) gives
  the same results.

Scope of these figures: up to about 10 duels per track the strategies are close, and with 20 tracks and a noisy
listener the current one does as well as the others. The gain of the balanced variant needs every past meeting: with
the last 50 duels only (`balanced_short_memory`), a steady listener drops from 86.4% to 82.9%. Every track starts new;
adding tracks to a ranked playlist is not simulated, nor are draws.

`tests/test_convergence.py` keeps the convergence from getting worse and marks their effect, worse than random pairs in the long run, as an expected failure.

## The first duels

The goal is a representative ranking after very few answers, not the best one in the long run.
`backend/simulations/early.py` compares whole algorithms: how the duels are chosen and how they are read. Answers
needed to put 75% and 80% of the pairs in the right order, for 50 tracks, mean of 200 playlists, noisy listener:

| Algorithm | 75%, close tastes | 80%, close | 75%, marked tastes | 80%, marked |
| --- | --- | --- | --- | --- |
| current | 128 | 228 | 62 | 98 |
| current duels, read by Bradley-Terry | 117 | 215 | 49 | 74 |
| balanced duels, read by Bradley-Terry | 112 | 195 | 48 | 72 |
| full Bayesian | 113 | 190 | 49 | 72 |
| binary insertion, then balanced duels | 157 | 219 | 107 | 140 |
| three tiers (one tap per track), then balanced duels | 95 | 178 | 41 | 54 |
| theoretical limit of duels | 74 | 141 | 20 | 24 |

Close tastes: hidden ratings within about ± 200; marked: ± 530. A tap counts as one answer and is assumed as noisy as
a duel, with about a third of the tracks in each tier. The limit comes from the van Trees inequality (a duel carries
at most `(ln 10 / 400)² / 4` of Fisher information) and a normal approximation. It is loose for marked tastes: it
assumes even duels, which nobody can pick while every track still has the same rating.

The error in Elo points is misleading at the start: a track left at the mean looks close to its hidden rating.

## Strong choices (proposal)

Two more answers are planned, a strong win and a strong loss, limited in number so that they stay an exception.
`backend/simulations/strong.py` studies how to read them, which duels to ask and how to ration them. Nothing in this
section is implemented: the application still follows the [ranking rules](ranking-rules.md).

**Reading an answer.** The listener feels a gap `u = d + noise` between the two tracks: `d` is the gap between the
ratings, in units of `400 / ln 10` points, and the noise is logistic, so that `P(u > 0)` is the Elo expected score.
An answer says in which interval `u` fell, `τ` being the gap from which this listener calls a win strong:

| Answer | Interval of `u` |
| --- | --- |
| strong win | above `τ` |
| win, while a strong choice was available | between 0 and `τ` |
| win, quota spent | above 0 |
| draw | around 0 |

Losses mirror wins. `P(answer) = σ(d - low) - σ(d - high)`, and a rating moves along the slope of its logarithm,
`1 - σ(d - low) - σ(d - high)`. For a win without strong choices this is `1 - expected score`: Elo. A strong win
reads as a win against the same opponent rated `τ` higher; a plain win given while a strong choice was available
also counts as a loss against that stronger twin.

**What an answer can teach.** Fisher information on the gap, an even duel without strong choices being 1, `τ` = 400:

| Gap between the two tracks | 0 | 200 | 400 | 600 |
| --- | --- | --- | --- | --- |
| win or loss | 1.00 | 0.73 | 0.33 | 0.12 |
| with strong choices | 1.15 | 1.12 | 1.07 | 0.74 |

On an even duel, four answers give at most 1.25 (`τ` = 191 points, half of the answers strong) and the exact gap
felt would give 1.33: two answers are not what limits close duels. Strong choices pay on lopsided duels, hence at
the start, when every rating is equal and pairs are random: the mean information of an answer is then multiplied by
1.6 for close tastes and 2.1 for marked ones. After one duel per track, the van Trees ceiling moves from 64% to 67%
of the pairs in the right order (close tastes) and from 73% to 79% (marked); the simulation gives 61.5% → 64.7% and
65.7% → 70.2%.

**Results.** Answers needed for 75% of the pairs in the right order with close tastes / 80% with marked tastes.
50 tracks, mean of 400 playlists (about ± 4 answers), noisy listener whose own `τ` is 400 points. A cap of 10% is one
strong choice available at the start, then one more every 10 duels:

| Reading + matchmaking | no strong choice | cap 10% | cap 20% | no cap |
| --- | --- | --- | --- | --- |
| current Elo, a strong answer moving the ratings twice as much + current | 130 / 98 | 123 / 92 | 108 / 87 | 99 / 68 |
| current Elo pushed by the slope above + current | 130 / 98 | 123 / 89 | 109 / 82 | 99 / 66 |
| the same + balanced | 132 / 101 | 110 / 86 | 100 / 80 | 96 / 66 |
| Elo with an uncertainty derived from the duels played + balanced | 118 / 84 | 102 / 80 | 97 / 75 | 86 / 61 |
| duels chosen as today by the current Elo, ranking read by Bradley-Terry on the intervals, `τ` fitted | 119 / 74 | 107 / 70 | 97 / 67 | 88 / 53 |
| **Bradley-Terry on the intervals, `τ` fitted + balanced** | 116 / 74 | 103 / 71 | 93 / 66 | 87 / 53 |
| full Bayesian, duels chosen to shrink the doubt on every gap | 112 / 74 | 100 / 70 | 93 / 67 | 84 / 52 |
| three tiers first (one tap per track), then the line in bold | 97 / 53 | 91 / 53 | 89 / 53 | 87 / 53 |

* The reading and the strong choices add up: at a cap of 20%, 130 → 116 → 93 and 98 → 74 → 66.
* On the first duels the reading does most of the work: with the duels chosen exactly as today and only the ranking
  shown read by Bradley-Terry, 97 / 67 at a cap of 20%, against 93 / 66 with balanced duels. Balanced duels alone do
  not help Elo at the start.
* Balanced duels pay later. After 20 duels per track, at a cap of 20%: 84.1% of the pairs in the right order today,
  86.3% with the ranking read by Bradley-Terry on today's duels, 88.6% with the line in bold (marked tastes: 90.0%,
  93.5%, 95.3%). Bradley-Terry ratings fed into the current matchmaking end at 88.1% but slow down when the
  placement ends (139 / 78 without strong choices).
* Sensible ways of choosing the duel are equivalent: the opponent that should teach the most given the strong
  choices left (94 / 67 at a cap of 20%), or the full Bayesian of the table. With strong choices, any opponent
  within 400 points teaches as much as an even one. Random pairs do not: 109 / 86.
* A strong answer counted as two duels by Bradley-Terry is worse than the intervals: 104 / 71 at a cap of 20%.
  Storing an uncertainty per track brings nothing over deriving it from the duels played: 96 / 76.
* The duels needed per track change little from 20 to 200 tracks: 3.5 to 3.8 at a cap of 20% for close tastes,
  against 4.9 to 5.6 today. A steady listener, draws, or a fifth of the tracks standing far above the rest give the
  same order between the algorithms.
* A first sort into three tiers stays the fastest start under a cap, above all for marked tastes: 97 / 53 without
  any strong choice. Strong choices then add little (89 / 53 at a cap of 20%). A tap is assumed as noisy as a duel.

**Listeners who use strong choices differently.** Same measure, cap of 20%, 200 playlists:

| Listener | Elo, strong ×2 | Elo + uncertainty | Bradley-Terry, `τ` = 400 | Bradley-Terry, `τ` fitted |
| --- | --- | --- | --- | --- |
| never uses them | 128 / 98 | 113 / 83 | 116 / 74 | 112 / 73 |
| `τ` = 400, as the readers assume | 109 / 87 | 95 / 75 | 91 / 67 | 91 / 65 |
| generous, `τ` = 150 | 130 / 106 | 113 / 86 | 106 / 76 | 101 / 73 |
| sparing, `τ` = 900 | 126 / 73 | 109 / 64 | 104 / 58 | 103 / 57 |
| keeps them for the largest gaps felt | 109 / 73 | 95 / 66 | 95 / 60 | 88 / 60 |
| strong whenever one is available | 145 / 113 | 130 / 93 | 123 / 84 | 110 / 75 |

Only the fitted `τ` stays, within the margin, at least as good as no strong choice at all: it falls towards 0 for
the last listener, whose strong answers then read as plain ones. It is fitted per playlist, around 400 points, with
the ratings.

The reader must know whether a strong choice was available when a plain answer was given. Without it, a plain win
given once the quota is spent reads as "not a large gap": 99 / 77 at a cap of 20% over 400 playlists, worse than no
strong choice for marked tastes.

**Rationing.** Bradley-Terry with `τ` fitted, balanced duels, 200 playlists of 50 tracks:

| Strong choices | Answers needed | Used in the first 100 answers |
| --- | --- | --- |
| none | 112 / 72 | 0 |
| 5 at the start, no more | 104 / 70 | 5 |
| one every 10 duels | 100 / 71 | 10 |
| 10 at the start, no more | 98 / 68 | 10 |
| one every 5 duels | 91 / 65 | 20 |
| 10 at the start, then one every 10 duels | 91 / 63 | 19 |
| 15 at the start, then one every 20 duels | 92 / 61 | 19 |
| 20 at the start, no more | 89 / 59 | 20 |
| no limit | 84 / 51 | 29 / 50 |

The first strong choices are worth the most, and a stock given at the start beats the same number spread over time:
this is where duels are lopsided.

**Proposal**, each step usable without the next:

1. Store the two new values of `Comparison.result`, and for each comparison whether a strong choice was available.
2. Read every duel of the playlist at once to rank it: Bradley-Terry on the intervals, ratings held around the start
   rating by a normal prior of 300 points, `τ` fitted. In pure Python, refitting 1,000 duels after an answer takes
   about 15 ms from the previous ratings, 0.1 s from scratch. The duels can still be chosen as today, by the Elo
   rating, which is then kept next to the fitted one.
3. Balanced matchmaking on the fitted ratings: the track with the fewest duels meets the closest rating, each past
   meeting counting as 100 points of gap, over the whole history. The Elo rating is no longer needed.
4. Quota (replaced below by no quota at all): a stock at the start rather than a rate. Its size trades the gain against how rare strong choices stay
   (table above); stocks were measured at 50 tracks only. The same reasoning gives a stock to tracks added later,
   which is not simulated.

The whole history of the playlist must be loaded, not the last 50 comparisons; `τ` and the quota left can be derived
from it. After step 3, `PlaylistTrack.elo_rating` holds the fitted rating and is rewritten for the whole playlist
after each answer; the ratings before and after stored in a comparison only describe its two tracks.

Limits: simulated listeners follow the model the readers assume, apart from the cases above. Real answers will tell:
the readers can be compared on how well they predict the answers they have not seen yet.

## From the algorithm to the system (proposal)

`backend/simulations/regimes.py` compares the readings and the ways of choosing duels again, from the first answers
to forty duels per track, and `backend/simulations/product.py` plays what an application asks beyond the first sort:
tastes that move, several people on one playlist, a track far ahead of the others, albums linked by a few duels,
habits of listeners, and the cost of the calculation. Nothing in this section is implemented. Where it differs from
the proposal above, it replaces it: no quota of strong choices, a heavy-tailed prior, a local update.

**A second measure.** The share of pairs in the right order says who is ahead of whom, not by how much. The distance
to the hidden ratings is the root mean square gap between the ratings found and the hidden ones, both centred, in
Elo points. With every rating equal it is the spread of the playlist; the error on the gap between two tracks is
`√2` times larger. At 10 / 20 duels per track, 50 tracks, 100 playlists (60 for the two lines before the last), close tastes
(spread of about 195 points) and marked ones (about 520):

| Reading and duels | Close: order | Close: distance | Marked: order | Marked: distance |
| --- | --- | --- | --- | --- |
| current | 80.7% / 84.0% | 138 / 124 | 89.0% / 90.2% | 439 / 425 |
| current Elo, balanced duels | 81.1% / 86.7% | 137 / 114 | 90.0% / 92.5% | 439 / 415 |
| Elo with a shrinking step, balanced duels | 81.7% / 87.0% | 115 / 88 | 90.5% / 94.1% | 331 / 303 |
| Bradley-Terry, prior fixed at 300 points | 82.1% / 87.3% | 133 / 103 | 91.6% / 94.4% | 280 / 226 |
| Bradley-Terry, spread fitted | 82.3% / 87.3% | 107 / 82 | 91.0% / 94.7% | 332 / 176 |
| the same, strong choices capped at 20% | 84.9% / 88.7% | 96 / 75 | 92.7% / 95.2% | 227 / 121 |
| the same, strong choices without a cap | 84.3% / 88.8% | 99 / 73 | 93.5% / 95.6% | 173 / 103 |
| the same with a heavy-tailed prior | 84.6% / 89.1% | 103 / 72 | 93.5% / 95.6% | 163 / 104 |
| the same, two tracks refitted per answer, all once per round | 84.8% / 89.0% | 102 / 73 | 93.4% / 95.8% | 173 / 110 |
| the heavy-tailed prior, best fifth playing 1.5 times as often | 84.3% / 88.5% | 106 / 77 | 93.6% / 95.7% | 174 / 108 |
| **both: the first sort of the proposal** | 84.2% / 88.5% | 104 / 74 | 93.3% / 95.5% | 171 / 106 |

* The current Elo orders well and squeezes the scale: after 10 duels per track its ratings cover 0.34 of the real
  spread for close tastes, 0.15 for marked ones.
* A shrinking step (`K ≈ 870 / (duels played + 1.7)`) does most of the work for close tastes. It assumes the same
  spread for everybody, so it stays at 303 points for marked tastes where a fitted spread reaches 176.
* What makes Bradley-Terry good on the distance is the fitted spread: the variance of the prior becomes the mean of
  the squared ratings found plus the doubt left on them, held near 300 points by the weight of 5 tracks. A fixed
  prior of 300 points is worse than the shrinking step for close tastes.
* Bradley-Terry is worth its cost for the scale on marked tastes, for reading strong choices, for the doubt on each
  rating, for groups and for undoing a duel; not for the order alone.

**Strong choices: no quota.** Same reading, `τ` fitted, distance at 10 duels per track, 60 playlists:

| Listener | Close: one in five | Close: no limit | Marked: one in five | Marked: no limit |
| --- | --- | --- | --- | --- |
| no strong choice at all | 108 | 108 | 340 | 340 |
| `τ` = 400 | 96 | 98 | 233 | 171 |
| generous, `τ` = 150 | 106 | 99 | 310 | 246 |
| sparing, `τ` = 900 | 104 | 104 | 196 | 196 |
| strong whenever one is available | 109 | 108 | 339 | 341 |

Without a limit the fit is as good or better for every listener, and one who always answers "strong" simply falls
back to plain duels. A limit only protects an Elo, which gives a strong answer a fixed meaning: generous listener, no
limit, the shrinking step goes from 113 to 199 points for close tastes. The value of a strong choice is therefore
measured, by the `τ` fitted for each person, not decreed.

**Which duels.** Share of the duels played by the best tenth of the tracks, the mean being 1, marked tastes, 20
duels per track: 0.52 with the current matchmaking, 0.77 with "the duel that teaches the most", 0.99 with balanced
duels. Extreme tracks stop playing with the first two, never with the third, whatever reads the answers. Letting the
best fifth play 1.5 times as often raises the best tenth to 1.3 for half a point of order at most (last line of the
table). One duel in five between tracks about 400 points apart helps the scale (173 → 157 points at 10 duels per
track, marked tastes) and delays the order at the very start (79.3% → 77.8% at 2 duels per track): kept for later.

**Tastes that move.** A first sort of 10 duels per track, then one duel per track a month for two years, every taste
moving by a normal step each month. Mean distance over the second year, binary duels, close tastes, 40 playlists:

| Reading | no drift | 20 points a month | 40 points a month |
| --- | --- | --- | --- |
| current | 119 | 139 | 189 |
| Elo, constant K = 32, balanced duels | 103 | 127 | 177 |
| shrinking step | 75 | 93 | 139 |
| the same, doubt growing back by 20 points a month (Glicko) | 88 | 100 | 133 |
| Bradley-Terry on the whole history | 70 | 94 | 156 |
| the same, an answer counting half as much every 12 months | 101 | 127 | 183 |
| Bradley-Terry by periods of a year, doubt growing by 15 points a month | 71 | 93 | 150 |
| the same, doubt growing by 30 points a month | 74 | 91 | 144 |

* The shrinking step blocks nothing here: after 34 duels per track it is still worth K ≈ 24, and floors at K = 10,
  16 or 24 give the same curves. A constant step does not follow better: its noise costs more than its reactivity
  brings.
* Fast drift shows on the scale first. A fit on a long history returns something like the mean rating over the
  period, less spread out than today's ratings. Down-weighting old answers adds a second defect: fewer useful duels
  per track, and ratings squeezed towards the centre even when nothing moves.
* The case to fear is a settled track whose taste really changes. After a first sort of 40 duels per track and a
  year away, during which a tenth of the tracks moved by 300 points, the error left on them after a year back (one
  duel per track a month) is 249 points with the shrinking step, 260 with Bradley-Terry on the whole history, 219
  with a floor at K = 24, 168 with a step whose doubt grows back with time, and by periods of a year 202 with a
  doubt growing by 15 points a month, 140 with 30.
* Chess ratings do the same: FIDE keeps K at 40, 20 or 10 and never lower (the thresholds are 2300 and 2400, not
  2000), US Chess caps the number of games counted, Glicko lets the doubt grow back while a player is idle.

"By periods": once a year the ratings found become the centre of the prior of each track for the next fit, as sure
as the doubt left on them, which then grows with the months, and the duels played before are put away. This also
bounds the cost of a fit. A doubt growing by 30 points a month rather than 15 costs 3 to 6 points when nothing moves
and follows better after an absence; with strong choices the second year reads 68 / 86 / 134 points against 61 / 88
/ 150 on the whole history. The local update of an answer starts from the same prior, so it behaves as a shrinking
step that opens again with time.

**Several people on one playlist.** The rating of person `u` for track `i` is `g_i + d_{u,i}`, `g_i` common to the
group and `d_{u,i}` normal with a standard deviation `s_p` fitted on the answers. On the common rating, `n` duels
of one person count as `n / (1 + n / n₀)`, with `n₀ = 1 / (I · s_p²)`, 4 to 7 duels: a handful of duels counts
almost fully, hundreds only refine that person's own rating. Against the cases of `todo.md`, 60 draws:

| | current Elo | one fit, every duel equal | capped weights | one voice each |
| --- | --- | --- | --- | --- |
| opposite tastes, 300 duels against 60: share of the tastes of the most active | 0.51 | 0.53 | 0.02 | 0.22 |
| newcomer, 3 duels against 200: largest move of a track, points | 33 | 39 | 156 | 83 |
| 100 people, 3 duels each: lead found for a track 400 points ahead | 313 | 392 | 390 | 393 |
| six people who agree: distance to the hidden ratings | 64 | 53 | 73 | 54 |
| six people who differ: distance to the mean of their tastes | 98 | 94 | 87 | 83 |

Capped weights (`min(1, 5 / √(n(u,a) · n(u,b)))`) balance two opposite tastes best, and pay for it twice: a newcomer
moves a track by 156 points, and useful duels are thrown away when people agree. Fixing `s_p` by hand goes from
pooling (50 points) to equal voices (600 points); it is a product choice.

**A track far ahead.** The best of `n` ordinary tracks stands on average 1.6 spreads above the mean for 12 tracks,
2.0 for 30 and 2.5 for 100: the raw rating depends on the size of the playlist. Two measures are needed, the lead on
the others, and how rare such a lead is: leave the track out, take the mean `m` and deviation `s` of the others, read
the Student tail `p` of `(rating - m) / √(s² (1 + 1/(n-1)) + doubt²)`, and report `1 - (1 - p)ⁿ`. A lead of 2.5
spreads is found in one playlist of 100 tracks out of two, in one album of 12 out of five. A normal prior shaves the
lead of such a track (766 points found out of 924 for 12 tracks, 20 duels per track); a Student prior with four
degrees of freedom gives 873, for 4 points of distance at 10 duels per track on ordinary close tastes and none at
20. It costs more at both ends (134 points against 119 at 10 duels per track for a listener twice as hesitant on
close tastes, 180 against 161 at 20 for one twice as sure on marked tastes) and slightly overshoots the lead of the
best of 100 ordinary tracks (546 points found for 508). The current Elo finds 170 to 200 points whatever the real lead. At 20 duels per track the rarity only flags
tracks about 5 spreads ahead reliably (78% for 12 tracks, 95% for 30); ordinary playlists are flagged 5% of the time.

**A general ranking.** A duel only measures the gap between its two tracks: without duels across albums, the level
of an album is not measured at all, whatever the amount of data. Playlists that mix albums are the bridges. With 20
albums of 12 tracks, levels 200 points apart, 10 duels per track inside each album:

| Duels towards other albums, per album | Error on the level of an album | Pairs across albums in the right order |
| --- | --- | --- |
| 0 | 192 | 64.9% |
| 2 | 153 | 73.7% |
| 10 | 91 | 82.6% |
| 50 | 44 | 88.0% |

The prior needs two levels (the album, then the track in the album), and the fit a step per album. People only rank
what they chose to import: such a ranking is the mean of those who answered.

**Habits of listeners.** Sensitivities, not sizes. The first excerpt heard worth 100 points more, drawn at random:
0.9 point of order lost at 10 duels per track, no distortion. The left side worth 200 points more while the least
played track is always on the left: the bottom half of the ranking is squeezed (0.63 of its real spread against
0.87). Answers twice as hesitant on the bottom half: 0.64, and 8 points of order lost there; hesitating and finding
two tracks close cannot be told apart in a duel. A draw read as "exactly equal" squeezes the scale too (290 points
of distance against 171 for marked tastes when the listener calls a draw under 100 points); read as "closer than a
margin" (Rao and Kupper) it gives 252, and the margin has to be fitted per person.

**Cost.** Today a duel is 3 HTTP calls and 13 SQL statements (7 to store the answer, 4 to get the next duel, which
loads every track of the playlist with its metadata, 2 to refetch the playlist, whose count of comparisons is
recomputed each time). In pure Python, for 200 tracks and 4,000 duels: 0.1 ms to refit the two tracks of a duel from
their own duels, about 75 ms to refit every track from the previous ratings, 0.4 s from scratch; with 50,000 duels,
6.7 s from scratch and 1.4 s from one count per pair of tracks.

**Proposal**, each step usable without the next:

0. Without touching the model: one call that stores the answer and returns the next duel, three columns per track
   instead of the whole track, a stored counter of duels, the side drawn at random, the first excerpt played stored,
   balanced duels.
1. Bradley-Terry on the intervals: spread fitted per playlist, heavy-tailed prior, `τ` fitted per person, strong
   choices always available. An answer refits its two tracks; every track is refitted once per round (one duel per
   track) from one count per pair and kind of answer. A doubt is stored with each rating. The check that a rating
   is positive goes: marked tastes spread over more than 1,000 points on each side.
2. The fit goes by periods of a year: the ratings of a period are the starting point of the next, with a doubt
   that grows with the months (about 30 points a month to start, never above the starting doubt). One voice each
   on shared playlists. The rarity of a track far ahead. "I do not know this track", stored and not
   counted; a draw read as a small gap.
3. If the volume comes: the rating of an album for everybody, and a general ranking limited to albums that duels
   link.

Every duel must be kept with its author, its date, its two global tracks and how it was asked: the ratings are a
reading of the duels and can always be computed again.

Limits: one simulated listener, who answers as the model assumes; the real speed at which tastes move is unknown and
sets the growth of the doubt; drift is played on close tastes only; the SQL statements are counted, their duration
on a real database is not measured; the pieces are simulated apart (the first sort with the whole proposal, the
periods with a plain fitted spread, balanced duels and a full fit per answer); the proposed system is not built.
