# What the listener may answer

A duel does not have to be a win or a loss. This document covers the other answers, how to read them, the first sort
by piles, and the habits of listeners that distort answers. The words and the protocol are in
[`method.md`](method.md).

**Short answer.** Offer "much better" on each side, without any limit, and learn what it means for each person. Read a
draw as a small gap. Add "I do not know this track". Keep the piles as an option for long playlists, once a test has
shown that a tap is reliable.

## Every answer is an interval

The listener feels a gap `u`, the real gap `d` blurred by the moment. Someone who answers "much better" says that `u`
passed their own threshold `τ`. Each answer then tells in which interval `u` fell:

| Answer | Interval of `u` |
| --- | --- |
| Much better | above `τ` |
| Better | between 0 and `τ` |
| Draw | between `-m` and `m`, `m` being a margin |
| Worse, much worse | the mirror of the first two |

For an interval from `a` to `b`, the probability of the answer and the slope that moves the ratings are:

```
P = σ(d - a) - σ(d - b)          slope = β (1 - σ(d - a) - σ(d - b))
```

Without strong choices, "better" runs from 0 to infinity and the slope is `β (1 - p)`: exactly the correction of Elo.
Nothing is invented, the model is only used further (ordered responses: Tutz, Agresti). One formula serves every
reading, from an Elo step to a full Bayesian.

**In words.** Give the opponent a twin rated `τ` points higher. A much better track has beaten the twin. A better
track has beaten the opponent and lost to the twin: "better, but not by that much".

### What a strong choice is worth

Information on the gap, an even win-or-loss duel being 1:

| Gap between the two tracks | 0 | 200 | 400 | 600 | 800 |
| --- | --- | --- | --- | --- | --- |
| Win or loss | 1.00 | 0.73 | 0.33 | 0.12 | 0.04 |
| With strong choices, `τ` = 191 | 1.25 | 1.13 | 0.72 | 0.32 | 0.11 |
| With strong choices, `τ` = 400 | 1.15 | 1.12 | 1.07 | 0.74 | 0.33 |
| Gain for `τ` = 400 | × 1.1 | × 1.5 | × 3.3 | × 6.2 | × 8.4 |

- On an even duel the gain is modest, and cannot be otherwise. The best threshold there is
  `400 log₁₀ 3 ≈ 191` points, where half of the answers are strong, for 25% more information. Even a slider giving
  the exact gap felt would only give 33% more. The number of possible answers is not what limits close duels, so
  more than four choices would bring little.
- On a lopsided duel everything changes: "does it win?" was known in advance, "does it win by a lot?" is not. Any
  opponent within 400 points becomes as instructive as an even one.
- Lopsided duels are those of the start. The mean information of an answer on random pairs goes from 0.68 to 1.08 for
  close tastes (× 1.6) and from 0.34 to 0.72 for marked ones (× 2.1); in bits, from 0.27 to 0.39 for close tastes.

## How to read strong choices

Answers needed for 75% of the pairs in order with close tastes / 80% with marked ones. 50 tracks, 400 playlists
(± 4 / ± 2), a listener whose threshold is 400 points. "10%" and "20%" allow one strong choice every ten or five
duels. Duels are balanced unless the line says otherwise.

| Reading | None | 10% | 20% | Free |
| --- | --- | --- | --- | --- |
| Constant-step Elo, strong counted twice, closest-pair duels | 130 / 98 | 123 / 92 | 108 / 87 | 99 / 68 |
| Constant-step Elo, interval slope, closest-pair duels | 130 / 98 | 123 / 89 | 109 / 82 | 99 / 66 |
| Constant-step Elo, interval slope | 132 / 101 | 110 / 86 | 100 / 80 | 96 / 66 |
| Shrinking-step Elo, interval slope | 118 / 84 | 102 / 80 | 97 / 75 | 86 / 61 |
| Bradley-Terry, strong counted as two duels | 116 / 74 | 109 / 72 | 104 / 71 | 98 / 64 |
| **Bradley-Terry on the intervals, `τ` fitted** | 116 / 74 | 103 / 71 | 93 / 66 | 87 / 53 |
| The same, random pairs | 133 / 98 | 120 / 92 | 109 / 86 | 97 / 67 |
| The same, the duel that teaches most | 115 / 75 | 101 / 71 | 94 / 67 | 85 / 53 |
| Full Bayesian, the duel that shrinks most doubt | 112 / 74 | 100 / 70 | 93 / 67 | 84 / 52 |
| Three piles first, then the line in bold | 97 / 53 | 91 / 53 | 89 / 53 | 87 / 53 |

