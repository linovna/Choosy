# Time, people and albums

What an application asks beyond one person sorting one playlist once: tastes that move, several people on one ranking,
a track far above the others, and albums that never met. The words are in [`method.md`](method.md); the simulations are
in `backend/simulations/product.py`.

**Short answer.** The same model serves all four, with one more level each time: a period, a person, an album. What
must never be lost is the duel itself, with its author, its date and its two tracks.

| Reading of the same duels | Duels used | Added to the calculation |
| --- | --- | --- |
| My rating | Mine, in this playlist | Nothing |
| Our rating | Those of the members of a shared playlist | A personal distance per member |
| The rating of an album | Those of everyone who ranked it, each on their side | The same, on a larger scale |
| The general ranking | All of them, linked by the playlists that mix albums | A level per album |

## Tastes that move

**Short answer.** Refit by periods of a year, with a doubt that grows with the months. A step that only shrinks is fine
for two years of regular use, then cannot catch up with a track whose taste really changed.

### The same question in chess

No official rating lets its step fall to zero.

| System | How the step changes | What keeps it alive |
| --- | --- | --- |
| FIDE | `K` = 40 for the first 30 games and under 18 below 2300, 20 below 2400, 10 for good once 2400 is reached | A floor at 10 |
| US Chess | `K = 800 / (N' + m)`, falling with the games played | `N'` is capped: never below about 39 at 1500, 25 at 2000, 15 at 2400 |
| Glicko, online servers | Follows a doubt, which falls when playing | The doubt grows while idle: 60 to 110 in a year on a large free server, never below 45 |

(The threshold of 2000 sometimes quoted for FIDE does not exist in the rule of the step. It comes from a single
correction in March 2024, when ratings under 2000 were raised.)

The lesson holds with one difference. A chess player keeps playing, so a floor counted in games works. A track can sleep
for months: its doubt must grow with time, not with duels.

### Two years of regular use

A first sort of 10 duels per track, then one duel per track a month for 24 months; each month every taste moves by a
normal step. 50 tracks, close tastes, 40 playlists. Mean over the second year: distance in points, scale in brackets.
Win or loss:

| Reading | Nothing moves | 10 points a month | 20 | 40 |
| --- | --- | --- | --- | --- |
| Constant-step Elo, `K` = 32 | 103 (0.53) | 109 | 127 (0.46) | 177 (0.36) |
| Shrinking step | 75 (1.03) | 80 | 93 (0.89) | 139 (0.68) |
| Shrinking step, floor at `K` = 10, 16 or 24 | 75 | 80 | 93 | 139 |
| Shrinking step, doubt + 10 a month | 84 | 85 | 97 | 137 |
| Shrinking step, doubt + 20 a month | 88 (1.15) | 90 | 100 (1.00) | 133 (0.78) |
| Refit on the whole history | 70 (0.87) | 75 | 94 (0.73) | 156 (0.50) |
| Refit, answers halved every 24 months | 82 | 91 | 111 | 173 |
| Refit, answers halved every 12 months | 101 (0.54) | 109 | 127 (0.46) | 183 (0.34) |
| Refit, answers halved every 6 months | 120 | 127 | 144 | 194 |
| Periods of 6 months, doubt + 15 a month | 70 (0.88) | 76 | 93 (0.75) | 144 (0.57) |
| Periods of 12 months, doubt + 15 | 71 (0.87) | 75 | 93 (0.74) | 150 (0.54) |
| **Periods of 12 months, doubt + 30** | 74 (0.90) | 77 | 91 (0.77) | 144 (0.57) |

With free strong choices (by script), which the constant step cannot read (the shrinking steps assume a threshold of
400 points, its real value here; the refits learn it):

