# The common ranking of an album

How to turn many rankings of one album, each made alone, into [what everyone thinks of it](../ranking-rules.md#common-ranking-of-an-album).
The simulations are in `backend/simulations/everyone.py`: albums of 12 tracks, a common taste spread by 200 points, people who differ
from it by 100 points (they agree) or 250 (they differ), who play from 2 to 20 duels per track, some twice as sure or twice as hesitant
as the others.

## What the score says

**How often someone taken at random prefers this track to another one of the album.** The truth is computed on 400 other people of the
same population, and each reading is judged on its distance to it.

The score used to be the share of the other tracks that each one is above, then the mean of the people. It only saw places: a track
loved far above the others and one that is first by a hair both got 100% from a person, and a ranking barely started counted as much as
one settled for long.

## The readings

| Reading | What it does |
| --- | --- |
| Mean place | The former score |
| Mean of the ratings | One rating per track, the mean of those of the people, then the chances it gives |
| Mean of the chances | The chances that the ratings of each person give, then their mean |
| All the duels at once | Every duel of everyone, as in the [ranking of several people](time-and-people.md#several-people-one-ranking) |
| **Meta-analysis** | The ratings of each person as a measure of the common one, with its doubt |

Error on the score, in points of percentage, then pairs of tracks in the right order. 300 albums per column:

| Reading | 5 people, agree | 5, differ | 20, agree | 20, differ | 100, agree | 100, differ |
| --- | --- | --- | --- | --- | --- | --- |
| Mean place | 10.5, 86% | 12.0, 80% | 5.5, 92% | 6.1, 88% | 2.9, 96% | 2.9, 94% |
| Mean of the ratings | 7.7, 87% | 10.5, 80% | 4.4, 93% | 5.9, 89% | 2.6, 97% | 2.9, 94% |
| Mean of the chances | 8.0, 87% | 8.9, 80% | 5.8, 93% | 5.5, 89% | 5.1, 97% | 4.2, 94% |
| All the duels at once | 7.8, 88% | 11.0, 81% | 4.3, 94% | 6.6, 89% | 2.2, 97% | 4.0, 94% |
| **Meta-analysis** | 7.5, 88% | 9.6, 80% | 4.1, 93% | 5.3, 89% | 1.9, 97% | 2.6, 94% |

- The order hardly depends on the reading. The gaps do: the meta-analysis has the smallest error everywhere but with five people who
  differ, where the mean of the chances is closer because it keeps every score near 50%.
- The mean of the chances never recovers from it: with 100 people, its gaps are still a quarter too small.
- All the duels at once is as good when people agree, exaggerates the gaps when they differ, and takes a second for 100 people, at each
  visit. The meta-analysis takes [about a millisecond](building.md#the-shipped-code-in-rust).
- Nothing replaces people: with five of them, a score is still wrong by 8 to 10 points. Hence the ties.

## The model retained

A meta-analysis with random effects (DerSimonian and Laird, 1986), the one that medicine uses to put studies of unequal size together.
The rating of track `i` by person `u` is:

```
y(u,i) = g(i) + a(u) + d(u,i) + error(u,i)
```

`g` is the common rating, `a` the level of the person, which means nothing and is free, `d` what they think apart, with a spread fitted
on the rankings, and the error is the doubt on their own rating.

- **The hold on each rating is taken back first.** A rating is held near its start until duels say otherwise: the mean of rankings
  barely started would squash every gap. The hold is known, so what the duels say alone can be found again.
- **A ranking weighs `1 / (doubt² + d²)`.** A precise one weighs more, with a ceiling: what one person thinks apart does not fade with
  their duels, so nobody ever weighs like a crowd.
- **The score** averages, over the other tracks, the chance that the common ratings give, brought closer to 50% by how much people
  differ.
- **The favourites** are found by the test of rarity, repeated without the tracks above (Rosner, 1983). With 11 to 18 tracks and a
  doubt of 60 or less, one, two or three tracks 400 points ahead are counted right 78 to 99% of the time; 250 points ahead, 26 to 81%. An
  album of ordinary tracks is given favourites 15 to 29% of the time, about 5% with a doubt of 110. With a limit of 5% instead of 20%, two or three
  tracks far ahead were missed about half of the time. (`python -m simulations.everyone --favourites`)
- **Ties and standout** are those of any ranking, computed on `g` and its doubt. With 5 people who agree, 41% of the pairs are told
  apart, 68% with 20 and 85% with 100. Of the pairs told apart, less than 1% are in the wrong order, 3% with 5 people who differ.

## The mark out of ten

Read as it is, the score almost never rounds to 100%: the first track would have to be some 1000 points ahead. The mark is full from 96%
instead, and zero from 4%. A 10 must stay an exception. Share of simulated albums with one, 40 people for each:

| The first track is | Albums | Full from 95% | **96%** | 97% |
| --- | --- | --- | --- | --- |
| Ordinary, people who agree closely | 1500 | 2.4% | **1.0%** | 0.3% |
| 400 points ahead | 150 | 45% | **15%** | 5% |
| 500 points ahead | 150 | 85% | **61%** | 25% |
| 600 points ahead | 150 | 100% | **95%** | 73% |

A 0 is about as rare: 1.5% of the ordinary albums. The more people differ, the rarer both are.

## With many people

Up to 200 people, the ranking is computed at each visit. Beyond, it is kept for an hour, and computed from 5,000 people at most, drawn by lot: the
doubt of a score is then far below what the page shows. The number of people is always exact.

## Limits

- The simulated people answer as the model assumes. Nobody tries to push a track.
- Those who rank an album chose it: "everyone" means those who ranked it.
- The score does not tell a track that everyone finds average from one that half of the people love and the other half dislikes: both
  are near 50%.