- Reading the history and strong choices add up: they correct different things.
- Counting "much better" as two duels is worse than reading what it means. It moves the rating, without knowing how far.
- A doubt stored per track does no better here than one derived from the number of duels: 96 / 76 against 97 / 75 at
  20%.
- The duels needed per track hardly change with the size of the playlist: 3.5 to 3.8 from 20 to 200 tracks at 20%,
  close tastes.

The same measure for other listeners and other sizes, 200 playlists, close / marked:

| Case | Reading, balanced duels | None | 20% | Free |
| --- | --- | --- | --- | --- |
| 20 tracks | Shrinking-step Elo | 43 / 29 | 36 / 27 | 33 / 22 |
| | Bradley-Terry, `τ` fitted | 41 / 27 | 35 / 23 | 30 / 19 |
| | Three piles first | 34 / 21 | 32 / 21 | 30 / 21 |
| 100 tracks | Shrinking-step Elo | 237 / 175 | 192 / 155 | 175 / 125 |
| | Bradley-Terry, `τ` fitted | 228 / 153 | 188 / 134 | 168 / 106 |
| | Three piles first | 195 / 108 | 175 / 108 | 170 / 107 |
| 200 tracks | Shrinking-step Elo | 472 / 354 | 393 / 310 | 349 / 247 |
| | Bradley-Terry, `τ` fitted | 470 / 313 | 383 / 273 | 349 / 215 |
| | The same, the duel that teaches most | 473 / 306 | 382 / 274 | 351 / 218 |
| | The same, closest pair of the playlist | 598 / 354 | 500 / 302 | 415 / 220 |
| | Three piles first | 386 / 214 | 350 / 215 | 343 / 212 |
| Steady listener, 50 tracks | Shrinking-step Elo | 112 / 84 | 94 / 74 | 81 / 60 |
| | Bradley-Terry, `τ` fitted | 110 / 75 | 93 / 66 | 84 / 52 |
| | Three piles first | 94 / 54 | 87 / 54 | 85 / 53 |
| Perfect listener | Shrinking-step Elo | 45 / 63 | 36 / 56 | 36 / 44 |
| | Bradley-Terry, `τ` fitted | 41 / 54 | 33 / 48 | 33 / 40 |
| | Three piles first | 35 / 44 | 35 / 44 | 35 / 44 |
| Draws under 60 points felt | Shrinking-step Elo | 105 / 78 | 91 / 73 | 88 / 60 |
| | Bradley-Terry, `τ` fitted | 104 / 69 | 89 / 64 | 85 / 51 |
| A fifth of favourites | Shrinking-step Elo | 116 | 96 | 87 |
| | Bradley-Terry, `τ` fitted | 115 | 98 | 89 |

The closest pair of the playlist is the one choice that suffers from length. The perfect listener shows that most of the
answers a real one has to give pay for hesitation.

## Listeners who use them differently

Nobody has a threshold of exactly 400 points. Same measure, cap of 20%, 200 playlists:

| Listener | Elo, strong counted twice | Shrinking-step Elo | Bradley-Terry, `τ` fixed at 400 | Bradley-Terry, `τ` fitted |
| --- | --- | --- | --- | --- |
| Never uses them | 128 / 98 | 113 / 83 | 116 / 74 | 112 / 73 |
| `τ` = 400 | 109 / 87 | 95 / 75 | 91 / 67 | 91 / 65 |
| Generous, `τ` = 150 | 130 / 106 | 113 / 86 | 106 / 76 | 101 / 73 |
| Sparing, `τ` = 900 | 126 / 73 | 109 / 64 | 104 / 58 | 103 / 57 |
| Keeps them for the largest gaps | 109 / 73 | 95 / 66 | 95 / 60 | 88 / 60 |
| Wandering threshold | 119 / 90 | 109 / 81 | 102 / 70 | 105 / 70 |
| Strong whenever possible | 145 / 113 | 130 / 93 | 123 / 84 | 110 / 75 |