| Reading | Nothing moves | 20 points a month | 40 |
| --- | --- | --- | --- |
| Shrinking step | 96 (1.27) | 103 (1.11) | 133 (0.86) |
| Shrinking step, doubt + 20 a month | 99 (1.28) | 105 (1.12) | 124 (0.88) |
| Refit on the whole history | 61 (0.92) | 88 (0.78) | 150 (0.51) |
| Refit, answers halved every 24 months | 70 | 99 | 162 |
| Refit, answers halved every 12 months | 87 (0.62) | 114 (0.53) | 171 (0.39) |
| Periods of 12 months, doubt + 15 | 62 (0.93) | 87 (0.81) | 140 (0.57) |
| **Periods of 12 months, doubt + 30** | 68 (0.96) | 86 (0.84) | 134 (0.60) |

- **A constant step does not follow better.** Its permanent noise costs more than its reactivity brings, at every speed
  tried.
- **The shrinking step is not frozen yet.** It is still worth `K` ≈ 24 after 34 duels per track, 16 after 53, 10 after
  85. That is why floors change nothing here.
- **The scale gives way first.** A fit on a long history returns a kind of average of past tastes, less spread out than
  the present ones.
- **Forgetting old answers is the wrong cure.** Fewer useful duels remain per track, so the ratings shrink towards the
  centre even when nothing moves: 0.62 of the scale instead of 0.92.

### A taste that changes at once

No absence: a first sort of 10 duels per track, then one a month. One track in ten moves by 300 points at the first
month, nothing else does. Error left on those tracks, win or loss, 40 playlists:

| Reading | Before | Month 1 | 3 | 6 | 12 | 24 |
| --- | --- | --- | --- | --- | --- | --- |
| Constant step, `K` = 32 | 134 | 295 | 281 | 259 | 227 | 177 |
| Shrinking step | 103 | 289 | 258 | 215 | 157 | 105 |
| The same, floor at `K` = 24 | 103 | 289 | 258 | 215 | 157 | 102 |
| The same, doubt + 10 a month | 113 | 295 | 257 | 210 | 149 | 90 |
| The same, doubt + 20 a month | 113 | 294 | 254 | 208 | 140 | 85 |
| Refit on the whole history | 117 | 289 | 261 | 222 | 178 | 138 |
| Refit, answers halved every 24 months | 117 | 291 | 263 | 232 | 200 | 160 |
| Refit, answers halved every 12 months | 117 | 290 | 267 | 242 | 216 | 182 |
| Refit, answers halved every 6 months | 117 | 288 | 265 | 250 | 233 | 198 |
| Periods of 6 months, doubt + 15 | 117 | 289 | 261 | 222 | 171 | 120 |
| Periods of 12 months, doubt + 15 | 117 | 289 | 261 | 222 | 178 | 129 |

Nobody is quick: at one duel a month, even the best readings take a year to absorb half of the surprise. A growing
doubt is the only thing that helps, and forgetting is again the worst.

### Coming back after a year away

The case to fear: a settled track whose taste changed. A first sort, a year without playing during which everything
drifts by 20 points a month and one track in ten also moves by 300, then one duel per track a month (by script). Error
left on the tracks that moved, win or loss, 40 playlists:

| Reading | First sort of 20 duels: after 1 month | 3 | 6 | 12 | First sort of 40: after 1 month | 3 | 6 | 12 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Constant step, `K` = 32 | 304 | 288 | 270 | 240 | 295 | 280 | 262 | 225 |
| Shrinking step | 303 | 281 | 254 | 204 | 307 | 298 | 282 | 249 |
| The same, floor at `K` = 24 | 303 | 281 | 254 | 203 | 303 | 291 | 268 | 219 |
| The same, doubt + 20 a month | 306 | 275 | 224 | 153 | 303 | 270 | 226 | 168 |
| Refit on the whole history | 306 | 292 | 273 | 240 | 305 | 296 | 283 | 260 |
| Refit, answers halved every 12 months | 310 | 295 | 282 | 254 | 305 | 294 | 281 | 257 |
| Periods of 6 months, doubt + 15 | 299 | 277 | 252 | 201 | 300 | 282 | 253 | 207 |
| Periods of 12 months, doubt + 15 | 299 | 277 | 252 | 201 | 300 | 282 | 253 | 202 |
| **Periods of 12 months, doubt + 30** | 291 | 258 | 208 | 144 | 290 | 255 | 203 | 140 |

