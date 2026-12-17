# Ranking research

How to turn "which of these two tracks do you prefer?" into a ranking that is right after very few answers, stays
right for years, and still works with several people. This folder holds everything the simulations taught: the
candidates, the figures, what was retained and what was not.

It is research, not a description of the application, which has used the recommended system since December 2026: the
rules in force are in [`ranking-rules.md`](../ranking-rules.md). "The app", "current" and "the rules in force" in the
tables of these pages mean the Elo it had before, kept in `backend/simulations/former.py` as a reference.

| Document | Question |
| --- | --- |
| This page | What is the best system found, and what is still open? |
| [`method.md`](method.md) | What is measured, how, and what can theory promise before any simulation? |
| [`ratings.md`](ratings.md) | How to turn answers into ratings? |
| [`answers.md`](answers.md) | What may the listener answer, and how do their habits distort it? |
| [`duels.md`](duels.md) | Which two tracks to ask about next? |
| [`time-and-people.md`](time-and-people.md) | What when tastes move, when several people rank, when albums must be compared? |
| [`final.md`](final.md) | Which tracks of all one's rankings meet in the final, and for how many duels? |
| [`compatibility.md`](compatibility.md) | How close are the tastes of two people, and which songs say it best? |
| [`vectors.md`](vectors.md) | Among very many people, who has the closest taste, and is mine rare? |
| [`doubt.md`](doubt.md) | How sure is a ranking, and how to say it? |
| [`everyone.md`](everyone.md) | How to read the rankings of many people as the taste of everyone? |
| [`building.md`](building.md) | What does it cost to run, and what is stored? |

The same content, to look at and play with: [four pages with interactive figures](pages/1-overview.html), to open in a
browser from a copy of the repository. They are generated from these documents, which stay the source: after a change
here, run `python3 docs/ranking/pages/source/build.py`.

## What the studies come down to

1. **How answers are read matters more than which duels are asked.** On the same duels, readings differ by up to 10
   points of pairs in the right order; four sensible ways of choosing duels stay within half a point.
2. **The order is easy, the scale is hard.** Every serious reading orders tracks within about two points of the
   others. Saying *by how much* one is preferred separates them by a factor of two or more.
3. **The only way to speed up the very start is to ask for more than a win or a loss.** Before 25 answers on 50
   tracks, all readings are equal. A "much better" answer pays at once.
4. **Settings should be learned, not decreed.** The spread of a playlist, what "much better" means for someone, the
   gap between one member and the group: each is fitted on the answers, and each guess that was fixed by hand was
   wrong for somebody.
5. **Doubt is as useful as the rating.** It tells which pairs are settled, lets an old rating move again, weighs the
   members of a group and tells a real standout from luck.
6. **Duels are the facts, ratings are readings of them.** As long as every duel is kept with its author, its date and
   its conditions, any rating can be computed again, with a better method.

## The recommended system

**Read** — Bradley-Terry, refitted on the duels of the current period ([why](ratings.md)).

- Each rating is held near its starting point by a heavy-tailed law (Student, 4 degrees of freedom), so that a
  favourite keeps its lead.
