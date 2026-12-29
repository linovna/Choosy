# Tastes as vectors

Among very many people, who has the closest taste to mine, and is mine rare or common? The [compatibility](compatibility.md) judges two
people well, but comparing everyone with everyone is out of reach, and it says nothing of two people without any music in
common. The code is in `backend/app/services/taste_model.py` (the vectors), `taste_map.py` (the map) and `taste_space_service.py` (the database);
the simulations in `backend/simulations/vectors.py`, `vector_index.py` and `vector_map.py`.

Everything below was measured on made-up people: families of tastes of unequal sizes, who rank a few albums near their taste,
with the noise of a few duels. Real tastes may be less tidy; the order between the methods is what to keep.

## From rankings to a vector

1. **The table.** One line per person, one column per track, and in each cell the [opinion](compatibility.md#an-opinion-is-not-a-place), in standard
   deviations. Almost every cell is empty.
2. **The factorization.** The table is replaced by 32 numbers per person and 32 per track, whose product gives it back as well as
   possible. Tracks loved by the same people end up close, then people who love close tracks, even different ones.
3. **The solution.** With the tracks fixed, the best vector of each person is the solution of a small system of 32 equations, and the
   other way round. Ten turns are enough (alternating least squares). A track nobody asked about counts as "unknown", fifty times less than an
   opinion; a trick of calculation makes all of these cost as much as one small table, whatever their number.
4. **The shape.** Two people can be close because they *know* the same music. A last change of axes keeps only what sets apart the songs of
   a same ranking: the angle between two vectors is then the link between their opinions, which is what the compatibility measures.

Only the direction is kept: all vectors have length 1, and the closeness of two people is the product of their vectors.

**Between two learnings**, someone who plays is placed again by solving their own system, in a few milliseconds. Learning itself is done once a
day. Vectors of two learnings cannot be compared, so all are replaced at once.

## Finding the closest people

Two steps, as in most recommendation systems: the vectors *find* 60 people among everyone, the compatibility *judges* them. Link between the true taste of someone and
those of the four people shown, in % (100: the same taste):

| | 200 people | 1,000 | 3,000 | 10,000 |
| --- | --- | --- | --- | --- |
| Anyone | 2 | 2 | 2 | 1 |
| The 60 with the most music in common, then the score (before) | 32.3 | 40.4 | 42.2 | 44.2 |
| **The 60 closest vectors, then the score** | 33.4 | 42.8 | 44.5 | 46.6 |
| Everyone, then the score | 32.1 | 39.9 | 40.0 | 41.6 |
| The closest vectors, without the score | 30.4 | 41.7 | 43.3 | 45.6 |
| The same, only among people without any music in common | 23.3 | 37.4 | 38.8 | 42.6 |
| The best possible | 60 | 70 | 75 | 80 |

- The vectors are better than the music in common everywhere, by one to three points: a real gain, not a revolution.
- Comparing everyone does *worse* than comparing 60 people chosen well: among thousands, a few get a high score by luck.
- Without any music in common, the vectors still find close tastes. From 1,000 people these are as close as a compatibility of 60%, so they are suggested,
  without a percentage, after the others.

## The index

PostgreSQL finds the closest vectors with the extension pgvector and an HNSW index: a graph where each person is linked to a few close ones, walked from neighbour to neighbour.
Sixty closest people, on one computer (`simulations.vector_index`):

| People | Reading everyone | With the index | Found by the index | Time to build | Size |
| --- | --- | --- | --- | --- | --- |
| 10,000 | 1.3 ms | 0.8 ms | 99.7% | 1 s | 4 MB |
| 100,000 | 8.5 ms | 0.8 ms | 98.8% | 4 s | 41 MB |
| 1,000,000 | 46 ms, on several cores | 5.4 ms | 93.1% | 82 s | 414 MB |

The index exists from the start and follows every change by itself. At each search, PostgreSQL compares what reading everyone and using the index would
cost, and takes the cheaper: in a test, it changed over between 3,000 and 4,000 people. Nothing has to be switched on. Under 100,000 people, the gain is
under 10 ms, which nobody feels. The index misses a few neighbours, which does not matter here: the score judges afterwards.

## Niche or mainstream

The share of people who have my taste, then how many people have a smaller share than that. Two people "share a taste" when they are among the 15% closest
pairs. That part was chosen among 5 to 30%, for it stays right at every size; a fixed angle does not: the fewer people, the closer everyone looks.

Agreement of the order obtained with the true one, for people with three albums or more: 68% with 200 people, 77 to 85% from 1,000. With fewer
albums it is 61 to 75%, and the page calls it an early guess.

I am measured against 1,000 people drawn by lot, not against everyone: the cost is the same with a million people, and the share right within
about a point.

## The map

32 dimensions do not fit on a screen. t-SNE gives each person a place so that their closest neighbours stay the closest. The axes mean nothing, and
neither does the distance between two far groups.

**Who is close.** The vectors see all that someone ranks, but from afar; the [compatibility](compatibility.md) looks closely, but only at the music in common, often
an album or two. The map uses both: the compatibility, which starts from what the vectors expect instead of from "no link known". The vectors count as
much as 40 shared tracks without any doubt. From 20 to 80, the result is nearly the same.

**Everyone is drawn.** The first version drew 1,000 people, and placed the others between those they resembled: halfway from two groups, they were next to people who had
nothing to do with them. Now only close people attract each other, and the push of all the others is read on a grid, by a Fourier transform: the time grows
as the number of people, not as its square.

True link with the 20 people around on the map, in % (100: the same taste; `simulations.vector_map`):

| | 1,500 people | 10,000 |
| --- | --- | --- |
| Anyone | 2.9 | 2.7 |
| 1,000 people drawn, the others placed on it (before) | 38.4 | 39.7 |
| Everyone drawn, from the vectors | 39.1 | 40.7 |
| **Everyone drawn, from both** | 39.5 | 41.4 |
| Without a map: the 20 closest vectors | 40.7 | 44.4 |

The last line is what a flat map cannot reach: someone close to two far groups is drawn in one of them. So a friend with a high compatibility can still be far
away, and a neighbour can have a low one, above all with little music in common. The percentage is the one to believe about two people.

**From one day to the next**, the map is drawn again in full, but starts from the places of the day before: as true as a new one, and the large groups stay where they were.
Someone new, or whose taste has changed, takes place where most of those they resemble are.

**Sent in parts**, like the map of a country. The page first receives how many people are in each cell of a grid, enough for the regions, the cloud and the
relief. The dots come by levels: 4,000 people drawn by lot, then four times as many on each level, in squares half as wide, asked for only around what is looked
at. So everyone has a dot, and a page never receives more than a few thousand at once. The map is the same for all, but not the names: they depend on
who may see whom, so a square is answered for one person and kept by their browser only.

The artists written on it are those whose listeners are many and close together. At least ten people must rank one, for its name not to point at anybody.
Up to 150 are sent, the most telling first: the page shows those that have room, and more when one comes closer.

The regions are the hills of the crowd, found by the page itself (`frontend/src/lib/taste-terrain.ts`): water poured on the map runs down from each top. Two hills
are one when the pass between them is nearly as high as the lower one, or when chance alone could have dug it: with few people, a dip means nothing. So a
colour says where people gather on the map, not which genre they like. Near a border, two people of different colours can be closer than two of the same.

**How many regions** depends on the crowd only: nobody chooses it, and there is no maximum. A region has at least 1% of the people. Methods compared on 30 maps of
1,500 and 4,000 made-up people, in 1 to 24 families of unequal sizes, that were not used for the settings. "Families": how well the regions give back
the true ones, "stable": how much they stay the same without one person in five, 100 being perfect for both.

| | Families | Stable | Regions for 1, 6, 16 families, 4,000 people |
| --- | --- | --- | --- |
| Hills, 8 at most (before) | 53 | 85 | 1, 6, 8 |
| **Hills, seen from closer, without a maximum, where a pass must be sure** | 54 | 87 | 7, 7, 12 |
| Leiden, communities among the closest vectors | 53 | 74 | 4, 6, 7 |
| Mean shift | 51 | 74 | 5, 6, 8 |
| Mixture of Gaussians, their number by BIC | 49 | 72 | 3, 10, 13 |
| HDBSCAN | 44 | 74 | 3, 4, 10 |

- In a first round, k-means with the silhouette (it cuts long crowds in two, and finds few) and DBSCAN (one density for the whole map) were behind the hills too.
- Leiden sees all 32 dimensions, but its groups are mixed on the map: one neighbour in eight has another colour.
- The hills are not perfect: the smallest families are lost in the large ones, and a crowd with a single taste is still cut in a few regions when it is large.

## Settings

| | Value | Why |
| --- | --- | --- |
| Dimensions | 32 | 16 to 48 do as well; 64 starts learning the noise |
| Caution | 15 | The vectors are held near zero: 4 believes luck, 40 makes everyone alike |
| Least number of people | 200 | Below, everyone looks alike |

## Cost and limits

- Drawing the map was by far the longest part, so its steps are [written in Rust](../../backend/native/README.md). Once the neighbours are known, for 1,500, 10,000 and 50,000 people:
  0.2, 0.6 and 3.5 seconds, instead of 5, 38 and 198 with NumPy, for a map as true.
- Who is close to whom is [in Rust](../../backend/native/README.md) too, one person at a time: learning 1,000 people takes 0.2 GB of memory instead of 2.7,
  and 10,000 people 0.7 GB instead of 2.9, in 71 seconds on two cores.
- The vectors themselves are [in Rust](../../backend/native/README.md) since 2026-12-29, and the same to four decimals. For 1,000, 5,000 and 15,000 people with
  100 opinions each, on two cores: 0.2, 0.8 and 2.4 seconds, instead of 0.9, 2.5 and 6.2 with NumPy.
- There is no scheduler, so the first visitor of the day waits for the learning, up to 2,000 people. Beyond, it stops renewing itself:
  `python -m scripts.learn_tastes` must be scheduled.
- With 50,000 people, the map then answers in 35 ms and a square of dots in 50 ms at most, on one computer.
- All the rankings are read in memory. Towards a hundred thousand people, learning needs its own machine; answering does not.