Forty old duels weigh more than twelve new ones, unless the old ones have become uncertain. When no track jumped, a
growing doubt costs nothing here: after a first sort of 40, every reading that shrinks, refits on the whole history or
works by periods ends the year between 90 and 98 points.

### Periods, precisely

At the end of a period, the ratings found become the centre of the prior of each track for the next fit, as sure as the
doubt left on them. That doubt then grows with the months, without ever exceeding the starting one. The duels of the
period are put away: they no longer enter the calculation, which also bounds its cost, but they are kept.

The local update of an answer starts from the same prior, so it behaves as a shrinking step that opens again with
time. One mechanism is enough: no floor, no forgetting.

Thirty points a month rather than fifteen costs 3 to 6 points when nothing moves and is worth 60 after an absence. The
right value depends on how fast tastes really move, which only real accounts can tell, by asking again a few old pairs.

## Several people, one ranking

**Short answer.** Give each person their own rating of each track, around a common one. Someone who plays five times
more knows their own taste better; they do not weigh five times more.

### The model

The rating of person `u` for track `i` is `gᵢ + d(u,i)`: `gᵢ` is common, `d(u,i)` is normal with a standard deviation
`s_p` fitted on the answers, as the spread of a playlist is. The rating of the group is the mean of the personal ones.
What is put in common is the duels, never ratings already computed.

On the common rating of a track, the `n` duels of one person then count for:

```
n_useful = n / (1 + n / n₀)        n₀ = 1 / (I × s_p²), about 4 to 7 duels
```

with `I` ≈ 0.2 the information of a duel and `s_p` between 150 and 200 points.

| Duels of one person on a track | 1 | 5 | 20 | 300 |
| --- | --- | --- | --- | --- |
| What they count for (from the formula) | 0.8 to 0.9 | 2.2 to 2.9 | 3.3 to 5.2 | 4 to 7 |

A handful of duels counts almost fully, hundreds only refine one's own rating. And `s_p` adapts: a group that agrees
shares everything, a group that is divided gives one voice each.

### The candidates

12 tracks and random pairs, then a group of six on 30 tracks (600, 200, 60, 20, 6 and 6 duels). 60 draws. *One Elo*:
every duel moves the same rating. *One fit*: every duel equal. *Capped weights*: a duel between `a` and `b` weighs
`min(1, 5 / √(n(u,a) × n(u,b)))`, scaled back to the number of duels.

| | One Elo | One fit | Capped weights | One voice each |
| --- | --- | --- | --- | --- |
| Opposite tastes, 300 duels against 60: share of the most active one's taste | 0.51 | 0.53 | 0.02 | 0.22 |
| 200 against 20 | 0.57 | 0.71 | 0.24 | 0.52 |
| 200 against 3 | 0.65 | 0.91 | 0.79 | 0.85 |
| Newcomer, 3 duels facing 200: largest move of a track, points | 33 | 39 | 156 | 83 |
| 5 people, 3 duels each: lead found for a track 400 points ahead | 65 | 167 | 148 | 162 |
| 20 people | 161 | 348 | 335 | 341 |
| 100 people | 313 | 392 | 390 | 393 |
| One person alone, 100 duels: lead found | 207 | 376 | 370 | 384 |
| 300 duels | 313 | 397 | 396 | 400 |
| Six people who agree: distance, points | 64 | 53 | 73 | 54 |
| and order | 90% | 92% | 89% | 91% |
| Six who differ: distance to the mean of their tastes | 98 | 94 | 87 | 83 |
| and order | 84% | 85% | 86% | 87% |
| and excess of the most active one's taste | 0.42 | 0.52 | 0.18 | 0.37 |

