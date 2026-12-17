# Compatibility

How close are the tastes of two people, and which songs say it best? The rules in force are in
[`social-rules.md`](../social-rules.md#compatibility), the code in `backend/app/services/compatibility_service.py`, the simulations in
`backend/simulations/compatibility.py`: 600 pairs of people for each column, whose tastes are linked more or less (correlation of 0.3
on average, 0.35 of spread), duels chosen and read as in the app.

## An opinion is not a place

The 4th and the 8th of an album can be almost equal, or a world apart. So what someone thinks of a track is its distance from the mean
of their own ranking, in standard deviations:

`love = (rating − mean) / √(variance of the ratings + mean of the doubts²)`

- The mean and the spread take away what is personal in the scale: someone who answers "much better" all the time has ratings further
  apart, not stronger opinions.
- The doubts belong to the spread. Ratings start together and part with the duels: without them, an album barely ranked would give
  opinions as strong as one ranked for weeks.
- Only the tracks that both ranked count, at least five for each list.

## The score

1. **Likeness**: the sum of `my love × their love` over the tracks. What both love, or both leave, adds; what divides them subtracts;
   what both find ordinary counts for almost nothing. A pair of tracks in the middle of the ranking no longer weighs as much as the
   favourite.
2. **Weight**: the number of tracks, less one, times the part of each taste that the duels have shown. A long playlist weighs more than
   a short album because it teaches more, and a list barely ranked weighs little. Likeness / weight is the correlation of the
   tastes themselves, freed from the noise of the ratings.
3. **Caution**: before any comparison, the tastes are taken as unrelated, as firmly as 3 well rated tracks would show. A few songs
   in the same order by luck stay near 50%.
4. **Percentage**: `½ + arcsin(correlation) / π`, the chance that both prefer the same of two songs taken at random. 50% is no link
   at all, and it is said in one sentence: "in 10 duels, you would pick the same song 7 times".

Distance to the true figure, in points of percentage:

| | One album, barely ranked | One album | Three albums | Ten albums | A playlist of 50 |
| --- | --- | --- | --- | --- | --- |
| Pairs in the same order, as before | 13.4 | 11.3 | 7.8 | 5.3 | 6.5 |
| Opinions, no caution | 21.1 | 13.5 | 7.6 | 4.1 | 6.2 |
| **Opinions, caution of 3 tracks** | 12.5 | 9.8 | 6.9 | 3.8 | 5.7 |
| Opinions, caution of 6 | 12.6 | 10.3 | 7.4 | 3.8 | 5.9 |
| Opinions, caution of 10 | 13.2 | 11.2 | 8.2 | 4.2 | 6.6 |

The former reading stops improving: doubtful ratings put pairs in the wrong order, and pull everyone towards 50% however much they rank.

**What this cannot do.** With one album in common, the figure is still about 10 points away from the truth. The app calls it an early guess
until the weight reaches 18 tracks. The score of each album starts from the score of all of them, for the same reason.

## The songs

A song is shown for what is *sure*, with one standard deviation of doubt taken away:

- **both love**, or both leave: the opinion of the less convinced one, beyond 0.25;
- **divides**: above the ordinary for one and under it for the other, with a gap beyond 0.5 once the doubts of both are taken away.

What is true of the first three songs shown, in standard deviations, and how many there are for each pair of people:

| | One album, barely ranked | One album | Three albums | Ten albums | A playlist of 50 |
| --- | --- | --- | --- | --- | --- |
| Both love: top quarter of both, as before | 0.67, 1.0 | 0.87, 1.1 | 0.91, 2.5 | 1.08, 3.0 | 1.04, 2.7 |
| **Both love: opinions** | 1.07, 0.2 | 1.00, 0.7 | 1.07, 1.9 | 1.19, 2.9 | 1.16, 2.2 |
| Divides: half of the ranking apart, as before | 1.38, 2.2 | 1.62, 2.1 | 1.82, 2.9 | 2.03, 3.0 | 1.97, 2.9 |
| **Divides: opinions** | 1.71, 1.0 | 1.67, 2.0 | 1.97, 2.8 | 2.23, 3.0 | 2.04, 2.9 |

The songs are better chosen everywhere. The price is at the very start, where there is sometimes none to show: nothing is known yet.
