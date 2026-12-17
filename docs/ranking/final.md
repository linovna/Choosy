# The final

Which tracks of someone's rankings should meet in the [final](../ranking-rules.md#the-final), and how many duels does it take? The
simulations are in `backend/simulations/final.py`: 400 people who ranked albums mostly and a few playlists of 50 and 100 tracks, five
duels per track, loving some lists more than others (200 points of spread between lists, 300 within one).

## Who enters

A track stands out when an ordinary ranking would rarely have one so far ahead. Its lead is measured from the mean of the
*other* tracks, against their spread and the doubts on the ratings, with a Student law. This gives the chance `p` that one
track drawn at random is that far ahead. The question is what to do with the number of tracks, `n`:

| Reading | Meaning |
| --- | --- |
| Chance alone, `p` | The first of 100 is eight times rarer than the first of 12: long lists win |
| Whole size, `1 − (1 − p)ⁿ` | Both are as common: a long list earns nothing |
| **Square root, `1 − (1 − p)^√n`** | In between: a long list helps, without deciding |

With 12 finalists, three at most for each list:

| Lists | Rule | Five true favourites that enter | Finalists from long lists | Lists represented |
| --- | --- | --- | --- | --- |
| 10 | Place / size, as before | 55% | 50% | 7.8 |
| 10 | Chance alone | 60% | 45% | 7.7 |
| 10 | **Square root** | 59% | 33% | 8.6 |
| 10 | Whole size | 53% | 18% | 8.8 |
| 30 | Place / size, as before | 31% | 94% | 6.7 |
| 30 | Chance alone | 42% | 62% | 9.3 |
| 30 | **Square root** | 43% | 38% | 11.1 |
| 30 | Whole size | 38% | 18% | 11.7 |

The square root finds as many favourites as the chance alone, from more lists. The limit of three for each list changes nothing on
average; it protects from a list that would fill the final by itself.

**Two exceptional tracks in one list** hide each other a little, as for the [favourites of everyone](everyone.md#the-model-retained). Judging each
one without those above it was tried and left out: 1.5 to 3 points fewer true favourites enter with ordinary lists. Done only
when two or three clearly stand out together, it changes nothing with 10 lists, and brings 3 points with 30 of which a third have such
a pair: too little for one more rule.

**What this cannot do.** No ranking says that someone loves one album more than another. With 30 lists, more than half of the
true favourites stay out: they are ordinary leaders of lists loved more than the others. Only duels between lists could tell.

## How many tracks, how many duels

Ten lists, the square root. "Found" is among the finalists:

| Finalists | Duels each | Duels in all | Best five found | First one right |
| --- | --- | --- | --- | --- |
| 8 | 4 | 16 | 86% | 60% |
| **12** | **4** | **24** | **77%** | **58%** |
| 12 | 5 | 30 | 80% | 61% |
| 12 | 8 | 48 | 84% | 67% |
| 16 | 4 | 32 | 72% | 52% |
| 16 | 6 | 48 | 76% | 58% |

Twelve tracks and four duels each are retained: a few minutes, with nearly four of the best five found. The fifth duel brings 3
points for a quarter more duels; someone who wants them can go on.

Not measured: the advantage of a finalist over a newcomer (`FINALIST_ADVANTAGE`), set so that small moves of the ratings do not send
challengers all the time.