(Share of a taste: 0 when the ranking is halfway between both people, 1 when it copies the most active one.)

- **Capped weights balance two opposite tastes best**, and pay twice for it: a newcomer moves a track by 156 points, and
  useful duels are thrown away when people agree (73 points instead of 53).
- **One voice each** loses nothing when people agree, is the closest to the mean of the group when they do not, and
  corrects the imbalance as far as the answers prove it.
- Three duels against 200 cannot weigh half, for anyone: the newcomer's taste is not known yet.

### Balance or stability: one setting

Fixing `s_p` by hand moves from one to the other (40 draws, by script, `voices(..., personal_sd=…, fit_sd=False)`):

| `s_p` | 50 | 150 | 300 | 600 | Fitted |
| --- | --- | --- | --- | --- | --- |
| Share of the most active one's taste, 300 against 60 | 0.41 | 0.21 | 0.06 | -0.07 | 0.21 |
| Move caused by a newcomer, points | 51 | 112 | 180 | 256 | 82 |
| Distance when the group agrees, points | 54 | 61 | 72 | 88 | 55 |

A stricter balance between people who disagree means raising it towards 300. That is a product choice, no longer a
statistical one.

The threshold of strong choices becomes personal too: it belongs to the member, not to the playlist.

### An album ranked by thousands of people, once each

Each person gives about one duel per track. Averaging personal ratings would leave every track at its starting point,
because a single duel moves a rating by 32 points at most: 100 people who all agree find 36 points of a lead of 400.
Pooling the duels does not have this problem: a thousand people with one duel each are a thousand duels on the common
rating (393 points found out of 400 with 100 people at 3 duels). And someone who sorted everything with care weighs like
a few occasional listeners, not like three hundred.

Two ratings then exist for the same track, and both can be shown: mine (common plus my distance) and the album's. Two
consequences:

- an occasional listener would start from the common rating, not from a blank page. Pleasant, and an influence: to be
  decided;
- with one duel per track, "my rating" is mostly everyone's. The doubt says so.

What the application does with the rankings already made: [the study of the common ranking](everyone.md).

The exact case, thousands of occasional listeners and a few diligent ones on a long album, is deduced from the model.
The simulations stop at 100 people and 12 tracks.

### Mistakes not to make

They are listed with the requirements of the common calculation in [`todo.md`](../todo.md): mean of separate Elo
ratings, pull towards the start per person, spread imposed on the playlist, a smaller `K` for active people, a cap
without rescaling.

## A track far above the others

**Short answer.** A raw rating depends on the size of the playlist. Two figures are needed: how far ahead the track is,
and how rare such a lead is in a playlist of that size.

**The size effect.** The best of `n` ordinary tracks stands on average 1.63 spreads above the mean for 12 tracks, 2.04
for 30, 2.51 for 100: about 330, 410 and 500 points for a spread of 200. A lead of 500 points is seen in one playlist of
100 tracks out of two, and in one album of 12 out of five.

**The rarity.** How likely was an ordinary playlist of this size to have a first track this far ahead?

1. Leave the track out; take the mean `m` and the deviation `s` of the others, so that it cannot hide its own lead.
2. Divide its lead by `√(s² (1 + 1/(n-1)) + σ²)`, `σ` being the doubt on its rating: a poorly established lead
   surprises less.
3. Read the Student tail `p` (Grubbs), `s` being estimated on few tracks, then the chance that the best of `n` does as
   well: `1 - (1 - p)ⁿ`.

Lead of the best track over the mean of the others, and how often it is flagged. Normal tastes of 200 points, 20 duels
per track, capped strong choices, 40 playlists per line. The last two columns and the heavy tail come from a script:

