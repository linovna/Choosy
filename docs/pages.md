# UI specifications

What each page shows and does. The look is in [`design-system.md`](design-system.md); who may do or see what is in
[`social-rules.md`](social-rules.md). A button someone may not use is not shown.

What the [app](mobile-design.md) has, the site has too, in its own way, except what only a phone can do. What is still missing is in the
[to-do](todo.md#ce-que-lapp-a-et-pas-encore-le-site).

| Page | Path |
|---|---|
| Landing | `/`, signed out |
| Home | `/` |
| Your music | `/music` |
| Playlist | `/playlists/:id` |
| Duel | `/playlists/:id/duel` |
| Mix | `/mix` |
| Final | `/final` |
| Search | `/albums` |
| Album | `/albums/:id`, its id on Deezer; `/albums/:id/friends` |
| Friends | `/friends`, `/friends/add`, `/friends/groups`, `/friends/map` |
| Group | `/groups/:code`; `/groups/:code/rankings` for all its rankings, `/groups/:code/:kind/:id` for one of them; its link is `/g/:code`, signed in or not |
| Profile | `/u/:profile`, `/u/:profile/playlists`, `/u/:profile/albums` |
| Collection | `/collection`, `/collection/records` |
| Settings | `/settings`, from the account menu |
| Admin | `/admin` and its tabs, from the account menu of the [administrators](social-rules.md#administrators) |
| How it works | `/how-it-works`, signed in or not; the other tabs at `/how-it-works/maths` and `/how-it-works/tastes` |
| Privacy | `/privacy`, signed in or not: what is kept of people, who else is involved, how it ends |
| Invitation | `/i/:token`, signed in or not; `/i/:token/everyone` for all who answered |

Signed out, every other path leads to the landing page. On large screens, a side bar gives access to the
search, [all one's music](#your-music), the albums, the playlists, the friends, the collection, the import and the account; on small ones, a top bar, which leaves as the page goes down and comes back as soon
as it goes up. The account menu has the profile, the settings and signing out, and what the top bar has no room for: friends and
collection. A purple dot, never a number, says that [skins just won](#collection) wait in the collection: next to it and, on small screens, on the account button when nobody waits for me. A red dot, with a number from two on, says that someone waits for me: next to Home and to Friends on
large screens; on small ones, in one place, the account button, whose menu then begins with who answered me, and has a dot on Friends for the requests and for what friends ask me to rank.

In the side bar, the pages are written in white, larger than the music under them. One's music is recognised by its covers, which are large; the title is small and white, with the artist, or the
creator of a playlist, under it.

**Back finds a page as it was left**: at the same height, its rows where they were, with its search, its filters and its order (`frontend/src/components/places.tsx`). So does an arrow, or any link that leads up to the page
one comes from. What one chooses in a page goes in its address, or it would be lost.

Space is for the sound on every page: pressed, it pauses the preview being heard, or brings it back; held, it plays at twice the
speed. It never presses a button, whatever has the focus, nor scrolls the page: Enter presses a button. Only a text field keeps it.

On every page, **the cover of one's music starts a duel, and the text next to it opens its ranking**: on the cards, the lines, the side bar
and the suggestions at the end of a dose.

- With the mouse, the cover darkens and shows the two cards of the duels. A phone has no hover: there, all the text is the way to the
  ranking, as large as a finger needs, and the title at the top of a duel leads there too, for who touched a cover by mistake.
- An album one does not have: its cover imports it and opens its first duel, its text opens the [ranking of everyone](#album-by-everyone).
  When nobody ranks it yet, there is nothing to open, and the text starts it too.
- Someone else's music is only to look at: the cover opens the ranking, like the text.

The logo is on every page, and its eyes are alive: see the mascot in [`design-system.md`](design-system.md). Now and then,
tiny eyes also turn up by surprise over a cover or a button ([visits](brand/mascot.md#visits)).

## Landing

Creating an account is the main action. The page fills the window exactly, whatever the height left
by the browser bars; it only scrolls when zoomed in a lot.

- Three equal columns with the same margins: two covers facing each other up to the edges of the window, then the
  account. The covers bring all the colour: no halo, no panel. Each carries half of the question and its song.
- The question is level with the main button, the songs with "Try it without an account". Both buttons have the same
  width and are centred.
- Under the mouse, or the keyboard focus, a cover starts taking the room of the other, which darkens a little: it is
  about to be chosen.
- A click on a cover answers, from the very first moment and as often as wanted. The winner widens and goes up, the loser
  goes down, and another pair takes their places at once: the song that has waited the longest, against another drawn at random, on either side. The next cover
  arrives as wide as the winner, then gives the room back. The hover waits for the pointer to move again: a pointer that
  stays still has not chosen anything in the new pair. No cover is ever enlarged beyond what the hover does. A
  click that comes during the change is kept, and hurries it. The winner climbs in the ranking of the five songs. With
  "reduce motion", the new pair only fades in. Nothing is saved.
- Until the visitor comes near the covers or opens a form, two duels play by themselves; none with "reduce motion".
- The songs are well-known ones, chosen by hand for their covers, and framed so that no printed word is cut
  (`frontend/src/lib/sample-duels.ts`).
- Account column: what the app does, then the ranking of the five songs, then a single main button, "Sign up". The ranking
  is a list on large screens, a row of covers on small ones; it leaves its space to the forms when the window is low.
- Signing up asks one thing at a time above that button, which does not move on large screens: email, password,
  name. The account exists once the password is given; someone who leaves before the name keeps a random one,
  changed in the settings. The eyes [keep company](brand/mascot.md#creating-an-account) here too, and the numbers are [asked about](#the-numbers) at the end. A guest gets the same questions in [a window of their own](#creating-an-account-as-a-guest).
- "Sign in", in the corner, opens both fields at once, which a browser fills together. Leaving a form keeps the email and the password typed.
- An address that is not valid, or that already has an account, is refused before the password is asked.
- What the server refuses is said under the field concerned. An address already taken offers to sign in.
- "Try it without an account", the quietest button, when the demo is enabled.
- At the foot of the column, "English" and "Français", smaller still: the page comes in the language of the browser, and a press draws it again in the other. They leave while a form is open.
- In test mode (`TEST_MODE`, development only), small buttons sign in to two ready-made accounts. The first click creates them, in
  about half a minute, with the people around them (`dev_account_service.py`). Their password is `password`, for the settings; once deleted there, they come back as new at the next click.
  - Alice has been there for long: one diamond, two platinum and five gold records, a hidden album, a collection well filled, a final
    played, twelve friends with every degree of compatibility, requests to answer and people to meet.
  - Bob is at an earlier stage: two gold records, a final to play, skins that he has not seen yet, five friends.
- The page shows at once, even on a slow computer or network: it is drawn into the HTML when the app is built
  (`frontend/prerender.ts`), and what is clicked before its code arrives is kept. It loads without the code of the signed-in
  pages, and the covers at the size of the screen. The browser plays the movement of the covers on its own, so that a busy
  page does not make it jerk.
- The logo is lively here: its eyes play their moods, and follow the pointer when it comes close.

## Creating an account as a guest

"Create an account", in the account menu and first in the settings, opens a window over the page. Saying yes must feel
like joining someone: the eyes stand on its top edge and keep company ([how](brand/mascot.md#creating-an-account)).

- One question at a time, each with a title that speaks to the person: email, password, name. The buttons take the whole width: the
  main one, and from the second question a quiet one under it. Dots show the progress.
- Before the account exists, only the cross (or Escape) leaves: no button suggests giving up, and a click beside the window
  does nothing. Once it exists, "Later" skips the name: the account then has one made
  of two words of music, like "Velvet Encore" (`backend/app/core/usernames.py`). It is not suggested in the field.
- An address that already has an account offers to sign in, in the same window: what the guest ranked [comes along](social-rules.md#guests), and Home opens.
- What was typed is kept when the window closes.
- The end greets the person by their name; they stay on the page where they were.

### The numbers

Right after any new account, one question: do you want to see the rating of each song in your rankings? Three songs with their ratings show what it means.
"Show the ratings" or "Just the order" sets "Show the ratings" of the settings, and one line says that it can change there. Asked once, it never comes back.

## Home

What to do now, in few covers: everything one has is in [Your music](#your-music). It chooses rather than shows everything: one large
invitation, one or two next to it, what is under way, then all that has something to say, the most useful at the moment first, [as in the app](mobile-design.md#what-changes-the-most). The top
waits for nothing but my rankings. Under it, the parts come together when the server is quick; otherwise each shows once it is there, a late one under the others: nothing that is read moves. The logo, top left, is lively here as on the landing page, unless bigger eyes are there (below).

- The [goal of the day](ranking-rules.md#the-goal-of-the-day) shows in the app only; duels played here count for it.
- **At the top, one piece of news**, only when there is one, in one line: a friend who [ranked what one sent them](#invitation), without the score, which is for the page it leads to; else those who ask to be friends;
  else what friends ask to rank. Seen on two visits without a touch, or touched once, a kind is not shown again until something newer of its kind comes (`shared/src/home-news.ts`). A [red dot](#ui-specifications) says
  the first one from the other pages, as long as it is shown there.
  Else the skins just won, guests included: the name of the only one, or how many, and a touch opens the [collection](#collection) where they are. The end of a dose or of a mix and a record won name them too, but eyes that are about to take the whole window, or just did on this visit, are not said twice at once.
- **Large, the first thing to do**, with the only purple button of the page: the [mix](#mix). A [final](#final) never played, or left halfway,
  takes its place, and the mix goes next to it. With a single thing to rank, there is nothing to mix: it is that one.
- **Next to it**; below on a phone, and in a narrow window when there are two things:
  - the new challengers of a final already played;
  - always, the [album of the week](ranking-rules.md#the-album-of-the-week): the same for everyone, from Monday to Sunday. It names the friends who ranked it lately. One button ranks it; once it is half
    ranked, it says my favourite and that of everyone, and leads to what everyone thinks.
- **"Your friends are split"**, or "The one that divides us" without friends to divide: [one duel a day](ranking-rules.md#the-duel-that-divides), the same all day. It is answered here and
  counts as any duel of its ranking. Then the page says who is with me, or how many agree with me, until the next day, with "Undo" as long as no other duel was played there. Another press on the cover chosen goes on with the duels of its ranking.
- **"Chloe loves this one"**: [the favourite song of a friend](social-rules.md#the-favourite-of-a-friend), in music that I do not have, one a day too. It is heard here, and leads to its album or playlist. "Not interested" puts the album or the playlist away.
- **"Song of the day"**: [the same for everyone](ranking-rules.md#the-song-of-the-day), with one line about me. It is heard here, and leads to its album.
- **A group whose ranking changed** in a week: the three songs that moved the most, wherever they are in it, with their place and how many they won or lost in a week, and [who played](social-rules.md). It leads to that ranking.
- **The rows**, each only when it has something to show:
  - "Keep ranking": what is under way, each with the duels left before its next [record](ranking-rules.md#records). Those ten duels away or fewer come
    first and say so, then those without a record, then those close to the next one and played lately; one whose dose was just done waits. When all had
    theirs, the row goes last. Next to its title, except on a phone, the records one has, best first: up to three discs of each,
    then their number next to the three. Never out of how many: adding an album must not look like falling behind.
  - "From your friends": what they [ranked in the last thirty days](social-rules.md#what-friends-ranked-lately), the latest first. It opens their ranking, where one can start one's own.
    What one does not rank says "New to you"; on the rest, how much one agrees with the friend, when it is worth saying.
  - "Something new": up to four things imported and never played, then albums one does not have, each with the reason, one per artist. What the
    page already shows is left out. "Import" is here.
  - "More from" an artist one ranks a lot, another each day among the first three, with the friends who rank each album. Only from four albums on, so that the row is never almost empty.
- Under the three dots of an album that is only suggested, "Not interested": another takes its place, and it is suggested nowhere any more. No question first, but "Undo" for a few seconds.
- **Last, "Your clearest favourite"**: the song that is the furthest ahead of the others of its ranking. Each of them is a point on a line, and it is alone at its end.

What should please ([what it may reveal](social-rules.md#suggested-albums)):

- Friends who rank an album count most, then its artist, by the albums of theirs one ranks and the favourite tracks of one's
  playlists, then the people who rank the same albums. How many people rank it only settles what is close.
- Few people are here yet, so the well-known albums of the first page complete them, in the styles one ranks. They change each day, not
  at each visit.
- Another edition of an album one has is not a new album.

- With nothing to rank yet, as just after signing up, the page is an invitation instead: "Which albums do you know by
  heart?", under the eyes of the mascot, and a wall of the most popular albums, timeless and recent (`shared/src/first-albums.ts`).
  - Badges above the wall show one category only: timeless (before 1990) or a style, with rock split in 1990 too. "More" brings those fewer
    people need: recent (since 2022), electronic, techno and house, Latin, African, Caribbean, K-pop. They stay at hand along the wall, and what was picked in another category stays picked.
  - A touch picks an album, another lets it go. The limit, ten, is only told once reached, so
    that it never looks like a number to reach. The eyes are delighted, and the page takes the colours of the
    last cover picked.
  - "Start ranking" imports them and opens the first duel, on the first album picked. An album that could not be imported is
    named, and does not hold back the others; if none could, the choice stays, with a message.
  - "Import from Deezer", next to it, is for one's own music, or for any other album or playlist.
- Import: one field for the Deezer link of a profile, an album or a public playlist, the short links that the app of Deezer
  shares included.
  - A profile leads to the [choice of what to import](#import-from-a-deezer-profile). Once there is one, a button goes back there.
  - Already imported: open it, or start over, which erases its ranking.
  - Tracks left out (personal files, duplicates) or without a preview are listed with the reason.

## Your music

Everything one ranks, with its figures: as much as possible on one screen.

- Two tabs: albums, where it opens, and playlists. They are never mixed, and someone who has only one kind sees no tab. A line gives the cover, title, artist and year of an album or Deezer creator of
  a playlist, how far the ranking is, then the tracks, the duels and the last one. Narrow screens keep the first ones.
- The menu edits (title, cover: an image to send, or the one of
  Deezer), hides from the profile, [archives](ranking-rules.md#archived-rankings) or deletes. A small sign says what is hidden.
- Covers instead of lines, for who prefers them: the choice is remembered on this device.
- The search also finds the songs, with the place of each one in its ranking.
- Filters: the search, and a menu for those not started, in progress, ranked (with a record), with a given record, or archived: these show nowhere else, except in the search. Each
  choice and each tab counts what it would show. On a phone, one button opens this menu and the order together.
- Sorted by the last duel at first. Progress goes on past the first record: gold comes after a ranking without one, and before
  platinum. The header of the list sorts it, or a menu where there is none. Choosing the same order again reverses it.
- Filters and order are in the address, so that Back finds them again.

The bottom right corner of each cover, cut out to make room for it, says how far its ranking is, here, on the home page and on profiles: an
empty ring that fills up, then its [record](ranking-rules.md#records), gold, platinum or diamond, in the [skin](#collection) one wears.
The ring then fills up again to the next one, with each duel that counts for it; around a diamond, there is none left.

## Import from a Deezer profile

Someone's favourite albums and public playlists, to pick those they want to rank. Never all at once: hundreds of empty rankings would
bury the home page and the profile, and take the quota of Deezer from everyone.

- The same wall of covers as for a first album. Badges show the albums, the latest added first, then their own playlists, then
  those they follow. The songs they love come before everything among the playlists, alone on their line in the app. From a hundred songs on, it says there how many duels gold takes, and that one can start anyway and stop at any time.
  The search counts what it finds under each badge.
- Nothing is picked at first. Twenty at a time at most, told once reached. What is already in "Your music" is dimmed and cannot
  be picked. Singles, empty playlists and albums that left Deezer are left out.
- "Start ranking" imports them a few at once, says how far it is, then opens the first duel, like the first albums.
- The profile is remembered, to come back without its link; "Change" takes another, "Forget" erases it. Only its id is kept, and
  [nobody else sees it](social-rules.md#what-a-profile-shows).
- Someone's favourite tracks come in [hidden](social-rules.md#who-sees-a-profile), here and by a link; the app asks for every playlist. The menu of the playlist changes it.
- Coming back to the page asks Deezer again: a playlist made public there meanwhile shows, and what was picked stays so.
- A private profile shows nothing: the message says to make it public on Deezer, or to paste the link of an album.

## Playlist

An album has the same page, with its artist and its year, and without the date of the last update. Its menu
has no "Edit": its title and cover are the same for everyone.

From top to bottom: what it is and what the others think of it, the actions, the views, then the view chosen.

- Cover, title, who made it on Deezer, number of tracks, length. The title is level with the top of the cover, which
  starts a duel as everywhere, unless the ranking is someone else's. On its corner, how far the ranking is, then its [record](ranking-rules.md#records), as on
  the home page, but in a slightly thicker ring. Pointed at, or touched, it says how much of the way to the next record is done, and how many duels are left.
- Under the name, how many people rank it, from two on: a small sign and the number, which says it in words when pointed at, [never who](social-rules.md#common-ranking-of-an-album).
- The header stays low
- The halo behind the header takes the colours of the track being heard, then those of the playlist again.
- Actions, level with the title: the duel, the only one that looks like a button, then "Deezer", sharing and the menu, without a background. Everything rarer is in the menu.
- "Deezer", with its logo, opens the album or the playlist there, on the ranking of someone else too. The first time someone sees this button, a bubble says what it
  does; it goes at the first touch, anywhere, and never comes back.
- Views, as tabs, with the search of the ranking on the same line, from 26 songs on: under that, one finds a title faster by looking:
  - "Ranking", always;
  - "Track by track", on an album, once each track has played two duels on average;
  - "[History](#history)", from the first duel, on the ranking of someone else too;
  - "Everyone", on an album: [its common ranking](#album-by-everyone), without leaving one's own.
- From one ranking to another of the same music, by a face or by "Back to mine", the view stays the same. If the other ranking does not have
  it, its list is shown.

### Ranking

- Tracks by rating, then in the order of Deezer when ratings are equal, with search, preview, record and rating. A track without any duel is at the end, in grey, with a dash instead of a rank.
- The numbers of the first three are bold and white, no more, once each track has played two duels on average. No podium, here or anywhere else: it would repeat the first rows.
- The rows of an album are those of a playlist, with the cover on each, without the column of the album.
- A bracket joins the tracks [tied for now](ranking-rules.md#tied-for-now), with one line under the list to say what it means.
- A [favourite that stands out](ranking-rules.md#a-favourite-that-stands-out) is announced above the list, with its lead and how rare it is.
- The margin of each rating, under it, for those who turned it on in the settings, where the ratings can also be hidden: only the order is left, here, on the charts and in the duels.
- A touch on the name of a song opens what there is to say of it: the place that I, "Friends", each friend and everyone give it, how its duels went when the ranking is mine, and "Listen on Deezer".
- An [administrator](social-rules.md#administrators) also has "Delete for everyone" in the menu of an album or a playlist, on the ranking of anyone, after a confirmation.
- A visitor only looks and listens. One button imports the same playlist for them to rank.
- Removing a track always asks for confirmation.

### Track by track

A chart with one point per track, in the order of the album, higher when the rating is higher.

- Heights are proportional to the ratings, and the scale fits the album. It never covers less than 200 points, so that
  small differences look small.
- It always fits the width of the page. When there is no room for the titles, the numbers of the tracks replace them.
- Pointing at a track shows its title and rating; a click or a tap also plays it. The highest and the lowest always show
  their rating. A track still being placed is hollow; one without any duel has no point, and the line stops there.
- On the ranking of a friend and on that of everyone, mine is dotted behind, on its own scale: only its shape is compared. The points of everyone are marks out of ten.

### History

The rating of each track along the duels: the ratings the ranking showed at the time, up to those of today.

- The five best tracks are drawn in colour, all the others in grey behind them. Along the bottom, the number of duels, not
  the date: a month without playing would be a long flat line.
- The list under the chart has every track, best first: a touch plays it and draws it in colour. Its line, on the left, draws it
  without a sound or takes it off. Six at most, so that the colours stay
  apart: the next one takes the place of the oldest.
- Pointing at the chart gives the date and the ratings at that moment. With a mouse, the closest curve lights up with its title, and
  a click keeps it in colour. A finger only reads. The list takes the order of that moment, each song sliding to its place, and comes back to that of today after.
- The best rated track of the moment under the pointer, or the finger, is heard: going along the chart replays the successive favourites.
  It stops when the pointer leaves. Crossing the chart quickly starts nothing.
- The chart goes from the first duel to now. Every track starts at the same rating, keeps it until its first duel, then goes its way. The ratings
  are those the ranking showed, even when a first "much better" throws a track far and the next duels bring it back.
  Its angles are rounded, without ever going past a rating. At most 150 moments are drawn, however many duels there are, and down to 60 when there are thousands of songs.
- Full screen, from a button next to the tabs, to study it: the list goes beside the chart, and every curve has its title when there is room for all.

### Around the ranking

- "Update from Deezer", in the menu, also in Your music, takes the latest tracks and keeps the ranking. It then lists the new tracks,
  those that are back with their rating, and those that left. The menu of a playlist says when it was last done.
  A song that Deezer only gave [another number](adr/005-playlist-update.md) keeps its place and its duels, and is not in these lists.
- "Make a playlist of it", in the menu of the app, on my own ranking once it has a duel: a file of the songs in my order, with the steps to put it on Deezer through a service of transfer, Soundiiz up to 200 songs, Tune My Music beyond, which stops at 500 for free. The list can be copied as text too. Choosy cannot write to Deezer itself ([ADR-001](adr/001-OAuth_removal.md)).
- "Start over", in the menu, forgets the ranking and its duels, once confirmed.
- "Share", only the icon everyone knows, opens "Who else should rank it?": [my friends](social-rules.md#asking-a-friend), the closest first, on two rows that go on to the side, with a search from nine on. Under each, "Ranked it" or "Asked".
  Once one is chosen, one button asks, opens their ranking, or takes back what was asked. From two on, "As a group" [makes one](#group) with them, those who already ranked it included. A guest is invited to create an account instead.
- Without anyone chosen, three other ways: "Link", a step of its own with what is sent and a switch to offer one's friendship, then the share menu of the phone, or a copied link on a computer ([rules](social-rules.md#inviting-by-link)); "Group", which proposes the music to one of mine or to a new one; "Story".
  Too early to compare, it says how many duels are missing.
- Once copied or sent, the button says it itself: its icon turns into a tick being drawn, and a wave leaves it. No message elsewhere.
- Who answered the link is above the faces, once someone did. "Make a [story](#stories)" is for a guest too.
- On the ranking of someone else, "Share" sends one's own, and says so; without one, there is only "Rank it too".
- After "Friends", each of my [groups](#group) that ranks this music has a tab with its name, and the same views.
- "Hidden" follows the figures when the owner keeps it off their profile.
- "Friends", between "History" and "Everyone", is the [ranking friends make together](social-rules.md#the-ranking-friends-make-together) of an album or a playlist. The tab is there by
  itself once there is one. Above the list, the faces and the names of those whose duels count, "Emma, Chloe, 2 others and you", and how many duels it rests on. It has the same views as mine, on
  the same row: the list, "Track by track" for an album, and "History", which says neither the day of a duel nor who played it.
- Two rankings are compared without asking for it: that of someone else, and that of "Friends", are next to mine. The list stays that of the page, and a
  column says how many places each track is above or below where I have it, as in the charts (under the rank on
  a phone). "Compared with you" says so, and a touch on it chooses another ranking, that of a friend, of "Friends" or of everyone, or none. Mine is compared with one of them on demand. The choice is in the address. A track without any duel in one of the two
  has no place there: it has a dash.
- The ranking of someone else opens under a banner with their picture, its colours and "max's ranking"; the name and the picture lead to their
  profile, as the faces of "Friends" do. It unfolds while the list comes in from the right; the cover and the title stay, since the music is the same. "Back to
  mine" leads to one's own ranking, which comes in from the left ("Mine" on a phone), and the list is compared with it in the same way. Without one, the main button is "Rank it too".
- The main button, "Rank", hides the eyes: when the mouse is close, they come up halfway over its top edge, follow it, and go down when it leaves. Not on small screens, where the logo is close.
- The [friends who rank it too](social-rules.md#friends-who-rank-the-same-music), as overlapping faces, those with the most
  duels first. A face opens that friend's ranking: ratings, duels played, progress. Beyond five, three dots list them all.

## Mix

Duels from everything one ranks ([rules](ranking-rules.md#the-mix)), on the [duel page](#duel).

- A line under the question names the album or the playlist of the pair: it changes each time. Records are celebrated as they come.
- At the top, the name of the mix opens the other kinds: "Your mix", mostly what one ranks these days; "Almost a record"; "Forgotten", what was
  left alone for long, given how often one comes; "Something new", what is hardly ranked or never was. One without enough music
  says so. Changing goes on with the same session.
- A session is 30 duels (`MIX_DUELS`), counted at the top; a skipped one does not count. It is only kept while the page is open.
- It ends on what it changed: the rankings it went through, those with a new record first, then the three songs that rose most. "Another mix"
  starts again. Undo takes back the end too.
- Under it, now and then, one quiet line: "An idea to make Choosy better?". It opens [the same window](#settings) as the settings; the cross sends it away. Only
  after 100 duels, once a month at most, and not for three months after an idea or a no (`shared/src/feedback.ts`). Kept on the device. Nothing else asks.

## Final

Where the tracks that stand out most in all one's rankings meet ([rules](ranking-rules.md#the-final)).

- It opens on the finalists and one button, or on the challengers alone. One left halfway goes on at once.
- Then the [duel page](#duel), with the progress of the final instead of that of a playlist.
- It ends on the five favourites, the first one larger, in its colours: "See your profile", or "Keep going", which is then never
  interrupted. Undo takes back the end too.
- Not open yet, it says how many albums are missing. Guests can play it; they have no profile to show it on.

## Search

One field for everything: an album, to see how everyone ranks it or to be the first, a person, or one's own music. On small screens, the magnifier of the top bar opens it.

- A link of Deezer pasted there opens the import with it, and the link of an invitation opens that invitation.
- Before typing: what was opened from here lately, forgotten when signing out, then "To discover": albums drawn among all those that are on Choosy, the most ranked more often than the others, others each time. None is already in my music, nor put away: one comes here for something new. "See more" draws others. While typing: up to three of one's own rankings and three people, then the albums ranked on Choosy whose title or artist has every word.
- All the other albums follow by themselves once the typing stops, or at once with Enter. They come from Deezer, which the
  page does not mention: where an album comes from is not the visitor's concern. Never at each letter, since the quota is
  shared by everyone.
- "All", "Albums", "My music", "People" and "Groups", above what is found, keep one kind only, and show more of it.
- A ranked album says by how many people, or friends when it does not count for everyone yet, and its text opens its common ranking. Any other says "Not ranked yet", and its text opens the same page, with its songs.
- An album already in my music only shows among one's own rankings. With "Albums", it is with the others, a small tick on its cover and nothing about its progress.
- The search is in the address, so that Back finds it again.

### The albums of an artist

In the app, a touch on the name of an artist opens all their albums, from the page of an album, the sheet of a song, "More from" on Home, and the search when it is a name. The albums first, then the shorter records, the latest first; no single, which has nothing to rank. Mine show their progress.
A name opens nothing where the whole line already plays or opens something, nor on the cards of a duel.

## Album, by everyone

The tracks of an album as [everyone ranks them](ranking-rules.md#common-ranking-of-an-album), with the number of people.

- Each track with its place, its preview and its popularity: [out of ten](ranking-rules.md#common-ranking-of-an-album), with one decimal, and five dots. The last dot grows with
  what is left, and those that are empty are only points. No sentence explains it: a mark out of ten is understood at once.
- The [favourites of everyone](ranking-rules.md#common-ranking-of-an-album), one to three tracks, leave the list for a banner above it, in the
  colours of the cover, with their mark in large. A single one has its title on the left and its
  mark, larger, on the right. Several have the same size, each with its mark under its title. A click on a favourite plays it; a small
  sign says so under the mouse, and always on a touch screen. An album without any has no banner. No figure says how rare it is: it would come
  from a model, not from the albums of the app.
- The bracket of the ties.
- "Deezer" beside the button to rank it, as on a [playlist](#playlist).
- A track that too few people ranked is at the end, in grey, with a dash instead of a place.
- While too few people rank the album, or nobody, the tracks are in the order of the album, without any score, and a line says how many
  people it takes. Any album of Deezer has this page: its songs come from there the first time someone opens it.
- As a list, compared with mine, or [track by track](#track-by-track).
- "Friends", when there is one: [the ranking they make together](#around-the-ranking), even of an album that I do not rank.
- A friend who [asks me to rank it](social-rules.md#asking-a-friend) is named at the top.
- The faces of the friends who rank it, as on a [playlist](#playlist).
- One button: "Rank this album", which opens the first duel, or "Your ranking".

## Duel

The heart of the app: fast, playable with one hand or on the keyboard. The page one comes from melts into it, and the first covers
come in from both sides; the same way back.

| Action | Mouse or touch | Keyboard |
|---|---|---|
| Prefer left or right | click or tap the cover, or swipe towards it from anywhere below the header | ← → or Q D |
| Much better | the button under the cover, the same cover twice, or a longer swipe | the same key twice, or Shift with it |
| Can't choose (draw) | button | ↓ or S |
| Skip: one of them is unknown | quiet button under "Can't choose" | none |
| Play the other preview | play buttons | ↑ or Z |
| Pause the preview, bring it back | pause button | Space |
| Play at twice the speed, to reach the good part | none | hold Space |
| Undo the last choice | button at the top | Backspace |
| Leave, back to where one came from | back button | Escape, unless it closes an open window or menu first |

Under the question, a line says when a duel matters more: "First place at stake", "Two of your favourites". Never which of the two is ahead, which would weigh on the choice.

- Z Q S D do what the arrows do. Keys are read by their place on the keyboard, so they are W A S D on a
  QWERTY layout.
- Shortcuts work wherever the focus is, except on the volume slider. Space works as [everywhere](#ui-specifications), and starts a preview
  when none was heard.
- Space held plays at twice the speed, at the same pitch, until it is released, even when the preview or the duel
  changes meanwhile. A paused preview starts again. The play button shows ×2.
- The covers are what one looks at: they take all the height that the ranking at the bottom leaves, and the buttons under them stay small and quiet.
- The titles are written large on the covers, with the artist under each of them; once for both when the cover and the artist
  are the same, as in an album. What a title ends with in brackets has its own line under it, smaller, or is gone when it [does not help to choose](mobile-design.md#what-changes-the-most); the whole title is on hover.
- Only what answers the question is around the pair. The keys are listed behind the keyboard button, at the top, and the sound
  button next to it opens the volume and the autoplay.
- On a touch screen, one headphones button turns the autoplay on and off instead. No volume there: a phone has its own
  buttons, and previews play at full volume, so that those buttons decide alone.
- One preview at a time, and always one while a duel is open: a random side plays as soon as it opens, and
  a preview that ends starts the other one, back and forth (the same one again when the other track has no
  preview). Turning the autoplay off stops both. A paused preview stays paused.
- What each answer means is in the [ranking rules](ranking-rules.md#answers). A swipe that goes far enough for "much better"
  says so on the cover before the finger is lifted. A skipped duel shows no rating: the next pair comes at once.
- The ratings of the pair are not on its covers, so that they do not influence the choice. The ranking at the bottom hides nothing: a track of
  the pair that has its place there is shown like the others.
- The bar at the top leads to the next record; the one already earned is next to the title.
- A record just earned takes the whole window, once the result has been seen: the cover turns over, and its other side is the record in
  the skin worn, large, with its motion. The rarer, the more pieces of metal fly. The next pair, or the end of the dose, waits behind it
  in silence. With "reduce motion", it only appears.
- Its buttons: "Keep going", the ranking, and "Challenge a friend", which sends the link to compare with a square picture of the record, large,
  over the cover and the title of what it was won on, on a phone; a computer copies the link. A record is no news for strangers, but a good moment to ask a friend. Not for a guest.
- Eyes just earned, rarer than any record, take the whole window in the same way, after the record that brought them or on Home: they come in
  shut, open on the person, and sparks fly. "Wear them" is the main button, then "Not now": nothing to share, they mean nothing outside the app. Once on each device.
- One plays as fast as one knows: the next pair loads as soon as the choice is made, and appears once its covers are ready. The choice
  stays on its cover only for the time to see it (`RESULT_MS`).
- **The ranking at the bottom** says what the last choice changed, under the next pair, until another choice: nobody waits for it, and whoever is curious
  looks down. The duels go at the same pace for everyone. The preferred track slides from its old place to the new one, in the middle, among its
  neighbours; both tracks of the duel show what their rating gained or lost, and how many places. When the other one is far away, it is still
  shown at the edge, with its own number. After "Can't choose", the track in the middle is the one that gained the most.
- These places and ratings are those of the ranking page at that moment, given by the server with the answer, never guessed by the page.
  In the mix, the name of the ranking is above, since the next pair comes from another one; in the final, it is the order of the finalists.
- "Much better" has a button in the middle of each cover's column: one click says it all. The same choice twice in a row says it too, even when the next
  pair comes between the two. The new answer takes the place of the first one, which stays if that fails; what is shown then counts from before
  both. The pair on screen does not change, unless the final is then over.
- Before a pause, where nothing is played next, the choice stays on its cover about a second instead, time to say "much better".
- A duel is otherwise answered once, even with repeated keys. If saving fails, the pair stays, with a message. A click
  that comes just too late for "much better" does not answer the next duel.
- Undo brings the last pair back, to choose again, then the one before, up to the first duel of this visit. The button
  is at the top, away from the pair, and shows only when there is something to undo. It also clears the ranking at the bottom. What it erases is in the
  [ranking rules](ranking-rules.md#undo).
- Back returns to the page the visitor came from. The title leads to the page of the album or of the playlist: when it is the one the visitor came from, there is no button to go back beside it, which would do the same.
- Once the [dose](ranking-rules.md#dose) is done, or every 20 duels in a long playlist, the eyes of the mascot take the place of the pair, in silence, and look
  at up to three other albums or playlists of the visitor: one to finish, one never started (both of the same kind if
  possible), and any other. All are drawn at random at each pause, and so is their order; a place that nothing fits goes to
  any other. Those whose dose was just done are left out (forgotten when the page is reloaded). "Keep going" brings the next pair; undo still works.
  After the very first set, which is [shorter](ranking-rules.md#dose), the eyes say "A good start" instead.
  "Share" sends the ranking just made. After an [invitation](#invitation), the comparison comes here instead, the first time.
- Behind the pair, each side of the screen takes the colours of its cover, and both melt into each other in the
  middle. Dragging towards a cover lights its side and dims the other.
- Once chosen, the winner's colours take the whole background for a moment, behind everything else: a round glow without
  a visible edge grows from the click (or from the chosen cover after a key or a swipe), then melts into the colours of
  the next duel. It is an atmosphere: pleasant, never what one looks at. Nothing of this on a draw, nor with "reduce
  motion". The loser fades and loses its colours.
- Two tracks with the same cover: the cover and the side of the screen of the track not being heard are darker.

## Invitation

Where a [link](social-rules.md#inviting-by-link) leads. It must make a stranger to the app want to play within seconds.

- In a message, the link shows a picture: the cover, the eyes looking at it, "Do we hear the same thing?", and who asks.
- The page: the same cover under the eyes, the sender, "I ranked Discovery. Would you agree?", and one button, "Start", which opens the first duel.
  It makes both friends when the [link offers it](social-rules.md#inviting-by-link). "I have an account" signs in on the spot. The sender is led to the page of the group, or to their own ranking while nobody answered.
- Someone who ranked it already has one button, to see how much they agree. A guest says who they are first, when the result is ready.
- Too early to compare, the same page says who still has to play.
- The result: the [compatibility](#profile) on this music alone, in large, then the main action before the details. It is to become friends, or, for someone
  who has nothing left to do, to ask another friend.
- A guest has the score, both top threes and the song they disagree on most. Their button, "See everything", creates an account; under the
  songs, a card out of focus behind a lock says what it opens: how many ranked it and how much each agrees, or every song side by side.
  The friendship of the link follows once the account exists. They can still make a story.
- Then both top threes, what both love and what divides them; everyone who answered, a [story](#stories), going on, or seeing one's ranking.
- The group, for those who are in it: who agrees with me most, as the title; one button to ask more friends; everyone from the closest to me, each one leading to our comparison;
  then what is said of the [whole group](social-rules.md#inviting-by-link).

## Stories

Something people would show of themselves: what they love, or something others can compare with. Not a reward of the app, which means nothing to strangers.
An image for a story of Instagram, TikTok or Snapchat, in a small window: the image, and one button that opens the share menu of the phone, or saves the file on a computer.
The link is copied along, to paste in a "Link" sticker, since an image cannot be pressed. The address of the site is written on it.

| Image | Made from |
|---|---|
| My top 5, with the record of the ranking on its cover, or "Which would you pick?" between my two favourites, without saying which is first | "Share", on a ranking |
| The agreement of two people | the result of an invitation |
| Who agrees with me | the group of an invitation |
| My favourite songs | the end of the final, or one's own profile |
| My taste, from mainstream to niche | the map of tastes |

They share one look: the logo, the colours of the cover out of focus and kept deep, a fine grain, few words and very large, cards like those of the app. A question
and the address close each one. What matters stays away from the top and the bottom, which
these apps cover. The browser or the phone draws them, from the same code (`shared/src/story.ts`).

## Friends

Four tabs under the title: one's friends, meeting people, one's [groups](#group), and the map of tastes. People are cards with their picture. On a large screen, a press on
a friend or on someone found shows them beside the cards, where they stay in sight: compatibility, favourites to listen to, two songs both love, two that divide,
and a press anywhere opens their profile. On a smaller one, it leads to the profile.

- "Your friends": each card has the compatibility and one line about the friend, which goes with the order: closest or most different taste, music in common, best records, newest, name
  ([`friends.ts`](../shared/src/friends.ts)). They are found by name once there are several. The first one is shown until another is chosen. Under them, a link to challenge someone who is not on
  Choosy: it leads to the music I ranked best. No button on the cards: removing a friend is rare, and
  is done on their [profile](#profile). Without anyone yet, the eyes, what friends are for, and a button to the other tab.
- "Add friends", with a red dot while someone waits for an answer:
  - What friends [ask me to rank](social-rules.md#asking-a-friend), all of it: each one opens, or is put away.
  - A search of people by name. While typing, those with a close name take the place of what follows, and the closest one is
    shown. Only the button "Add" asks for friendship.
  - The requests, to accept or decline; "Suggestions", all together, where each card says why: the number of friends in common first, then the compatibility,
    or "Loves the same kind of music" without enough music in common; the requests without an answer, taken back on
    the profile. A card leads to the profile. A ✕ puts a suggestion away for good, with "Undo" for a few seconds.
- "Taste map": is my taste [niche or mainstream](ranking/vectors.md#niche-or-mainstream), and who is around me?
  - In words, plain and [never a reproach](../shared/src/rarity.ts), without any figure, and on a line from mainstream to niche, where the pictures of my friends are around mine.
    It is written over the top of the map, which fades under it. Both ends of the line are stretched, where a small difference counts more. A friend pressed on the line shows on the map.
  - Then [everyone as a dot](social-rules.md#the-map-of-tastes). My picture stands out, my friends have theirs, and artists name the parts of the map.
    A name that would cover another, or a face, is left out: coming closer makes room for more.
  - Each crowd is a region with a colour of its own: there are [as many as the crowd makes](ranking/vectors.md#the-map). From far away, nobody can be told apart: the map is a cloud with a sharp edge, under a fine dust, both
    denser where people are many, and duller where two regions mix. Closer, the dust fades and the dots come in its place, each one a person, on a
    relief whose lines go around the crowded places. Among many thousands, the first dots are a sample, and more come at each step closer, until
    everyone has theirs.
  - The page is as high as the window, and does not scroll: the map takes the room that is left. "Full screen" is how it is meant to be used: nothing else shows but this. Back or Escape leaves it, and Back from a profile returns to it.
  - The pointer shows the name of a dot. A press on a dot or on a friend opens a small preview beside the map, which still moves: picture,
    compatibility, favourites to listen to, "Add friend", and a press anywhere else opens the profile. A dot without a name says "Private profile". While there are no dots yet,
    a press on the cloud goes closer to that place.
  - It moves like any map: drag, wheel, two fingers, double click, the line from minus to plus, or the keyboard, where Enter shows who is in the middle. "Find me" brings my picture to
    the middle. Outside the full screen, while all of it shows, one finger, or the wheel going down, scrolls the page.
  - With too little ranked, the map shows without me. With fewer than 200 people, the eyes say how many it takes.
- The search and the person chosen are in the address, so that Back finds them again.
- Asking a person who already asked makes you friends at once.
- Guests do not have this page.

## Group

What [people rank together](social-rules.md#groups), friends or not.

- "New group", in the tab of the groups or from the window that [shares a ranking](#around-the-ranking), which is then the first thing proposed: the friends to invite, then its name, and whether it is open to everyone or by invitation.
- The tab of the groups: a tile each, with the covers of what they rank together, the name, the faces, and what waits for my duels. "New group" is the last tile.
- Its page: up to four of its faces in one circle, its name, how many members, "Join" for a visitor, then two tabs.
- "Rankings" opens first:
  - "Rank together": what was proposed, by whom or how many ranked it, with "Rank" beside it. A touch opens the page of its ranking: until two members rank it enough, mine, or its songs in the order of the album or of the playlist. "Propose" shows my music first, without what the group has, and any other album once it is searched, the same in every group. When nothing is proposed, one card says what it is for.
  - "Rankings": what at least two members rank, the most shared first, each as a card with its first three songs and the faces of who made it. A few of them, with the way to all on a page of their own.
  - That page looks like my own music: as covers or as a list, the first song under each title, in the order of the most shared, the title or the artist, all of them or only those that I ranked or did not, albums and playlists apart.
  - Each one opens the ranking, with the same views and the same comparison with mine as that of ["Friends"](#around-the-ranking), and the way to my own duels.
- "Members": cards, as among [one's friends](#friends), with how compatible one is with those who are friends; on a large screen, the profile of the closest one is beside them, until another is chosen. Then those who were invited, faded, with a cross to take it back, or to take away the name of who declined. "Invite" is here: friends who are not in it to choose from, or the link when nobody is chosen.
  A [manager](social-rules.md#groups) is called so under their name, and has three dots on each card: "Make manager", "No longer a manager" ("Stop managing" for oneself, once there is another one), "Remove".
- Editing, leaving and ending the group are behind the three dots at the top.
- A guest finds the groups they joined under "Groups", in the menu, and leads to nobody's profile.
- An invitation received is a card at the top of Friends, "Join" or "Decline", and is said on the home page as the other [people who wait](#home).
- Its link, signed out: the cover of what was proposed last, the faces, what one joins, and "Start", without an account. In a message, it shows the name of the group and the cover.

## Profile

Readable with two playlists as with two hundred: the first page gives an overview, the others give everything.

- An arrow in the top left corner goes back to the page the visitor came from, as it was: a search, for instance. It says which
  page, in words: a cover there would compete with the picture of the person. It has no line of its own, except on a phone: the person starts at the top.
- Name, since when they are on Choosy, records (those of the rankings the visitor may see), duels played, friends, friends in common, names on other
  networks, and the button that remains to be friends: ask, take the request back, accept. A sign on the picture says who is a friend.
  What is rare is behind three dots, level with the name, on the profile of anyone else: remove a friend, [block, report](social-rules.md#blocking-and-reporting). Each asks before acting; a report can block too.
- On a wide screen, at the right and on every tab: the [compatibility](ranking/compatibility.md), what it feels like in a few words,
  what it predicts, and whether it is still an early guess. It leads to the whole comparison. Without it, the duels and friends take
  this place. On a phone, it is on the overview instead, and at the top of its own tab.
- On a phone, the picture and the name make one line, and the rest takes the whole width under them, each figure in its box.
- Tabs: Overview, Compatibility (with enough in common), Albums and Playlists with their count.
- On the page of someone else, one music each: what they went the furthest on and I have not begun, to rank too, and, for a friend, what I ranked best and they do not rank, to [ask for](social-rules.md#asking-a-friend). A ✕ on either puts it away, and the next one takes its place.
- On one's own, "Send my page" gives its link.
- Overview:
  - It is about the person: what is in common has its own tab. Without enough in common, what they ranked most comes first, to rank
    it too.
  - Favourites: five tracks, with their preview, numbered once they come from the [final](#final). On one's own profile, the
    invitation to the final is above them, or what opens it; once it is over, a link leads back to it.
  - Collection: the [skins](#collection) found, the one worn framed, and the way to the whole collection. Not shown to the others while
    there is nothing in it.
  - The five most ranked albums, then playlists, with "See all" when there are more. On a phone, rows scroll sideways.
- Collection, in the order of the [Collection page](#collection): the skins this person found, with the feat behind each one, those of the
  eyes if they have any, then their records on the wall. Those that I do not have yet come first and say so. On one's own profile, a link leads to change skin.
- Compatibility, song by song:
  - what both love and what they disagree on, side by side in one card. Two dots on a line show by how much: a place would not;
  - a map: each song in common, by how much each one loves it. Pointing at a dot shows the song beside it, pressing it plays it;
  - album by album, the closest first, with a line that says what it shows: how close the two rankings are, and the number one of each.
- Albums and Playlists: everything, with a search (title, and artist for albums) and an order: most ranked, newest,
  title, artist for albums. Both are in the address, so that Back finds them again.
- A playlist has the covers of its first three in a corner of its cover.
- An empty section or tab is not shown. One's own profile also shows what is hidden, with a sign. The picture
  opens the dialog of the [account](#account).
- A profile that is closed to the visitor: the name, the friendship button and the three dots, then "Private profile" under a large
  [illustration](design-system.md#illustrations), which fills the screen. Guests have no profile
  and see none.

## Collection

Three tabs: the [skins](ranking-rules.md#skins) of the records and those of the eyes, rewards to find, then to wear, and the records,
to contemplate.

Skins (`/collection`), where it opens, with a dot on the tab while some are new:

- At the top, the gold, the platinum and the diamond in the skin worn, large enough to see every detail: the one place for that. They
  stay beside the title, so that the collection shows at once. On a phone, they are under it.
- Each skin has its own motion, like the record that turns: the heart beats, the disco ball swings. For some, each part plays its
  role: the turntable plays, the moon leaves the sun and comes back, the look has ten moods of the mascot, more than any other skin, and its eyes, being records, also spin and are scratched, which happens more often than any one mood, the owl spreads its wings. It plays when the pointer comes
  over the card, here as on every cover, and when the skin is chosen. A click on the large records at the top plays it again. Not with "reduce motion".
- A few have a behaviour of their own, to discover: no page tells them. They stay few, or they would not be special.
  - The owl turns its head all the way round one time in three. The ghost, a sheet drawn pose by pose, vanishes one time in four, all but
    its eyes, and comes back on one side. It scares one time in three as it floats, two times in three as it comes back. The programmer crashes one time in twenty, then starts again.
  - The cat, stroked more than three times in a row, falls asleep for a few seconds.
  - The arcana, engraved on a night-coloured card, are nine, from the moon (I) to the fool (IX). Each ranking has its own card, from its
    number: still the same once the skin was taken off and put back. The collection shows the moon, Saturn and the quasar. They turn
    over, waves on their back, and show another card of the pack, then come back. All are as likely, on a ranking as when they turn,
    but the lovers, one time in twenty, and the fool, one time in forty.
  - The snow of the globe has the strongest colour of the cover, on every ranking; white for a cover in black and white, and in the collection.
  - Each ranking has its own coin in "One of a kind", from its number: always the same.

  Those set off together, side by side or as the pointer runs over several covers, do the same, except the cards.
- A diamond does more, whatever its skin, since it is hard to earn: it swells and glows, a light split as by a prism crosses it, sparks
  fly, and the facets of the cut stone and of the disco ball flash. On the wall, it also sparkles on its own.
- "Yours": first "One of each", a [different skin on each record](ranking-rules.md#skins), once there are two to mix. A touch wears another one, at once, on every record that has no skin of its own. Under its name, the feat that earned it, to look back on. Those earned since the last visit are marked "New", and come right after it.
- The rest of both goes from the easiest skin to the hardest. "To find": the outline of each other skin, and what earns it. No count and no progress: nothing here is late.
- A ranking shows the skin of the person it belongs to: the one chosen for it, or else the one they wear; theirs on their profile and
  on their rankings, one's own elsewhere.
- Guests collect too, and keep everything with their account.
- In test mode, a small button unlocks every skin, to see and wear them all; it then goes back to those really earned.

Eyes (`/collection/eyes`), with its own dot:

- At the top, the large eyes in the [skin](brand/mascot.md#skins) worn, alive. Below, the same two parts as for the records, with fewer and
  larger cards. The eyes of a card only move when the pointer comes over it.
- Those still to find sleep: two closed eyes, and the feat that wakes them.

Records (`/collection/records`):

- A wall of frames, as in a studio: one for each ranking with a record, in a plain band of its metal, over the colours of the
  cover, blurred, with the number of duels it took. The rarest first, then the latest played, all of the same size. It opens the ranking.
- The skins found share the wall, so that it gets richer with the collection: the one worn comes back most often, from the first
  frame on, each other frame keeps its own, and a skin just found takes the place of a few. Everywhere else, all records have the skin worn. With "One of each", the wall shows each record in the skin that it has everywhere.
- Each record can have [its own skin](ranking-rules.md#skins), on the wall and everywhere else: touching the record on its frame (around it,
  the frame opens the ranking), the record on the cover of the ranking, or "Skin of the record" in its menu. The first choice, "Like the others", follows the skin worn; it is called "One of each" when that is what is worn.
- The first rows move as the page opens, one after the other. Under the pointer, a frame rises and the light crosses its glass.
- Last, a single empty place: the ranking closest to its next record, and about how many duels are left. Never a list of what is missing.

## Settings

From top to bottom:

- A guest first sees a button to create an account and keep the rankings. They have none of the next three.
- Account: picture, name, email. They are shown, not fields, and there is one button, "Edit account" ([below](#account)).
- Where to find you: Instagram, TikTok and Snapchat. Each one given is a card: a press changes the name, the arrow opens the page to check
  it, the cross removes it. The others are buttons to add them. One types a name or pastes the address of the page. On the
  [profile](#profile), each is a label with its logo, which opens the page.
- Privacy: who sees my page (everyone, friends, nobody), with a sentence on what the choice does ([rules](social-rules.md#who-sees-a-profile)), and until when it is open to everyone if the app opened it for a day, with a button to close it; be suggested to other people, unless nobody sees it; the people blocked, if any, with a button to unblock.
- Rankings: show the ratings, and the margin of each one. Kept in the browser.
- Language, for guests too: English or Français, each by its own name. That of the browser until one is chosen, then kept in the browser.
- Ideas and help, for guests too: "Suggest an idea" and "Get help" each open a window with one field, then a thank-you. Nobody answers inside the app:
  whoever needs an answer finds the email address under the second.
- "Delete account", alone at the end. It asks for the password, and says what is lost, for the person and for those they share
  playlists with. It is immediate and for good.

What is set where it is used is not repeated here: the volume and autoplay in the duel, signing out in the account menu.

### Account

One dialog, from the settings or the picture of one's own profile. In the settings, it shows everything: the picture, and the
name, the email and the password beside it, or under it on a phone. On the profile, playing with the picture is what people come
for: it opens on the picture alone, and "Account", at the top right, unfolds the rest and folds it again. What is folded is not
saved. One "Save" for all; when the name or the email is refused, the picture is not saved either.

The password looks like the other fields, and opens its own dialog. Another email asks for the current password, and so does
another password, which signs out the other devices.

Everyone has an avatar without asking: a drawing in pixel art that goes with the account and never changes by itself. To change it: a
pattern, colours, or "Surprise me", which draws everything at random, the place of the pattern included. The drawing has a code,
"waves.mint.42", to keep or send: of two icons beside "Surprise me", one copies it and the other pastes
one, which brings its drawing back. A bubble shows the code for a moment, or says that no avatar has it. In the app, patterns and colours are two tabs; the site shows both. There is no photo of people:
the drawings are the look of Choosy, their colours make the gradients of the app, and nobody has to check what is sent. A guest has a
drawing, and changes it once they have an account.

## Admin

For the [administrators](social-rules.md#administrators); anyone else is sent home. One period for all the tabs, chosen at the top (7, 30 or 90 days up to
today, 30 at first), and each figure next to the one of the same number of days before.

A touch on a figure shows it day by day over the period, right under; another touch puts it away. All of them can, except those that have no past: the
guests there are now, the people on the taste map, the size of the database. Countries, devices and albums are lists, not figures.

- **Overview**: active people, new accounts, duels, and the share of the new accounts that came again within a week. The first three are always there day by day, and the one that is touched is the large chart.
  Someone is active when they open the app, even without a duel. Pointing at a day gives its figure; the last one is today, not over yet.
- **Growth**: guests, those who play, those who create an account; links to compare, from their creation to the accounts they bring; and who comes
  back, for the accounts of each of the last eight weeks. A week shows there once everyone has had it in full.
- **Music**: rankings started and finished, how many times Deezer was opened from here to listen, day by day, with albums, playlists and songs on top of each other, then the albums ranked most, public rankings only.
- **Featured**: the [album of the week](ranking-rules.md#the-album-of-the-week) and the [song of the day](ranking-rules.md#the-song-of-the-day), now and next: ten weeks and three weeks. "Replace" searches Deezer and plans another one,
  the current one included; the arrow lets Choosy choose instead of what was planned. "Reroll" draws another one.
- **Visits**: first, those of the app and of the site, as [counted here](social-rules.md#administrators): how many on each, countries, and devices with
  their models, each with its share. An iPhone has its model on the app only, an Android phone when its browser tells it; a model that
  `backend/app/core/devices.py` does not know yet shows as Apple numbers it. Under them, everyone who saw the site, even without starting, as Vercel counts
  them: day by day, sites they come from, countries, devices, pages. The last 30 days at most. Without a token, the page says how to connect it.
- **Reports**: the people reported, the most reported first, with what was said of them; "Suspend", after a confirmation, or "Close the reports".
  Under them, those who are suspended, to restore. The tab has the number of people to decide on.
- **Feedback**: the ideas and the problems people wrote, the latest first, all or one kind: who wrote, or a guest, when, and from the app its version and the
  phone. "Close" erases it. The tab has the number of those to read.
- **System**: size of the database against its limit and its largest tables, state of the taste map, version.

**In the app**, the same figures and the same decisions, from the end of the settings, [as a phone needs them](mobile-design.md#what-changes-the-most).

Days are those of universal time, for everyone: in France, they end at one or two in the morning.

## How it works

For those who wonder where a figure comes from. Three tabs: "In short" for everyone, "The maths" and "Tastes" for who wants the science.

"In short": answers, ratings, choice of the duels, doses, records, everyone, friends, mix, final.

- Each section gives the short answer, in words anyone understands. The exact one is behind "The details", closed at first.
- Two examples to play with: the gap between two ratings and what it predicts; the number of songs and the duels that each record takes.
- It tells the [ranking rules](ranking-rules.md) and the [social rules](social-rules.md), and follows them. Its figures are checked
  against those of the server by a test (`shared/src/rules.ts`).

"The maths", much longer: each model with its formulas, why it was chosen, what it gives in the simulations and what it cannot do.

- Sections can be read one by one, from the contents: beside the text on large screens, above it on small ones.
- **Every idea has its figure**, to point at or to play with: they are what keeps people reading. A new section
  comes with one. The main one is a simulated listener whose real tastes are known: one adds duels and watches the ratings found get closer to
  them, with the calculation of the app or with the Elo of chess.
- The figures calculate as the server does (`frontend/src/lib/rating-maths.ts`), which a test checks. The results of simulations come from
  [the studies](ranking/README.md).

"Tastes", the same for the [vectors and the map](ranking/vectors.md): the table of opinions that fills up, two tastes as two directions, the
search from neighbour to neighbour, the map that draws itself, and a crowd where one looks at anyone to see how rare their taste is. The people
in it are made up, and the figures calculate as the server does (`frontend/src/lib/taste-maths.ts`).

All of them:

- Anyone can read it, without an account too, so that its address can be sent.
- Somewhat hidden: a quiet link at the end of the settings, of a ranking and of the one of everyone once they have figures, the last two to their
  own section. Elsewhere, no text is added: words already there, where a figure raises the question, lead to its explanation under a faint dotted
  line. They are the closeness on the taste map, the songs in common of a compatibility, the rarity of a song that stands out, and the final
  that is not open yet. Nothing around the duels nor at the end of a dose.
