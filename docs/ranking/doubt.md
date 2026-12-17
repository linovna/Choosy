# The doubt: what can be said for sure

A rating comes with a margin of 100 to 250 points during the whole life of most rankings. Is it true, can it be smaller, and
does it say something to anyone? The words are in [`method.md`](method.md). Protocol: the real services, doses and surprises included
(`simulations.doubt`), win or loss and "much better", tastes that do not move, 72 playlists of 12 tracks and 21 of 40 per line.

**Short answer.** The margin is honest for ordinary tastes but cannot become small: that is the price of a duel, not a flaw of the
calculation. Say the doubt in **places** ("3rd to 6th", eight times out of ten) instead of points, and sum up the ranking with the **share of
the pairs in the right order**. Both hold where the margin in points fails. And count a pair that comes back for
less, as much less as the person repeats their answers. The last one is built. Lino kept
the margin in points, for those who turn it on, with a promise that says what it is worth.

## Why the margin is large

An even duel teaches so little that after `m` of them, twice the error on a rating is at least `695 / √m` points
([why](method.md#precision-costs-four-times-the-duels-for-twice-as-good)), a little less with what is known of tastes in general:

| Duels per track | 5 | 10 | 20 | 40 |
| --- | --- | --- | --- | --- |
| Floor, without knowing anything of tastes | ± 311 | ± 220 | ± 155 | ± 110 |
| Margin of the app, ordinary tastes, 12 tracks | ± 255 | ± 194 | ± 143 | ± 105 |

A margin of ± 50 would take about 190 duels per track. No other calculation gets there, and neither do richer answers: someone who gave the exact
gap they feel, instead of a side, would only make the margins 13% smaller. Showing one deviation instead of two would halve the figure, and the promise with it.

What does shrink is what the points are for. Two tracks 300 points apart are told apart long before either is known to 50 points.

## Is the margin true?

Share of the real ratings within the margin, both centred, at 5 / 10 / 20 / 40 duels per track, on 12 tracks:

| Tastes and listener | Every duel counts | Repeats count less |
| --- | --- | --- |
| Close | 94 / 93 / 95 / 95% | 94 / 95 / 96 / 97% |
| Ordinary | 94 / 94 / 94 / 93% | 94 / 96 / 95 / 94% |
| Marked | 72 / 80 / 87 / 89% | 72 / 81 / 86 / 89% |
| Ordinary, same answer to the same pair | 90 / 85 / 73 / 60% | 92 / 93 / 94 / 94% |
| Ordinary, hesitant | 72 / 66 / 57 / 44% | 72 / 67 / 58 / 45% |
| Ordinary, sure | 99 / 86 / 58 / 37% | 99 / 93 / 74 / 50% |

- Marked tastes: the spread is underestimated at first, so every gap is too small.
- Hesitant, sure: a matter of scale. A point is defined by how often the better track wins, so a hesitant listener really has smaller gaps
  than the hidden ones. The order is not concerned.
- Taking the other tracks as known, as the calculation does, changes nothing that matters: the exact joint law gives the same margins within 10%
  (by script).

## A pair that comes back

A short album has few pairs: 66 for 12 tracks, which can all have met after 11 duels per track. Someone who always gives the same answer to the same pair teaches
nothing by repeating it, while each duel counts as a new proof.

The remedy: `n` duels of one pair count for `n / (1 + (n - 1) ρ)`, where `ρ` goes from 0 (each duel is a new proof) to 1 (a mere copy). It is learned
for each person, by comparing how often the answers to a same pair agree with how often the gap alone, `p` being the chance to win, would make them agree:

```
ρ = (½ × 5 + Σ (n - 1) (agree - by chance)) / (5 + Σ (n - 1) (1 - by chance))      by chance = p² + (1 - p)²
```

It starts at ½, held by five imaginary repeats. After 20 duels per track it reaches 0.1 for a listener who feels a pair anew each time,
and 0.9 for one who always repeats. Distance to the real ratings, ordinary tastes, 12 tracks:

| Listener | Every duel counts, 10 / 20 / 40 | Repeats count less |
| --- | --- | --- |
| As the model | 102 / 74 / 56 | 106 / 78 / 57 |
| Half of the noise comes back | 115 / 93 / 76 | 111 / 92 / 76 |
| Always the same answer | 135 / 137 / 139 | 121 / 104 / 100 |

It costs next to nothing to the first, and the last one stops moving away from the truth. With 40 tracks pairs rarely come back, and little changes.

## How to say it

Every candidate was judged on its promise, over the fifteen mixes of tastes and listeners, with repeats counted less. Mean, and worst of the fifteen:

| Promise | Tracks | 5 duels per track | 10 | 20 | 40 |
| --- | --- | --- | --- | --- | --- |
| Margin in points, 95% | 12 | 85%, worst 60% | 86%, 53% | 82%, 44% | 76%, 35% |
| | 40 | 83%, 50% | 82%, 45% | 77%, 38% | 72%, 26% |
| Places, 80% | 12 | 87%, 71% | 90%, 73% | 92%, 80% | 93%, 87% |
| | 40 | 81%, 59% | 82%, 60% | 84%, 63% | 86%, 74% |
| Places, 90% | 12 | 93%, 80% | 95%, 83% | 96%, 88% | 96%, 94% |
| | 40 | 90%, 71% | 90%, 71% | 91%, 76% | 93%, 85% |

The range of places is found by drawing 400 rankings from the ratings and their doubts, and keeping the middle 80% of the places of each track.
Places do not depend on the scale, which is what the margin gets wrong. They fail in one case: tastes that are very close for the noise,
above all a hesitant listener, where the places of nearly equal tracks mean little anyway.

Its width, in places, for 80% and repeats counted less:

| Tracks, tastes | 5 duels per track | 10 | 20 | 40 |
| --- | --- | --- | --- | --- |
| 12, close | 6.2 | 5.6 | 5.0 | 4.2 |
| 12, ordinary | 5.3 | 4.4 | 3.5 | 2.9 |
| 12, marked | 4.9 | 3.7 | 2.9 | 2.4 |
| 40, ordinary | 16.0 | 11.6 | 8.6 | 6.5 |

The **share of the pairs in the right order** can be announced too, from the gaps and the doubts alone: the mean of `Φ(|rᵢ - rⱼ| / √(σᵢ² + σⱼ²))`.
Announced / real, 12 tracks, repeats counted less:

| Tastes and listener | 5 duels per track | 10 | 20 | 40 |
| --- | --- | --- | --- | --- |
| Close | 81 / 75% | 84 / 80% | 86 / 85% | 89 / 89% |
| Ordinary | 85 / 86% | 88 / 90% | 92 / 93% | 94 / 95% |
| Marked | 87 / 90% | 91 / 94% | 94 / 95% | 96 / 97% |
| Ordinary, same answer to the same pair | 84 / 84% | 87 / 87% | 89 / 89% | 89 / 89% |
| Ordinary, hesitant | 81 / 75% | 83 / 82% | 86 / 85% | 89 / 89% |

One figure for the whole ranking, which rises as one plays. Up to 10 duels per track, it can be 12 to 16 points too high for a hesitant listener with close tastes.

## What the study recommends

The first one is built, and gives the same figures as above with the real code. The next two are not: Lino chose to keep the display as it is.

1. Count repeats for less, with `ρ` fitted per person.
2. Show places, at 80%, in place of the margin in points.
3. Show the share of the order that is right for the ranking as a whole.
4. Keep the doubt in points for the calculation: ties, standouts and groups rest on it.

Still open: how much real people repeat their answers. The duels are stored, so it can be read as soon as enough pairs have come back.