Only the fitted threshold is never worse, beyond the margin, than having no strong choices. Someone who always answers
"much better" gets a threshold near zero, and their strong choices are then worth ordinary ones.

The fit is quick: after 50 answers it finds 187 points for a listener at 150, 439 for 400 and 929 for 900 (12
playlists). Learning `τ` inside an online Elo was tried and dropped.

## Should strong choices be limited?

**No.** Distance at 10 duels per track, order at 2, and the share of strong answers without a limit. Bradley-Terry,
spread and threshold fitted, 60 playlists, by script. "Capped": 10 at the start, then one every five duels. "Stock":
10 at the start, no more.

| Listener | Close: capped | Stock | Free | Order at 2, capped → free | Strong answers |
| --- | --- | --- | --- | --- | --- |
| No strong choice | 108 | 108 | 108 | 69.1% | – |
| `τ` = 400 | 96 | 106 | 98 | 71.0 → 71.1% | 27% |
| Generous, 150 | 106 | 107 | 99 | 69.3 → 70.4% | 67% |
| Sparing, 900 | 104 | 104 | 104 | 69.1 → 69.1% | 2% |
| Always strong | 109 | 110 | 108 | 68.4 → 68.0% | 100% |

| Listener | Marked: capped | Stock | Free | Order at 2, capped → free | Strong answers |
| --- | --- | --- | --- | --- | --- |
| No strong choice | 340 | 340 | 340 | 75.5% | – |
| `τ` = 400 | 233 | 326 | 171 | 78.0 → 79.8% | 39% |
| Generous, 150 | 310 | 335 | 246 | 76.7 → 77.9% | 75% |
| Sparing, 900 | 196 | 301 | 196 | 79.8 → 79.8% | 8% |
| Always strong | 339 | 342 | 341 | 75.5 → 75.6% | 100% |

- Used well, a strong choice suffers from a limit: it is refused just when it has something to say.
- Used for everything, it teaches nothing and breaks nothing.
- A generous listener is better read without a limit too, because the fit sees enough strong answers to place the
  threshold.

A limit only protects a reading that gives "much better" a fixed meaning. Distance of the shrinking-step Elo at 10
duels, close tastes, capped / free: 122 / 124 for `τ` = 400, 154 / 199 for a generous listener, 168 / 268 for one who
always says "much better", against 113 without strong choices. With marked tastes it protects nothing, because the
stretching makes up for a scale that this reading squeezes: 274 / 239 for `τ` = 400, 275 / 196 for 150, 335 / 335 for
900 and 280 / 190 for someone who always says it, against 340 without strong choices.

A simulated listener who keeps strong choices for the largest fifth of the gaps seems to do better with a cap (99
against 111 points, 251 against 342). It is an artefact: in the simulation that share follows the cap, so without a
cap this listener answers "much better" to everything.

Not limiting also means no counter to explain, and nothing to store about availability. Were a limit ever wanted for
the game it creates, two results would matter again:

- **Give a stock at the start rather than a rate**: lopsided duels come first.

  | Strong choices given | Answers needed, close / marked | Used in the first 100 |
  | --- | --- | --- |
  | None | 112 / 72 | 0 |
  | 5 at the start | 104 / 70 | 5 |
  | One every 10 duels | 100 / 71 | 10 |
  | 10 at the start | 98 / 68 | 10 |
  | 15 at the start | 95 / 63 | 15 |
  | One every 5 duels | 91 / 65 | 20 |
  | 10 at the start, then one every 10 | 91 / 63 | 19 |
  | 15 at the start, then one every 20 | 92 / 61 | 19 |
  | 20 at the start | 89 / 59 | 20 |
  | 25 at the start | 87 / 56 | 25 |
  | One every 3 duels | 83 / 62 | – |
  | No limit | 84 / 51 | 29 / 50 |

  The stock wins for the first order, and loses afterwards for the scale: see the "stock" columns above.
