# Method: what is measured, and what theory promises

The tools shared by all the other documents: the model of a listener, the vocabulary, the limits that no algorithm
can pass, the simulations and how to run them again. Start from the [index](README.md) for the conclusions.

## The model

Each track has a hidden rating. Facing two tracks whose ratings differ by `d` points, the listener feels a gap
`u = d + noise`, where the noise follows a logistic law, and prefers the first track when `u > 0`:

```
P(first preferred) = 1 / (1 + 10^(-d / 400))
```

This is both the Bradley-Terry model and the expected score of Elo. The scale is a convention:

| Gap, in points | 0 | 100 | 200 | 400 |
| --- | --- | --- | --- | --- |
| Share of preferences for the better track | 50% | 64% | 76% | 91% |

Below, `β = ln 10 / 400`, `σ` is the logistic curve, and `m` the duels played by one track.

## Vocabulary

| Word | Meaning |
| --- | --- |
| Round, generation | One duel per track on average: half as many answers as tracks, 25 for 50 tracks |
| Duels per track | Ten duels per track are 250 answers for 50 tracks, because a duel serves two tracks |
| Close tastes | Hidden ratings spread by about 195 points: the tracks are nearly equal (`narrow` in the code) |
| Marked tastes | Spread by about 520 points: clear favourites (`wide`) |
| Order | Share of the pairs of tracks in the right order. 50% is chance |
| Distance | Root mean square gap between the ratings found and the hidden ones, both centred, in points |
| Scale | How much of the real spread the ratings found cover: 1 is right, less is squeezed, more is stretched |
| Strong choice | The answer "much better"; its threshold `τ` is the gap felt from which the listener gives it |

Two ways of reading the distance `E`. With the same rating everywhere, it equals the spread of the playlist: the "no
information" level. And the error on the *gap* between two tracks is `E √(2n/(n-1))`, about `√2 E`: with `E` = 100, a
gap announced at 200 points is really somewhere between 60 and 340. Some older tables give the error as a share of
the spread of the playlist rather than in points; they say so.

At the very start the distance is misleading, because a track left in the middle looks close to its hidden rating. The
first answers are therefore judged on the order.

## What theory promises

### A duel teaches little, and less when it is unbalanced

The Fisher information of a win or a loss is `β² p (1 - p)`. Counting an even duel as 1:

| Gap between the two tracks | 0 | 100 | 200 | 400 | 600 | 800 |
| --- | --- | --- | --- | --- | --- | --- |
| Information of the duel | 1.00 | 0.92 | 0.73 | 0.33 | 0.12 | 0.04 |

At the start nothing is known and pairs are in effect random: an answer is worth 0.68 on average for close tastes and
0.34 for marked ones. In bits, sorting 50 tracks without a mistake takes `log₂(50!) ≈ 214` bits, hence at least 4.3
duels per track for a listener who is never wrong (a binary insertion takes 213 comparisons). An even duel gives at
most one bit; a random pair gives 0.27 for close tastes.

### Precision costs four times the duels for twice as good

After `m` even duels the error on a rating cannot go below `2 / (β √m)` (Cramér-Rao):

| Duels per track | 5 | 10 | 20 | 40 |
| --- | --- | --- | --- | --- |
| Smallest error, in points | 155 | 110 | 78 | 55 |

Two tracks 10 points apart cannot be told apart by any algorithm in a realistic number of duels. That is why the doubt
has to be shown.

### A ceiling on the order

For ratings spread by `s`, an average information `I` per duel (an even duel being 1, times `β²/4`) and `n` duels per
track, the van Trees inequality bounds the signal at `g = n I s²`. With a normal approximation, the share of pairs in
the right order is at most `½ + arcsin(√(g / (1 + g))) / π`.

| Duels per track, all assumed even | 1 | 2 | 3 | 5 | 10 | 20 |
| --- | --- | --- | --- | --- | --- | --- |
| Ceiling, close tastes | 67% | 72% | 75% | 79% | 84% | 88% |
| Ceiling, marked tastes | 82% | 86% | 88% | 91% | 93% | 95% |