| Playlist | Real lead | Found, normal prior | Found, heavy tail | "Above two deviations" | Rarity under 5% |
| --- | --- | --- | --- | --- | --- |
| 12 tracks, ordinary | 359 | 350 | 364 | 18% | 5% |
| one 2.5 spreads ahead | 464 | 442 | 465 | 38% | 3% |
| one 3.5 ahead | 647 | 604 | 621 | 90% | 13% |
| one 5 ahead | 924 | 766 | 873 | 100% | 78% |
| 30 tracks, ordinary | 414 | 407 | 410 | 45% | 5% |
| one 2.5 ahead | 491 | 468 | 507 | 83% | 0% |
| one 3.5 ahead | 669 | 593 | 699 | 100% | 45% |
| one 5 ahead | 955 | 814 | 931 | 100% | 95% |
| 100 tracks, ordinary | 508 | 502 | 546 | 100% | 8% |
| one 2.5 ahead | 531 | 496 | 547 | 98% | 3% |
| one 3.5 ahead | 704 | 619 | 658 | 100% | 15% |
| one 5 ahead | 1005 | 860 | 957 | 100% | 98% |

- "More than two deviations above the mean" flags every ordinary playlist of 100 tracks: it measures the size.
- The rarity is rarely wrong: 5 to 8% of ordinary playlists, the intended rate. But at 20 duels per track it only
  recognises tracks really apart. A clear, not extravagant favourite shows by its lead, not by its rarity.
- An album of 12 has an honest limit: with eleven other tracks the spread itself is poorly known, and it takes about 4
  spreads of lead to fall under 2%.

On screen, the two figures do not replace each other: "beats an average track of this playlist 9 times out of 10" for
the size of the lead, "one playlist in 40 has such a favourite" for its rarity. Both are computed when displayed, from
the ratings and their doubts; nothing is stored.

## A general ranking

**Short answer.** Inside an album, yes. Between albums, only if duels link them.

A duel only measures the gap between its two tracks. If the tracks of two albums never meet, 300 points can be added to
every rating of one of them without contradicting a single answer. A decent track of a weak album would pass in front of
an excellent one of a strong album, and no amount of data would correct it: the information is missing.

It exists where a playlist mixes albums: each of its duels between two albums is a bridge. 20 albums of 12 tracks, the
levels of the albums spread by 200 points and the tracks inside by 150, 10 duels per track inside each album, one common
taste, 60 draws:

| Duels towards other albums, per album | Error on the level of an album | Pairs across albums in order | All pairs | Distance |
| --- | --- | --- | --- | --- |
| 0 | 192 | 64.9% | 65.5% | 215 |
| 1 | 179 | 68.8% | 69.2% | 203 |
| 2 | 153 | 73.7% | 74.0% | 180 |
| 5 | 125 | 78.3% | 78.3% | 157 |
| 10 | 91 | 82.6% | 82.5% | 129 |
| 20 | 68 | 85.3% | 85.1% | 112 |
| 50 | 44 | 88.0% | 87.7% | 93 |

A bridge serves two albums, so "10 per album" are about 20 bridges touching each album. The rule of thumb for `m`
bridges touching an album is an error of `2 / (β √m)`: 110 points for 10, 78 for 20, 55 for 40.

**Two precautions in the calculation**, found while simulating. The prior needs two levels, the album then the track in
the album; otherwise it pulls every album to the same level. And a refit track by track converges very slowly when
whole blocks must move together: it needs a step per album.

**Three limits that no calculation removes.**

- People rank what they know: an album is judged by those who chose it, hence by its admirers.
- Bridges come from playlists, hence from tracks already liked.
- "Objective" will mean "the mean of those who answered", and nothing more.

An honest general ranking shows its doubts, and does not compare two albums that nothing links. Playlists hidden by
their owner stay out of it. There is nothing to build now, and one thing not to lose: each duel with its author, its
date and its two global tracks.