- **Store whether a strong choice was available.** Otherwise "better", said because nothing else was allowed, reads
  as "not by much": 99 / 77 answers at 20% instead of 93 / 66, worse than no strong choices for marked tastes.

## Draws

A draw is not "exactly equal", it is "I feel no clear gap". Read as exactly equal, it squeezes the scale. Read as "the
gap felt is within a margin" (Rao and Kupper), it does much less harm. Distance at 10 / 20 duels per track, free
strong choices, 60 playlists, margin of 75 points:

| Listener calls a draw | Close: exactly equal | Within a margin | Marked: exactly equal | Within a margin |
| --- | --- | --- | --- | --- |
| Never | 98 / 74 | 111 / 83 | 171 / 103 | 139 / 89 |
| Under 50 points felt | 97 / 74 | 94 / 71 | 226 / 145 | 191 / 114 |
| Under 100 points felt | 107 / 88 | 98 / 75 | 290 / 198 | 252 / 163 |

The order does not suffer in either case. The margin must be fitted per person, like the threshold: a fixed one
stretches the ratings of someone who never calls a draw, which hurts close tastes and, by luck, helps marked ones.

The margin is fitted from the share of draws of each person, as if their duels were all even: they nearly are, since
opponents are chosen close. Ten imaginary answers without a draw keep one draw from making a habit. With the code of the
application, without its dose, 60 playlists, distance at 10 / 20 duels per track:

| Listener calls a draw | Close: margin of 75 | Fitted margin | Marked: margin of 75 | Fitted margin |
| --- | --- | --- | --- | --- |
| Never | 154 / 112 | 106 / 76 | 135 / 115 | 178 / 109 |
| Under 50 points felt | 115 / 80 | 101 / 71 | 139 / 92 | 190 / 120 |
| Under 100 points felt | 100 / 73 | 97 / 70 | 184 / 122 | 205 / 129 |

The fitted margin is even across listeners, and never far worse than the best one on close tastes, where the fixed one
may lose a third. On marked tastes the fixed margin keeps its lucky lead. The order stays the same within a point.

A draw is also a real answer: with a listener who calls one under 60 points, the bold line of the main table needs 104
answers for close tastes instead of 116.

## "I do not know this track"