- The spread of the playlist is fitted with the ratings, held near 300 points by the weight of 5 tracks.
- Four answers always available, "better" and "much better" on each side, read as intervals of the gap felt. The
  threshold of "much better" is fitted per person, held near 400 points while there are few answers
  ([why no limit](answers.md#should-strong-choices-be-limited)).
- A draw is read as a gap under a margin, fitted per person from their share of draws
  ([why](answers.md#draws)). "I do not know this track" is stored and not counted.
- Every rating comes with its doubt. Two tracks are settled when their gap exceeds `2 √(σᵢ² + σⱼ²)`; otherwise they
  are tied for now.

**Choose** — balanced duels, with the favourites kept in sight ([why](duels.md)).

- The track that has played least meets the closest rating. Each past meeting of a pair, over the whole history,
  counts as 100 points of gap.
- The best fifth plays 1.5 times as often as the others.
- The side is drawn at random, and so are exact ties.

**Follow** — periods of a year ([why](time-and-people.md#tastes-that-move)).

- The ratings of a period are the starting points of the next one, and its duels are put away, not deleted.
- The doubt on a starting point grows by about 30 points a month, and never beyond the starting doubt.
- No minimum step, no down-weighting of old answers.

**Share** — one voice per person ([why](time-and-people.md#several-people-one-ranking)).

- Each person has their own rating of each track around a common one; the distance between them is fitted. The rating
  of the group is the mean of the personal ones.

**Serve** — a local update per answer, a full refit per round ([why](building.md)).

- An answer refits its two tracks. Once per round (one duel per track), every track is refitted from one count per
  pair and kind of answer.
- One call stores the answer and returns the next duel.

What the first sort gives with all of "read", "choose" and "serve" at once, for a listener as hesitant as the model
assumes, on 50 tracks:

| Duels per track | Close tastes: pairs in order | Distance to the true ratings | Marked tastes: pairs in order | Distance |
| --- | --- | --- | --- | --- |
| 2 (50 answers) | 70.5% | 158 | 79.2% | 424 |
| 10 (250 answers) | 84.2% | 104 | 93.3% | 171 |
| 20 (500 answers) | 88.5% | 74 | 95.5% | 106 |

Giving the same rating to everybody would score 50%, with a distance of 195 points for close tastes and 520 for
marked ones. The words are defined in [`method.md`](method.md).

The application adds [rules of its own](../ranking-rules.md#dose): two duels per track and one meeting per pair in a session,
never three duels in a row, one duel in four at random. Played with its real code on 100 playlists
(`simulations.application`), they cost about one point of order at the very start, and bring the ratings a little closer to the truth
later on, since random pairs measure the far gaps too:

| Duels per track | Close tastes: pairs in order | Distance | Marked tastes: pairs in order | Distance |
| --- | --- | --- | --- | --- |
| 2 (50 answers) | 70.2% | 160 | 78.1% | 424 |
| 10 (250 answers) | 84.0% | 100 | 92.9% | 155 |
| 20 (500 answers) | 88.3% | 74 | 95.3% | 98 |

### What each record is worth

The [records](../ranking-rules.md#records) of the application, on an album of 12 tracks (`simulations.application`'s code, 120
playlists). The duels are counted per track on average; the rule asks them of every track, so a real record comes a little later and is
worth a little more.

| Record | Duels per track | Answers | Close tastes: pairs in order | Distance | Marked tastes: pairs in order | Distance |
| --- | --- | --- | --- | --- | --- | --- |
| Gold | 5 | 30 | 80% | 122 | 91% | 247 |
| Platinum | 10 | 60 | 85% | 96 | 94% | 158 |
| Diamond | 20 | 120 | 89% | 67 | 96% | 101 |
| None beyond | 40 | 240 | 92% | 49 | 97% | 67 |

From gold to diamond, the order gains little and the distance to the real ratings is about halved. Beyond, twice as many
answers bring one to three points of order: no record rewards them.

## Register of decisions

"Retained" means recommended by the studies, then built, except the piles, the far duels, the general ranking and what its line says is not.

| Question | Retained | Not retained, and why |
| --- | --- | --- |
| Reading | Bradley-Terry on the history | Constant-step Elo: squeezed scale and permanent noise. Tournament tables, Rank Centrality: ignore opponents or lose the scale. Full Bayesian: same results, far heavier. |
| Fallback without history | Elo whose step shrinks, `K ≈ 870 / (m + 1.7)` | It cannot learn the spread, nor read strong choices safely. |
| Spread of the prior | Fitted | Fixed at 300 points: wrong scale for anyone who is not average. Cross-validation: biased by the adaptive choice of duels. |
| Shape of the prior | Heavy tail | Normal law: shaves the lead of a standout. Imaginary duels against an average track: no better. |
| Strong choice | Interval with a fitted threshold | Counted as two duels: does not say what the answer means. Fixed threshold: fails with a generous listener. |
| Amount of strong choices | No limit | Rates and stocks: they only protect a reading with a fixed threshold. |
| First sort by piles | Option for long playlists, after a test with real people | As a default: everything rests on how reliable a tap is. |
| Choice of duels | Balanced | Sorting algorithms, random pairs: slower. Most informative duel: every pair to examine, extremes neglected. Closest pair of the playlist: lone tracks stop playing. |
| Favourites | Best fifth × 1.5 | × 2: costs more and ranks no better. |
| Duels far apart | Later, for the scale | At the start: they delay the order. |
| Moving tastes | Yearly periods and a doubt that grows | Constant step: more noise than reactivity. Floors on the step: no effect before 35 to 85 duels per track. Half-life of answers: squeezes the scale even when nothing moves. |
| Groups | Personal rating around a common one | Mean of separate Elo ratings, pull to the start per person, capped weights, one fit for all. Lino had first retained capped weights, then chose one voice per person. |
| Album of everyone | Meta-analysis of the rankings | Mean place: ignores the gaps. Mean of the ratings or of the chances: squash them. All the duels at once: a second per visit, and too sure when people differ. |
| Standout | Lead and rarity, computed when displayed | "Two standard deviations above the mean": only measures the size of the playlist. |
| Saying the doubt | Margin in points, shown to those who ask, without promising 95%. Lino chose to keep it. | Range of places, share of the order that is right: more reliable in the simulations. |
| Pairs that come back | Count for less, as much as the person repeats their answers; not built, to be decided | In full: too sure on a short album. |
| Biases | Make them measurable | Correcting them by calculation before knowing their size. |
| General ranking | Only between albums that duels link | Comparing unlinked albums: the level is not measured at all. |

Conclusions that changed along the way, so that nobody takes an older artefact for the latest word:

- A stock of strong choices was first recommended; without a limit the result is as good or better for every
  realistic listener. Nothing about their availability needs to be stored any more.
- A full refit after every answer became a local update plus one refit per round, for the same ratings within a few
  points.
- A heavy tail was first dismissed because it does not help *find the scale* of a playlist. That is still true; it
  is retained because it keeps *the lead of one track*.
- Storing a doubt per track brings nothing over deriving it from the number of duels *during a first sort*. It
  becomes necessary with time, groups and standouts.
- Three piles were first seen as the fastest start. They still are if a tap is as reliable as a duel, which nobody
  has measured.

## What is still open

Experiments on simulated listeners, none of them run:

- the whole system at once over several years: periods have only been played with a plain fitted spread, balanced
  duels and a full refit per answer, by one person;
- an album ranked by thousands of occasional listeners and a few diligent ones;
- moving tastes for a listener with marked tastes;
- tracks added to a playlist already ranked;
- far duels introduced after the first rounds only;
- choosing between three tracks or more at once, and starting from a free hint such as play counts.

Measures that only real accounts can give:

- how fast tastes move, by asking again a few old pairs: it sets how fast the doubt grows;
- how reliable a tap into a pile is, compared with a duel;
- the size of the first-heard and side effects;
- which reading predicts best the answers it has not seen. This is the final judge between all the candidates.

Product choices:

- how strict the balance between members of a group should be (the fitted distance, or a larger one);
- whether someone new to an album starts from the common rating or from a blank page.
