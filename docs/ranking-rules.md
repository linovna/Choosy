# Ranking rules

The rules of the ranking. They are implemented as pure functions in `backend/app/services/rating_service.py` and
`matchmaking_service.py`, and joined to the database in `matchup_service.py`; the numbers are the constants of
`rating_service.py` and `backend/app/core/ranking.py`.

Why these rules, what they give and what was rejected: the [ranking research](ranking/README.md).

## Answers

| Answer | What it says |
|---|---|
| Better | This track is above the other. |
| Much better | It is far above. How far is learned for each person, from their answers. |
| Can't choose | They are worth about the same: the two ratings come closer, and it counts as a duel. |
| Skip | "I don't know one of them". Nothing changes and it counts nowhere, but both tracks stay away for ten duels (`SKIP_REST`), since nothing tells which one it is. |

## Ratings

- Each track has a rating per playlist. All tracks start at 800, and 400 points ahead is ten wins for one loss, as in Elo.
- The ratings are those that best explain **all the duels at once**: their order does not matter. Nothing depends on
  the last duel more than on the first one.
- A pair that comes back counts a little less each time: someone who always gives the same answer to the same pair teaches nothing new by
  giving it again. [How much less](ranking/doubt.md#a-pair-that-comes-back) is learned for each person and playlist, from 0 to a mere repeat.
- How far apart the ratings spread is learned for each playlist.
- An answer moves its two tracks at once: by a hundred points or two at first, then less and less. The other tracks follow once per round (one duel per track on average), so
  a track can move a little without having played. The track just preferred never goes down before that.
- Each rating has a **margin**, which shrinks with the duels. With ordinary tastes the real rating is within it a little over nine times out of ten. It is
  not a guarantee: [less often](ranking/doubt.md#is-the-margin-true) with marked tastes. Whoever wants it
  shown turns it on in the settings.
- The duels of a track taken out still count for the ratings of the others.

### Tied for now

Ties are the exception. Two tracks are tied when their gap is under a twentieth of their joint doubt (`TIED_WITHIN`): the ratings are nearly the
same, and their order is a toss-up. They are **settled** when it is over twice that doubt: the order is then almost sure. In between, it
is more or less likely, and only the margin says so.

The closest tracks are put together first, then the groups that they make, as long as all the tracks of a group are tied with
each other. So a list is cut where its gaps are wide: a track is not grouped with a far one and apart from a close one.
[Why](ranking/ratings.md#the-doubt-and-what-may-be-claimed).

### A favourite that stands out

When the first track is as far ahead as less than one ordinary ranking in twenty (`STANDOUT_BELOW`), the page says so,
with its lead and how rare it is. It waits until every track is placed.

### Several people

**One voice per person**: each one has a rating of their own for each track, around a common one, and the ranking
shows the mean. Someone who plays ten times more does not weigh ten times more, and a newcomer moves the ranking little
by little. Every rating moves at each answer.

This is how the [ranking that friends make together](social-rules.md#the-ranking-friends-make-together) and that of a [group](social-rules.md#groups) are computed, from all the duels each one played in their own
ranking (`services/together_service.py`). Nothing is stored. Its chart computes it again at sixty moments at most: 0.2 s for twenty friends who played 150 duels each on thirty songs.

### Over the years

Tastes move. A year after the first duel of a period, the next answer opens another one (`PERIOD`): the ratings become
starting points, less and less sure as the months pass, and the duels played are put away. They are kept, but no
longer weigh on the ratings.

## Common ranking of an album

What everyone thinks of the tracks of an album, computed each time it is read (`backend/app/services/common_ranking.py`).

- The score of a track is how often someone taken at random prefers it to another track of the album. 50% is as often as
  not. It follows the gaps, not only the places: a track far ahead scores more than one that is first by a hair. The app
  shows it out of ten, as a popularity. An average track of any album is at 5, so a low mark is not a bad track.
- **10 and 0 can be reached**: there is always someone to prefer another track, so 96% counts as always (`AS_GOOD_AS_ALWAYS`) and 4% as
  never. The marks between are spread evenly: 50% is 5, 75% is 7.7. Both ends must stay an exception, at most about one album in a hundred.
- Each ranking is a measure of the common taste. A precise one weighs more than one barely started, with a ceiling: nobody
  weighs like a crowd, however many duels they played. The more people differ, the closer to 50% the scores are. Why, and
  what else was tried: [the study](ranking/everyone.md).
- Tracks that the rankings do not separate yet are [tied for now](#tied-for-now), as in anyone's ranking.
- **The favourites of everyone** are the first tracks that stand out together from all the others: one, two, three
  (`MOST_FAVOURITES`), or none, once every track has a score. Each is compared with those below it only, since two favourites side
  by side would hide each other. The group ends where the lead is the rarest, under `FAVOURITES_BELOW`, and only between two
  [settled](#tied-for-now) tracks. It is less strict than [a favourite that stands out](#a-favourite-that-stands-out). They are at most `FAVOURITES_SHARE` of the album.
- A ranking counts from the moment it has a podium (`PODIUM_FROM`), and in it the tracks with enough duels
  (`COMPARABLE_FROM`).
- A track has no score below `MIN_PEOPLE_FOR_COMMON_SCORES` people, a setting of the [environment](../.env.example).
- It compares the tracks of one album, never two albums: no duel links them.
- Whose rankings count is in the [social rules](social-rules.md#common-ranking-of-an-album).

## The mix

Duels drawn from everything one ranks (`services/mix_service.py`). Its goal is
comfort: what one plays these days, moving towards its next record, without hearing the same one for long.

- **Both tracks of a duel come from the same ranking**, chosen [as usual](#matchmaking), and the answer counts there as any
  other. No duel crosses two rankings: no rating would know what to do with it.
- The ranking changes at each duel, drawn at random. Its chances are the best when one played it lately, and better still when its
  next record is close. One left alone keeps a few.
- The more rankings the session has met, the more the mix goes back to them (`MIX_VARIETY`): about eleven in thirty duels,
  so that each moves forward. The same one never comes twice in a row, waits a few duels to fully count again, and steps
  back as its [dose](#dose) runs out. The artist just heard seldom comes next (`MIX_SAME_ARTIST`).
- One never started comes now and then (`MIX_NEW_CHANCE`), and as much as the others with fewer than four rankings under way.
- Three other kinds keep to a part of the rankings. Each ranking has a score from 0 to 1 for each kind, and is one of it from a given score on (`STANDS_OUT`):
  - **close to a record**: a half at 15 duels from it, and one of them from a third on, 30 duels: what one mix may win;
  - **forgotten**, from a half on: a half once this person has been away from it for `MIX_FORGOTTEN_VISITS` times the usual time between two days they play,
    and never sooner than 5 days nor later than 60. Their rhythm is the median of their last days played, so a long break does not change it;
  - **new**, until it reaches 0: 1 without a duel, 0 once its songs have played one each on average. So 10 duels leave a playlist of 200 songs new, not an album of 8.
    One just added has better chances.
- What is new counts less as close or forgotten, and what is forgotten is not new. In every kind, the chances follow the cube
  of the score: the accent is on the first ones.
- With these scores, simulated people who come from once a week to every day have at least two mixes on nine visits in ten or more after a week, unless they rank next to nothing new; asking for a half
  everywhere, a third to a half of their visits of the first month had only the first one.
- A kind exists with two rankings. With nothing but new music, the first mix is enough. What is played in the session changes neither what is new nor
  what is forgotten. When the records of a mix are won on the way, it goes on with the next closest ones.
- The apps ask which mixes there are, and which covers show them (`GET /suggestions`): the rules are only on the server.
- The next duel is found while one listens to this one: it comes from another ranking, whatever the answer. The phone has
  [several ready](#duels-ready-ahead).
- What was played comes from the saved duels, as for a dose: a session ends with an hour without any, in any ranking.

## Archived rankings

A ranking that one is done with for now can be **archived**, from its menu. Nothing suggests it any more: neither the mix, the final, the next duel
and the rings of Home, the duel that divides, what comes after a dose, the notices of the phone nor its widget.

- It loses nothing: it opens, is ranked and counts for others as before, and playing it does not take it out of the archive. Its records stay.
- Its songs leave the [final](#the-final), hence the favourites of the profile, and come back as they were with it.
- Others see it as before: archiving is about what is suggested to me, [hiding](social-rules.md#who-sees-a-profile) about who sees it. What is
  "put away" is music that I do not have, and that is no longer proposed.
- It is archived from its own menu or from its line in Music, where it then only shows under the filter "Archived", or when it is looked for by its name. "Start over" takes it out.

## The duel that divides

Once a day, Home asks the duel of one of my rankings that divides people most (`division_service.py`, `home_service.py`):

- **Two camps**: the friends who placed both songs and clearly prefer one, their gap being larger than their [doubts](#ratings) together. At least one friend on each side. The smaller camp as large as
  possible comes first, then two camps as equal as possible, then the duel I hesitate most about.
- **Still useful**: neither a duel that I played in the last seven days (`RESTS`), nor one that my ranking has already settled.
- **Without friends to divide, everyone**: on an album, with at least twenty people who clearly prefer one of the two (`ENOUGH_PEOPLE`) and 45% of them on the smaller side (`EVEN_FROM`). Else there is none.
- The five best take turns, day after day. The choice of the day is kept, so that it is the same after a reload and on every device.

My answer is an ordinary one: it goes to the ranking, and is undone, as any other.

## The album of the week

Home shows one album from Monday to Sunday, the same for everyone (`featured_choice.py`): a well-known one, by a well-known artist, that makes most people want to play.

- **Which ones**: the 100 most popular of the albums proposed at first (`MOST`, `shared/src/first-albums.ts`), by artists with a million fans on Deezer at least (`ARTIST_FANS`). The fans of the album and those of
  the artist count as much. An album of more than twenty songs is half as likely.
- **By lot, the more popular the more often**, with the same result each time it is drawn: the next ones are known ahead.
- **Without repeating**: an artist rests for 14 weeks (`ARTIST_RESTS`), an album for a year (`MUSIC_RESTS`). A style that was there one or two weeks before or after is four times less likely.
- **An administrator may plan it**, up to ten weeks ahead, with any album of Deezer. What is chosen around it takes it into account. They may also have another one drawn, by the same rules.
- **It is here before anyone sees it**: the first visit of a day takes from Deezer, once answered, what shows during the next days (`READY`), and so does a new version of the site, or an administrator who changes it.

Popularity is measured now and then on Deezer, by `backend/scripts/popular_music.py`, and kept in `backend/app/assets/popular_music.json`: nobody waits for it.

## The song of the day

Home plays one song a day, the same for everyone. It is chosen as the [album of the week](#the-album-of-the-week) is, with days instead of weeks, and planned up to three weeks ahead, except that:

- only how much the **song** is listened to counts, whoever sings it, among the 400 best known: the only hit of an artist has its chance;
- a song that is there only because its album is well known is about three times less likely than a hit (`NOT_A_HIT`);
- a song rests for half a year.

It is kept from the first visit of the day on. Nobody may rank its album here yet.

With it comes one thing about me: the place that [a friend](social-rules.md#the-song-of-the-day) gives it, and mine, each once the ranking has a top three (`PODIUM_FROM`) and the song two duels. Without
either, one of my own first three songs of a ranking, by the same artist.

## The goal of the day

Ten duels a day (`GOAL`), and the days in a row when they were played. It asks nothing new: any duel counts, of a ranking, a mix, the final or the duel that divides, and it changes no rating. The rule is in
`backend/app/core/daily.py`, the same on every device, for a guest too, whose days follow them to their account.

- **A day is that of the person**: from midnight to midnight on the clock of the device that answers, wherever it is. Someone who flies west has a longer day; who loses one by flying east has it forgiven, as below.
- **An answer given without the network** counts for the day it was given, up to a week late (`LATEST`), even if it mends a streak. A clock that shows a day no place on Earth has is not followed.
- **Not counted**: a duel skipped, or taken back, from the day it was given to, even past midnight. The goal can then be to reach again. Deleting a ranking or starting it over takes nothing back.
- **One missed day is forgiven**, by itself, when no other was in the seven days before (`REST_EVERY`). It is not counted as a day. Two in a row, or a second one in the same week, end the streak.
- **What is kept**: how many duels each day, for as long as the account.
- **Today is never missing**: until it is over, the streak is what it was yesterday.

Ten is one round of an ordinary album: about two minutes, and half of what comes before a [pause](#dose) in a long playlist. More would make a chore of it, and tire the ears.

## The final

Ratings of two rankings are not on the same scale, and no duel links them: nothing says whether one's favourite of an album
goes before that of another. So the best tracks of all one's rankings meet in a final, with the same duels, and its first
five are the [favourites of the profile](social-rules.md#what-a-profile-shows). Which tracks enter and why these
figures: [the study](ranking/final.md).

- **Who enters**: the tracks least likely to be that far ahead of the rest of their ranking (`standout_chance`). A wide lead
  counts most, against the spread of the others and the doubt on the ratings. A long ranking helps, without deciding. At most
  `FINALISTS` tracks, `FINALISTS_PER_RANKING` of each ranking, and one version of a song.
- **From which rankings**: neither hidden nor [archived](#archived-rankings), and far enough to have a podium (`PODIUM_FROM`). The
  final opens with `MIN_FINALISTS` tracks, which takes three rankings.
- **Its end**: every finalist has played `FINAL_DUELS` duels of it. One can go on, to be more precise.
- **Challengers**: once it is over, a track that stands out more than a finalist takes its place and has to play its own
  duels. The first five only lose their place in a duel, and the profile keeps showing them meanwhile.
- The duels of the final change no other rating. Only they are saved: the rest is computed from them and from the rankings.
- A ranking that is hidden or deleted takes its tracks out of the final; they come back as they were.
- Before a final is over, the favourites are a guess: the track that stands out most in each ranking, then the second of each.

## Undo

Someone can undo their last duel in a playlist, then the one before, and so on. The duel
leaves the history and the ratings are computed again without it. They come back close to what they were, not always to
the point: in between, the other tracks may have been brought up to date. A duel put away with its period stays.

## Placement

A track is **provisional** during its first duels, then **stable**. This only serves the choice of the duels and the
progress shown.

## Records

A ranking earns a record once **every** track has played enough duels (`RECORDS`), whoever played them: gold when the placement is
over, then platinum, then diamond. Each one takes twice as many duels as the one before.

- The gold one says that the order is mostly right, but the ratings are still far from the real ones. The next ones say how much
  closer they came: [what each is worth](ranking/README.md#what-each-record-is-worth). Even a diamond does not mean a perfect ranking.
- **How many duels are left** is an estimate, since the next pairs depend on the answers. A duel counts for two tracks, but at the end it often opposes one that
  still needs duels to one that has enough, and counts for one only. With `missing` duels over all the tracks, about (`missing` + the smaller of `missing` and a third of the tracks) / 2 are left:
  in simulated rankings, within one duel or two of the truth, where `missing` / 2 said 2 when 3 or 4 were left, and up to 7.
- The track that played least decides. A track added to a playlist takes the record back, until it has caught up.
- A record stays when a [new year](#over-the-years) opens: the duels were played.

### Skins

Records can change their look, and so can the eyes of the app. Each skin of the records draws the three of them its own way, and is earned by a feat (`backend/app/core/skins.py`).

- Few feats only count duels or records. The others come from the music, the choices and the friends, if possible with a link to the
  drawing: the small one hides the large one for the eclipse, when a song beats a much stronger one.
- Almost none depends on the day or the hour: one plays when one likes. The owl, between 2 and 6 in the morning, is the exception, on
  the clock of the person, which the browser tells.
- A feat is told before it is done; what it gives shows only as an outline.
- A skin is earned for good, even if the record or the ranking behind it goes. A better record counts for the lower ones.
- The skin worn dresses all one's records. One record can wear another skin found, for everyone who sees it, until the choice is taken
  back.
- "One of each", worn instead of a skin, gives each record a different one among those found, for everyone who sees them. Each skin serves
  once before any comes back, and two neighbours on a profile differ. A record keeps its own for good: only a skin just found takes the
  place of a repeated one. One with a skin chosen for it keeps that one. It takes two skins to mix.
- The first skins come within the first album, so that everybody has a choice early. The last ones take months.
- The [eyes](brand/mascot.md#skins) have skins too, in the same file: few, and dear. They take hundreds of duels at least, and each asks for
  something different, so that no one way of playing gives them all.

## Matchmaking

Each duel should teach as much as possible, to reach a stable order in few duels:

1. **Provisional tracks first**, or they would delay the whole playlist.
2. **The track that played least**. The best fifth plays half as much again as the others, since their order matters most
   (`FAVOURITE_SHARE`, `FAVOURITE_BOOST`).
3. **Against the closest rating**: the result of an unbalanced duel is known in advance. Each past meeting of a pair, since the
   beginning, counts as 100 points more (`MEETING_COST`), so that it does not come back while there is better.

The side of each track is drawn, and so are exact ties: otherwise songs of one album would always meet first.

**One duel in four is a surprise** (`SURPRISE_CHANCE`): a random pair, whatever the priorities. Without it, a new album
would show each track exactly once before any comes back, which is long and predictable.

All this applies within the dose below, surprises included.

### Duels ready ahead

On the phone, a choice never waits for the network: the next duels are there before the last answers. They count as played for
the rules above and for the dose, and their songs do not come back at once (`to_rest`). Up to three ahead, the ranking
[loses nothing](ranking/duels.md#duels-chosen-before-the-last-answers). Each answer carries a key made by the phone, so that one sent
twice counts once.

## Dose

Ranking must not feel repetitive, above all with a short album. So each person ranks a playlist in doses:

- In one session, a track plays two duels at most, with the exception below, and a pair meets once. This comes before the priorities above.
- When every pair left would break that, the dose is done: the app suggests ranking something else.
- From 30 tracks (`LONG_PLAYLIST`), a dose would be too long: the app suggests it every 20 duels instead
  (`DUELS_BEFORE_PAUSE`), even if a dose ends in between. What was heard still counts after such a pause. A shorter
  playlist always reaches the end of its dose, and its first three places stand out at the first pause: when the last tracks of the
  dose cannot meet, one more duel completes it, where a track may play a
  third time or a pair meet again.
- The very first set of duels of someone stops after 6 (`FIRST_SET_DUELS`), whatever the ranking: they see at once that a set has an end and what it gives. It is the first one as long as
  none of their other rankings has that many duels. Whoever answers an [invitation](social-rules.md#inviting-by-link) is not concerned: they compare at the first pause, which takes more. This ranking does not rest
  afterwards, and going on ends its dose as usual.
- Whoever keeps going after the end of a dose gets another one, with the same limits again, and so on.
- A track may play two duels in a row, never three, unless the playlist is too short to avoid it.
- In a playlist where at least 80 % of the tracks are stable (`STABLE_SHARE`), a provisional track may go past its two duels against stable ones, up to the end of its placement: otherwise, a track
  added to a ranked playlist would wait for the whole dose. It comes after the tracks still in their dose, and the last
  duels are dearer: before the 4th and the 5th of the session, it must stay away for several duels, longer for the 5th
  (`WAIT_BEFORE_DUEL`). In a new or half-ranked playlist, the limit stays at two.
- A session is the duels of one person in one playlist without a break of more than an hour. Leaving the page does not
  end it.

A dose is about one duel per track: 12 for an album of 12 tracks.