Reaching 75% then takes at least 74 answers for 50 tracks, and 80% at least 141 (20 and 24 for marked tastes). That
bound is loose for marked tastes, since nobody can pick even duels before knowing anything. With the information of
random pairs, which is what the first round really plays:

| After one duel per track | Ceiling, win or loss | Simulated | Ceiling, with strong choices | Simulated |
| --- | --- | --- | --- | --- |
| Close tastes | 64% | 61.5% | 67% | 64.7% |
| Marked tastes | 73% | 65.7% | 79% | 70.2% |

These ceilings are approximations, not theorems: they assume the ratings of the opponents known.

### Close duels measure the order, distant ones the scale

Multiply every rating by a factor: what a duel says about this factor grows as `d² p (1 - p)`. It is zero for two
equal tracks, largest near 417 points (615 with strong choices), then falls.

The consequence is stronger than it looks. If both tracks of each duel had symmetric histories until then, the
predicted probability of every answer is ½ whatever the spread, and the likelihood of the whole history is `2^-N`: it
says *nothing* about the scale. Pairing by level stays close to this case during its first `log₂ n` rounds. The scale
of the early ratings then comes from the assumption made about the spread, not from the answers
([`ratings.md`](ratings.md#the-spread-must-be-fitted)).

### A free hint is worth many duels

A hint whose correlation with the tastes is `r` already orders `½ + arcsin(r) / π` of the pairs, 67% for `r` = 0.5,
before any duel: more than the first round brings. Not simulated.

## The simulations

A playlist receives hidden ratings, a simulated listener answers, and the ranking found is compared with the hidden
one. Everything is pure Python, without libraries, and every playlist comes from a seed.

**Playlists.** 50 tracks unless stated; 12 to 200 were tried. Normal hidden ratings, cut at the ends: standard
deviation 200 around 1000 (close), 530 around 1600 (marked). Two other shapes: *favourites*, a fifth of the tracks
about 350 points above the rest; *uneven*, one track far ahead and eight of fifty nearly equal.

**Listeners.** By default they hesitate as the model says and find a track much better beyond 400 points. Variants:

| Listener | Behaviour |
| --- | --- |
| Sure, hesitant | Half, or twice, the noise of the model |
| Steady | Always gives the same answer to the same pair |
| Perfect | Never wrong |
| Distracted | One answer out of ten at random |
| Generous, sparing | `τ` = 150 or 900 points instead of 400 |
| Always strong, never strong | Ignore what the strong choice means |
| Wandering | A threshold that varies from one answer to the next |

**Three regimes**, because a method can win one and lose another:

1. the first sort, 10 to 100 answers: the order;
2. faithful ratings, 10 to 40 duels per track: the distance and the scale;
3. stability, 40 duels per track and more: the pairs that still swap.

The rule was fixed before reading the results: drop any candidate beaten by more than the margin in regime 1 or 3,
choose between the survivors on the error of the ratings, and keep the simplest if they tie. Fast convergence comes
first: a method that is only better after hundreds of answers does not make up for a slow start.

**Margins.** About ± 0.5 point of order for 80 to 200 playlists, ± 2 points of distance for 100. "Answers needed" are
good to ± 4 for close tastes and ± 2 for marked ones with 400 playlists, ± 6 and ± 3 with 200. Series of different
sizes have their own reference: without strong choices the same algorithm reads 116 / 74 answers on 400 playlists and
112 / 72 on 200. Compare within a table, not across tables.

## Running them again

The modules are in `backend/simulations/`. Run from `backend/`;
`--help` lists the options and the names of the algorithms.

| Module | What it answers |
| --- | --- |
| `simulations.convergence` | Duels chosen in several ways, read by Elo |
| `simulations.early` | Whole algorithms on the first answers, sorting by insertion included |
| `simulations.strong` | Strong choices: readings, rationing, habits |
| `simulations.regimes` | Every reading and choice on the three regimes: order, distance, scale, doubt, swaps |
| `simulations.application` | The real services of the application, its dose and surprises included |
| `simulations.doubt` | What can be said for sure: margins, ranges of places, share of the order, repeated pairs |
| `simulations.everyone` | The common ranking of an album, from many rankings made alone |
| `simulations.product` | Moving tastes, groups, standouts, albums, biases, computing time |

```bash
python -m simulations.strong --runs 400 --shares 0 0.1 0.2 1
python -m simulations.regimes --runs 200
python -m simulations.product drift --runs 40
```

A few tables came from short scripts that called these modules with settings the command line does not offer; the
text says "by script" when it is so. They can be played again from the functions named there. In the command line, the
names `app` and `current` stand for the Elo the application had before, kept as a reference and not as a candidate.

## Limits

- The simulated listener answers as the model assumes, apart from the variants above. The gaps between algorithms are
  reliable; the absolute values are less so.
- Moods, contexts and fatigue are not simulated.
- The sizes of the biases are assumptions: the simulation says what a bias of a given size would do.
- Moving tastes were only played for close tastes, and their real speed is unknown.
- The pieces were simulated apart. Only the first sort was played with the whole system, then with the real code.
- Computing times are those of pure Python on a desktop computer.

## References

Models of paired comparisons

- Bradley, Terry (1952). Rank analysis of incomplete block designs: I. The method of paired comparisons. *Biometrika*
  39, 324–345.
- Rao, Kupper (1967). Ties in paired-comparison experiments: a generalization of the Bradley-Terry model. *JASA*
  62(317), 194–204.
- Davidson, Beaver (1977). On extending the Bradley-Terry model to incorporate within-pair order effects.
  *Biometrics* 33(4), 693–702.
- Tutz (1986). Bradley-Terry-Luce models with an ordered response. *Journal of Mathematical Psychology* 30, 306–316.
- Agresti (1992). Analysis of ordinal paired comparison data. *Applied Statistics* 41, 287–297.
- Cattelan (2012). Models for paired comparison data: a review with emphasis on dependent data. *Statistical Science*
  27(3), 412–433.
- Chen, Bennett, Collins-Thompson, Horvitz (2013). Pairwise ranking aggregation in a crowdsourced setting. *WSDM*,
  193–202.

Ratings that follow a player

- Elo (1978). *The Rating of Chessplayers, Past and Present*. Arco.
- Glickman (1999). Parameter estimation in large dynamic paired comparison experiments. *Applied Statistics* 48(3),
  377–394.
- Glickman (2001). Dynamic paired comparison models with stochastic variances. *Journal of Applied Statistics* 28(6),
  673–689.
- Herbrich, Minka, Graepel (2007). TrueSkill: a Bayesian skill rating system. *NIPS* 19, 569–576.
- Aldous (2017). Elo ratings and the sports model: a neglected topic in applied probability? *Statistical Science* 32,
  616–629.
- Cortez, Tossounian (2024). Convergence and stationary distribution of Elo rating systems. arXiv:2410.09180.
- FIDE (2024). *FIDE Rating Regulations effective from 1 March 2024*, articles 8.3.1 and 8.3.3.
- Glickman, Doan (2026). *The US Chess Rating system*, version of 6 April 2026.

Sorting and choosing comparisons

- Braverman, Mossel (2008). Noisy sorting without resampling. *SODA*, 268–276.
- Shah et al. (2016). Estimation from pairwise comparisons: sharp minimax bounds with topology dependence. *JMLR* 17.
- Negahban, Oh, Shah (2017). Rank Centrality: ranking from pairwise comparisons. *Operations Research* 65, 266–287.
- Maystre, Grossglauser (2017). Just sort it! A simple and effective approach to active preference learning. *ICML*,
  PMLR 70, 2344–2353.
- Mikhailiuk et al. (2020). Active sampling for pairwise comparisons via approximate message passing and information
  gain maximization. *ICPR*.
- Sziklai, Biró, Csató (2022). The efficacy of tournament designs. *Computers & Operations Research* 144.

Statistics

- Robbins, Monro (1951). A stochastic approximation method. *Annals of Mathematical Statistics* 22(3), 400–407.
- DerSimonian, Laird (1986). Meta-analysis in clinical trials. *Controlled Clinical Trials* 7(3), 177–188.
- Grubbs (1969). Procedures for detecting outlying observations in samples. *Technometrics* 11(1), 1–21.
- Gill, Levit (1995). Applications of the van Trees inequality: a Bayesian Cramér-Rao bound. *Bernoulli* 1, 59–79.