Hesitating about two tracks and finding them close look the same in a duel ([see below](#habits-that-distort)). No
calculation can tell them apart, so a button must. It is stored, and counts for nothing in the ratings. It must not be
confused with a draw, which says "they are worth the same" and would squeeze the ranking further.

## Piles: a first sort by hand

Before any duel, the listener touches each track once and puts it in a pile: love it, like it, meh. A pile is only a
starting belief: +200, 0 or -200 points, with a doubt of 200. Duels then move the track freely, and a misplaced one
comes back in a few duels.

**Why it can be worth it.** A duel gives at most one bit about two tracks; a tap among three piles gives 1.6 about
one. If a tap is as reliable as a duel and counts as one answer (200 playlists, win or loss):

| | Close: order at 2 duels | At 10 | Marked: order at 2 | At 10 |
| --- | --- | --- | --- | --- |
| No pile | 68.0% | 82.2% | 75.6% | 91.7% |
| 2 piles | 65.6% | 82.4% | 72.8% | 91.5% |
| 3 piles | 69.5% | 82.6% | 79.7% | 91.9% |
| 5 piles | 72.0% | 83.1% | 84.1% | 92.1% |

After 50 answers with marked tastes, three piles put 76% of the tracks in the right third, against 61% for duels alone
and 33% by chance. Far apart pairs are also right more often at 2 duels per track: 80% against 78% for close tastes,
93% against 88% for marked ones. They need 97 / 53 answers instead of 116 / 74. Five piles do better still on paper,
but ask for a finer judgement, and the reliability of each tap is precisely what is unknown.

**What holds it back.**

- *The reliability of a tap.* Judging a track alone is harder than comparing two. Three piles, by noise of the tap
  relative to a duel:

  | Noise of the tap | Close: order at 2 duels | At 10 | Marked: order at 2 | At 10 |
  | --- | --- | --- | --- | --- |
  | As a duel | 69.5% | 82.6% | 79.7% | 91.9% |
  | × 1.5 | 64.6% | 80.6% | 76.3% | 91.4% |
  | × 2 | 61.5% | 79.8% | 73.1% | 91.1% |
  | × 3 | 58.0% | 77.7% | 68.1% | 90.3% |

  The advantage is gone at × 1.2 for close tastes and × 1.6 for marked ones.
- *The scale, later.* The three starting levels hold the tracks: with marked tastes, the distance at 20 duels per
  track is 288 points, against 176 without piles. They would have to be released once there are enough duels.
- *The overlap with strong choices.* After piles, duels are already balanced, and strong choices add only 0.3 to 0.9
  point of order at 100 answers. The lead of the piles lasts about five rounds for marked tastes.
- *They are not enough alone.* Perfect piles still leave the pairs inside each pile at random: 83% of the pairs at most.

Strong choices need no new assumption; piles do. Hence: an option, "rough it out in thirty seconds", for long
playlists, if a test with real people shows that a tap is nearly as reliable as a duel.

## Habits that distort

What a habit of a given size would do. Spread fitted, free strong choices, close tastes, 10 duels per track. "Spread":
how much of the real spread of each half of the ranking is found.

| Habit | Order | Distance | Spread, top half | Spread, bottom half | Order, top half | Order, bottom half |
| --- | --- | --- | --- | --- | --- | --- |
| None | 84.6% | 99 | 0.84 | 0.87 | 75.4% | 77.7% |
| First excerpt heard worth +50, drawn at random | 84.4% | 100 | 0.82 | 0.79 | 75.4% | 75.7% |
| +100, drawn at random | 83.7% | 102 | 0.79 | 0.82 | 74.4% | 76.3% |
| +200, drawn at random | 81.3% | 113 | 0.72 | 0.74 | 71.7% | 73.4% |
| One side worth +100, always given to the least played track | 83.2% | 106 | 0.84 | 0.73 | 73.8% | 74.4% |
| The same, +200 | 81.0% | 116 | 0.77 | 0.63 | 71.4% | 71.5% |
| Bottom half judged twice as vaguely | 81.2% | 117 | 0.71 | 0.64 | 74.2% | 69.6% |
| Four times as vaguely | 74.6% | 150 | 0.71 | 0.36 | 71.5% | 61.0% |

With more duels, random effects fade and systematic ones stay. At 30 duels per track, without any habit: 90.8%, 61
points, spreads of 0.94 and 0.94. First heard +100 at random: 90.5%, 63. First heard +200 at random: 88.4%, 76. Side
+200, not drawn: 86.2%, 96, with a stretched top (1.10) and a crushed bottom (0.50). Bottom twice as vague: 88.6%, 79;
four times: 83.8%, 108.

| Bias | What it does | What to do |
| --- | --- | --- |
| First excerpt heard | Noise, no distortion, as long as it is random | Draw it, store which one played first. One shared bonus can then be estimated to about 12 points with 1,000 duels (Davidson and Beaver) |
| Side of the screen | Crushes one end if the side follows the ranking | Draw it |
| Bottom of the ranking little known | Squeezes the bottom, and the order there | "I do not know this track" |
| Answers at random, fatigue | About 2 points of order for one answer in ten | Short sessions do more than any model |
| Excerpt of 30 seconds | A passage is judged, not the track. Constant, hence invisible | Accept it |
| Selection | People rank what they chose to import. No effect on one's own ranking, decisive for a general one | See [`time-and-people.md`](time-and-people.md#a-general-ranking) |

**Nothing is corrected by calculation yet.** The four gestures above cost little, and make the biases measurable on
real answers, which a simulation cannot do.
