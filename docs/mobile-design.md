# The mobile app: how it is designed

The phone app is thought again from what a person does with a phone, not drawn from the pages of the site. It shares the rules and the
logic of the web ([`mobile-plan.md`](mobile-plan.md)), never a layout. [`pages.md`](pages.md) says what a feature does; how it looks and is used on a phone is decided
here, then in the description of each screen.

## Before building a screen

Five questions, whether it was drawn or not. What may change while building, and what Lino decides first, is in the [plan](mobile-plan.md#how-we-build).

1. What does the person come here for, in one sentence? That takes the first screen, without scrolling.
2. What of the web page does not serve it? It goes one level deeper, or away. Leaving something out is a normal answer.
3. What is the gesture, and which visible control does the same for someone who does not guess it?
4. What shows in the first instant, before the network answers?
5. What does a phone allow here that a computer does not: a thumb, a vibration, a tilt, the share menu, a notification?

A screen that looks like its web page, only narrower, has not been thought: start again.

Nor is a screen that has the shape of another one: what works for the settings, lines of values that one goes through, serves neither music nor people, which are covers and faces that one looks at. What screens share is the pieces, the words and the gestures, not the layout; each starts from its own use and from what it has to show.

## Less on the screen

- One main action for each screen, and one subject.
- What is secondary opens on demand: a sheet, a menu held under the finger, the next screen.
- A figure stays only if it changes what one does next. The others are in the detail.
- The content reaches the edges of the screen. Titles and bars shrink while scrolling.

## Made for fingers

- Nothing to touch is smaller than 44 × 44 points, and two of them never touch each other.
- What is used all the time is at the bottom, under the thumb. What is rare or destructive is far from it, and can be undone or asks first.
- **The action buttons at the top of a screen are in glass, in the style of Apple**: back, close, search, add, settings, more. One button is a round, two that go together share one longer piece. The app takes the glass of the system, not a copy
  of it. A title, a field or a filter up there is not a button of this kind.
- Gestures of the system keep their meaning: from the left edge to go back, down to close a sheet, held for a menu. A swipe of Choosy never takes their place.
- A gesture is never the only way, for VoiceOver and for whoever does not find it.
- There is no hover and no shortcut: what the web says that way is visible, or not said.
- A vibration confirms what matters, a choice, "much better", a record, and nothing else.
- **Nothing is wider than a phone**: on one that unfolds, a page is a column in the middle, and only covers, the map and the duels take it all. What the system keeps at the sides, such as a clock, stays clear.
- Texts follow the size chosen on the phone. Reading text starts at 17 points, and nothing is under 11.

## The keyboard costs half of the screen

- Typing is the last resort: choosing, pasting a link, and what was searched lately come first.
- The field and its results stay above the keyboard; the main button too. Scrolling the results puts the keyboard away.
- A search opens in its own screen, with the field ready and useful things to touch before the first letter.
- One question at a time in a form, with the right keyboard, and the passwords and codes that the phone can fill in.

## It answers at once

| What | Target, on a real phone in a release version |
|---|---|
| A touch gets an answer: a press, a movement, a vibration | under 100 ms, whatever the network does |
| What follows the finger | 60 images a second at least, 120 where the screen can |
| Opening the app, until something useful shows | under a second, with what was there last time |
| Going to a screen already seen | at once, with what is known; it is refreshed behind |
| Pulling a page down | the [eyes](brand/mascot.md#refreshing-a-page) wake under the finger at once, and look for what is new until it is there. A page that refreshes by itself only shows a wheel, beyond a second and a half |
| The next duel, after the result | already there: never a wait |

- **The network never holds the finger.** The app shows the result of an action, sends it behind, and says so only if it failed: what was there before comes back, with one line at the bottom of the screen, wherever one is by then. So do my picture, who
  sees me, friends, what friends ask each other, the people and the music of a group, a song taken out: `shared/src/changes.ts`, for the site as well. What only the server can decide waits for it: signing in, the email, the password, the name, an import, joining, leaving or deleting. On 2026-12-24, the site
  of `dev` took 1.4 to 4 seconds to save an answer, from far away: on a phone, that wait will be common.
- **What moves as long as a song is heard is drawn thirty times a second**, on one clock for all (`mobile/src/design/clock.ts`), not at each image of the screen: it lasts for a whole session of duels, and warms the phone. What nobody sees, under another screen, does not move.
- Lists only draw what is on screen, pictures come at the size they are shown, and heavy calculations leave the thread that draws.
- **A screen opens on what is known.** The answers of the server are kept on the phone one by one (`mobile/src/device/answers.ts`) and read before the first drawing: a new
  request that a screen opens on goes in the list of `mobile/src/device/queries.ts`. What leads to a screen asks for it as the finger lands (`mobile/src/device/ahead.ts`),
  and what a list knows, a name, a face, a cover, is on the next screen at once. A wheel is only for what this phone has never seen. If a screen cannot be drawn, they are
  forgotten and the app starts again by itself (`mobile/src/design/broken.tsx`): a bad one would make it fail at each opening.
- **Opening pays only for Home.** The other pages are drawn after it, one at a time, and a module runs when something first uses it. What must run at the start, such as
  the answers left to send, is imported for that by `mobile/src/app/_layout.tsx`.
- Drawing with Skia into a picture, decoding a cover and reading a large answer hold the thread of the app: after a transition or between two, never during one.
- A version too old for the server says so, over everything, and opens the App Store.
- The app stays usable when the connection drops, and cold in the hand: what moves stops when nobody looks at it.

## What people come for

A proposal, to discuss with Lino, like all that follows. The site is a place where one settles down; a phone is taken out for a moment, with one hand, often without sound.

| The moment | What the app owes them |
|---|---|
| Two minutes to fill, standing, one hand | a duel at once, without choosing anything first; stopping at any time loses nothing |
| An album just listened to, or loved for years | find it in a few touches, then go to the end of its ranking |
| A friend sent a link | playing within seconds, without an account, then "do we hear the same thing?" |
| Side by side with someone | a ranking or an agreement that reads at arm's length, and passes from hand to hand |
| A friend answered | straight to the result, from the [notification](social-rules.md#what-a-phone-is-told). "Tell me when they answer" shows in the sheet of the invitation once the link is sent or a friend asked: the question of the system only comes after it |
| Curiosity, at night | wander: a person, their favourites, the map |

The first one is probably the most frequent on a phone, which only its use will tell, and the site serves it least: it opens on a page of covers, where one has to choose. The shape of the
app starts from it.

## The shape of the app

**It opens on a home page**, not on a duel: Lino's decision, on 2026-12-24. The two minutes above still hold, so that page has one duty before all others: a duel is one touch
away, under the thumb, on music that needs no choosing. 

**Five pages side by side**: the home page scrolls down, a swipe to the side goes to the next page. Lino likes both in Instagram, which is an inspiration and not a pattern: the first drawing
copied it piece by piece, and an independent critique showed what that cost. To try in [`mobile/app.html`](mobile/app.html), with four cases: every day, alone without news, the first
opening, the link of a friend.

| Page | What it is | What it gathers from the site |
|---|---|---|
| **Home** | the album that everyone ranks at the moment, then only what has something to say | Home, the final when it is ready, the album of the week, who answered my link |
| **Music** | my records and how far each one is | Your music |
| **Search** | one field, what others rank | Search, Import, Import from a Deezer profile |
| **People** | those who hear like me | Friends, Add friends, Compatibility, Invitations, the map |
| **Me** | what I would show of myself | Profile, Collection, Settings |

**A cover opens its ranking, and "Rank" opens the duel.** The ranking is what Choosy makes, so it is one touch away from everywhere. Before being ranked, an album shows its tracks, and
"Everyone" for who wants it: the first button is always to rank, so that the opinion of others does not come before one's own.

What a borrowing is worth is not that Instagram has it, but what one would do if Instagram did not exist:

| There | Here | Why |
|---|---|---|
| a swipe between pages | kept | one hand reaches everything |
| a home page that scrolls | kept, with an end | it asks for [as little as possible](product-vision.md#ranking), and must be good without a friend and without news |
| the same square for each post | dropped: each thing has its own shape | a duel, a record, an answer and an album do not ask for the same thing |
| the ring of a story | kept at the top of Home, around what is left to finish: it shows how far the next record is | a story expires, a ranking goes on; a touch opens its duel |
| two touches to like, and to keep | dropped | nothing here is liked; the second touch means "much better" |
| the comments, in a sheet | dropped, for a ranking whose tracks move from my order to that of a friend | the difference is what one looks at |
| send, under every post | only on what is mine | the [social rules](social-rules.md#inviting-by-link) |
| a wall of covers to explore | kept in Search only, without a word; held, a cover says its name | Music keeps its titles and progress: there, one looks for something precise |
| holding a picture | kept, with the same menu behind three dots, on the ranking and at the end of each line of Music | a gesture is never the only way |

- **On the five pages, a swipe to the side changes page.** One level down, on a ranking, a swipe to the right goes back, as everywhere in iOS. Rows that scroll sideways never change page at their end.
- **A result is a moment.** What someone answered says "Do you hear the same thing?", never the figure: the score comes on its own screen. A record and the end of a [dose](ranking-rules.md#dose) take the
  whole screen too, and both lead to the ranking.
- **One search instead of four.** Typed text finds albums and people; a link pasted in the same field is recognised, whatever it leads to. The field says so, and a line under it pastes in one touch.
  A playlist also comes from Deezer itself, by its share menu, where Choosy is one of the apps. The "+" of Music opens this search, without a menu.
- **Two levels at most** under each place. Beyond, it is a sheet over what one was looking at, so that one never wonders how to come back.
- **Whose ranking it is replaces the tabs of a ranking**: mine, a friend's, ours, everyone's. That is what people compare. The charts are one level deeper.

A red dot, with a number from two on, says that something waits for me there, and looks the same everywhere: [someone](social-rules.md#what-a-phone-is-told) on Home or on People, [skins just won](social-rules.md#what-a-phone-is-told) on Me. The icon of the app only has the sum of those who wait. Nothing else is ever a red dot or a red number.

The duel has no place at the bottom: it takes the whole screen, over any of the five, and gives back the page it came from.

## What changes the most

**Home.** Its top never changes places, the rest does. At the very top, a row of rings, as stories do: a bit of everything, the rankings begun, then what waits for its first duel, and a "+" at the end, which opens the wall of albums one knows by heart, without those I have and with Deezer first, to bring many at once; Search adds one. Right under it, [one piece of news](pages.md#home) in one line, only when someone waits for me or when I just won skins. Then the [goal of the day](#what-changes-the-most), in one line too, once a first duel was played. Then the final, when there is something to play: the first one, one left halfway, or new songs that want a place in the five. It is rare, so it goes before the rest: the covers of its songs, one question, one button. Otherwise it is not there, and I play it again from my page. One that opens while I am on Home, after my answer to the duel of my friends, waits until I come back, or the page would jump under my finger.

**The goal of the day.** A [few duels](ranking-rules.md#the-goal-of-the-day), and the days in a row. On Home, one line: a ring that fills up around the number of days, how many duels of today are done, and how many days it makes. It has the same height and the same place reached or not: it is a mark that one is glad to see full, not a button that calls. It is not there before the first duel, which has to be understood alone. A touch opens a page with the ring, large, the last seven days, where a day off has its own mark rather than a hole, and three ways to play, taken from Home: the next duel, the mix, and the album of the week until it is ranked. Under them, the rule in one sentence, and the switch of the reminder.

- Reached during the duels, one short message says so in passing, and nothing stops. The very first day it says nothing: Home does, afterwards.
- A streak that ended is not told. The line says that one starts today, and the page keeps the longest one.
- No points, no lives, no friends to beat at it, nothing to buy or to repair: what brings one back is the music, and the streak only makes a place for it in the day.

Then, large, the album of the week: the same for everyone, a rendezvous rather than a suggestion. Its cover is almost whole, hardly cut at the top and at the bottom, without a word over it. Under it, in the same card, on its colours, are its name, one line and the button: the line is its artist, or the friends who ranked it, or, once begun, the duels left before gold. The card stays higher than that of the next duel. Once mine is ranked, one line is left of it, with my favourite and everyone's. Under it, a duel on the music closest to its next record, or on one that waits for its first duel when nothing is under way, under "Your next duel", or "Your first duel" the very first time: a card on the page, its picture sharp up to its edges, and at its bottom, in the same card, on the colours of the cover, the line of its music, which leads to its ranking. Its two titles and its seam are there from the first image, on the colours of the cover until it comes: the phone keeps the duel that waits (`mobile/src/home/waiting-duel.ts`). There, the card stays in place and only its seam follows the finger. The first answer counts, and the rest goes on over the whole screen. Until the first record, that duel comes before the album of the week: see [the first minute](#what-changes-the-most).

What follows changes with what one does (`shared/src/home-order.ts`): all that has something to say, the most useful of the moment first, and the page is as long as it takes. A group whose ranking changed comes first, a duel already answered or a song already heard goes down, someone who comes back after a week finds something new first, then their friends and the [mixes](#what-changes-the-most). Of the rows of covers, "You might like" is always above the mixes, and they are above "More from" an artist. The duel of my friends never follows mine, which looks the same, and two rows of covers are kept apart. Each part shows as soon as its own answer is there, whatever the others do, over the grey place of what is still to come; only the rows that must not repeat the rest wait for it. Once one goes down the page, nothing moves until one leaves it or pulls it: what comes late goes under the others. A part with nothing to say is not there.

Under its end hide the eyes that I wear: they come up with the finger when one pulls beyond it, over "That’s all for now", and go back under after a while, or as soon as one leaves the page or the app. Each pull, or each touch, plays another of their moods, all of them before one comes back. Nothing explains it, it is there to be found. Without any music, a way to pick some comes after the album of the week. No cover is drawn as a sleeve with a record coming out of it, here nor on any other page: only the first screens, for someone new, do. The page must not look like a pile of cards: a block with the colours of a cover is for what is played there, and the others are lines, rows of covers or a picture that melts into the page.

"Your friends are split" is one duel a day, answered on its card, wider than it is high so that the page goes on under it. It is the same card as my next duel, with its question at the bottom. It stays, whole, with the faces of those who are with me in the corner that it frees: who they are comes after my choice, never before. A touch on it then goes on with the duels of its ranking, as its arrow says. "Chloe loves this one" is heard where it is, without opening anything.

**The song of the day** is the same for everyone, over the whole width, and its cover melts into the page. One line under it is about me: the friend who ranks it, the place that I give it, or a song of the same artist among my first ones.

**A group whose ranking changed** shows the three songs that moved the most, wherever they are in it, with their place and how many they won or lost in a week, and who played: [what it takes](social-rules.md).

"From your friends" is what they rank, [the latest first](social-rules.md#what-friends-ranked-lately), three lines at most, all of the same shape: the cover, the title, one line about it, then the faces of who ranked it. On a music of mine, that line says how much we agree, and a touch puts their ranking next to mine. On another, it begins with "New to you", in purple: a touch opens their ranking, to hear it and rank it too. "You might like" is the row [of the site](pages.md#home), with its reasons. What only looks at the past, such as figures, days in a row or memories, stays out: one would look at it once. A row that goes on to the side needs enough to fill the screen; a single mix takes the whole width instead.

**Nothing suggested comes back once it was put away**, on any page. A cover has "Not interested" in the menu of a long press; a person, and each music on someone's page, a small ✕ in a corner. Another takes its place at once. No question first: "Undo" stays at the bottom of the screen for a few seconds.

Each part has a heading, all in one size, then something to look at that is already what it opens: the cover, its record, and beside them what there is to say. A favourite that stands out is seen on a line, where the songs of its album are points close together and its cover is alone at the end,
before a word is read. A sentence alone never opens anything.

**The duel.** A square card, as a cover is, so that no picture loses its proportions: cut in two by a seam that leans one way, then the other, a song on each side, its title in the corner. On an album both sides are the
same cover, and the choice makes it whole again. On a playlist, two covers meet there. A title may go over the other side, to be as large as it can. What it ends with in brackets is gone when it does not help to choose: who else sings, an edition, "(Remastered 2009)", or what both titles have, "(Taylor's Version)". What says how the song is heard, "(Live)", or belongs to its name goes on its own line under it, smaller; all of it stays when nothing else tells the two titles apart. The ranking keeps the whole titles, and a screen reader says them. When both are long, the taller one shrinks: they never touch, on the smallest iPhone either. The next card already waits behind.

Lino's rule: a touch plays, a swipe chooses.

| Gesture | What it does |
|---|---|
| touch a cover | plays it, or stops it; never chooses. The cover is the one under the finger, on its side of the seam, which leans |
| hold a cover, either side | the song being heard goes twice as fast until the finger leaves, "Speed ×2" says so; the same finger can then choose |
| swipe towards a song | the seam follows the finger, the other song goes dark; let go past "This one", or with a quick flick, it is chosen |
| swipe further | much better. The first three times, a few words under the card say what it does and how far to swipe (`mobile/src/duel/strong-tip.tsx`) |
| move up | nothing in the duel; scrolls Home |
| pull down from anywhere | leaves: the screen follows the finger and shows the page it came from. The same for a record won, a pause and the end of a mix |
| the arrow, at the top left | leaves for the one of the five pages that was open, whatever is in between; there over a pause and a record too |

On Home, the small card is swiped in the same way; a swipe anywhere else on the page still goes to the next one. With VoiceOver, a cover offers "Play" and "Choose" apart.

**The duels are played in music.** One of the two songs starts by itself, with the first duel and with each one after it, in a mix and in the final too. The side is drawn, since [the song heard first may have an advantage](ranking/answers.md). When it ends, the
other one plays, back and forth. The song chosen goes on while its result shows, the other one stops at once; the next duel then brings its own, loaded ahead, that after a pause too. A touch on the cover that plays stops it, and the next duels stay silent until a cover is touched again: headphones unplugged
or a call count as that touch. A new session, an hour later, plays again. A song that cannot be heard leaves its turn to the other one, and its side of the card says so: one still answers. Nothing starts by itself on the small card of Home, which nobody asked for, nor with VoiceOver, whose voice it would cover.

**While one listens**, over the whole screen, there is something to look at, and nothing that weighs on the choice. After four seconds with the same song, one quiet line comes under
the card: the year and the place of the song in its album, or the name of the album and its year when the ranking has several; never what others think of it. It opens the song on Deezer: no gesture on the cover does, all are taken. The eyes come up behind the card at the same moment, between the two songs. They look at the other song, then at the one heard, nod to a calm beat of their own, and watch where the finger goes.
Touched, they play one of their moods, and now and then duck behind the card first. With the answer, they look at the song chosen, jump and dive: they are pleased, whatever it is. They do not follow the sound: to give it, the iPhone changes how the song is played while it plays, which cuts it, and Android would ask for the microphone. Where the card leaves them no room, they do not come. The card does not turn with the phone: drawing it again and again took ten times more of the processor than a duel in silence.

The screen stays on while a duel is there, since one listens without touching it; after ten minutes without a touch, the phone sleeps as usual.

The name of the album or of the playlist, at the top, leads to its page, the whole one: a small arrow says so. When the duels were opened from that page, it goes back to it. The arrow beside it never leads there, which would do the same: it goes out, to the last of the five pages. In a mix, the title keeps its list, and the
name under it opens the ranking. The final has no such name.

"Much better" is felt in the cover itself: it is struck, rings of light leave the finger like the grooves of a record, and the title jumps.

What makes one want another one, without points:

- **The next record comes closer** with each duel. Everywhere, a bar or a ring is in the colour of what one has, not of what comes next: purple until gold, then gold until platinum. Only the word names the metal to come.
- **Each answer says what it changed**, from the first duel: the winner takes its place among its neighbours, under the card. It goes on while the next duel is already there.
- **What is at stake is said before**: "First place at stake". Never which of the two is ahead, which would weigh on the choice.

**The bottom of the duel.** Three round buttons, each with its sign and one word: "Undo", always in its place and pale when there is nothing to undo, "Equal" in the middle as between the two songs, and "Skip". After "Undo", the duel that comes back says what the answer was, until another one is given: "Your choice" or "Much better" next to the title of the song chosen, or a ring around "Equal" or "Skip". The first three times that one stays ten seconds in front of a duel, a few words under the card say what these two are for.

**One thing to learn at a time.** The first two answers over the whole screen are confirmed, not that of the small card of Home, which leaves for the duels, and nothing else is explained meanwhile. Then what "Equal" and "Skip" are for, and what a "much better" does, the first three times one makes it, are never told less than three choices apart: what comes too early waits for its next occasion. Neither is told to whoever did it in the [practice duels](#what-changes-the-most).

**What stays unused is told, later.** Someone new, under sixty duels in all, who makes no "much better" in 20 duels sees how far to swipe, and after 10 that a cover held goes twice as fast. For everyone, it takes 100 duels without "much better", or without "Equal". Twice at most, once for the speed, and never for "Skip": not needing it is good news. All of it is in `mobile/src/duel/lessons.ts`, so that two explanations never come close together.

**Nobody waits.** The next two duels are ready behind the card, and the answers leave on their own: without a network, one goes on with those two, and nothing is lost. The result shows for a third of a second, twice as
long for "much better", and a new swipe does not even wait for that.

Left to test on a real phone: the distances of the swipe, and whether the movement stays smooth.

Above them, how far the next record is: a sentence and a short bar, both centred, with nothing at the end of the bar that would pull it to one side. After an answer, in a ranking as in a mix, the three places around the winner (after "Equal", around the song that gained the most, if any moved) take
their place, and it climbs there: Lino loves this short animation, it stays. No record under the duel: Lino tried it with and without.

**The wall of Search.** Covers edge to edge, some twice as large, and never cut. They are drawn among [all the albums that are on Choosy](pages.md#search), and it goes on as long as one scrolls. Others take their place when I come back to it after ten minutes, or pull it down, never while I look at it. Those already in my music are not there: one comes here for what is new. They are found by typing, or in Music.

Touching the field opens the search in its own state: the field ready, bringing one's music from Deezer, pasting a link, and what was opened lately. What is found comes in one list: my music, people, groups, the albums ranked here, then those of Deezer. A row of choices above it, "All", "Albums", "My music", "People" and "Groups", keeps one kind only, with more of it. A cover touched opens
the album: its songs in their order, and everyone's ranking only when asked, so that it does not weigh on mine. It comes by itself once I have begun to rank the album.

**Bringing music from Deezer.** The link of a profile, asked once, then the same wall as the first minute, with the names under the covers: playlists or albums, side by side with how many there are, and the playlists that one only follows apart. It opens on the playlists, which people missed, unless there are fewer than four of them and more albums. A playlist that is missing is private on Deezer: under the wall, a line says to make it public, and it is there on the way back, without anything to touch. Pulling the wall down asks again too. Where the link is, four
small drawings show it, after the real screens of Deezer: drawn, since a real one shows someone and their music. One touches what one wants to rank, and one button starts with the first while the others are added behind.
As soon as a playlist is picked, a switch above the button says whether it will show on my page: on, unless it is my favourite tracks, which are [hidden at first](social-rules.md#who-sees-a-profile). A playlist that comes by a link asks the same in a question of the system.

**The top of Music.** Albums and playlists are in one list, what one played last first: one mostly opens this page to go on with something. So there is no choice between the two up there, only the title, *Music*, and the glass with the search
and the button that adds music. They stay when one goes down the list. A playlist says that it is one under its name.

Under the title, one line goes up with the list: the order, what is shown, and the covers. The first two are a word with an icon, which opens its list; the word turns white when it is not the usual one.
What is shown is albums or playlists only, and one step: not started, started, gold, platinum, diamond. A step follows the colour of the bars, so that each album is in one place only: *started* stops at the first record.

Dropped, after a drawing of each: a button of two states, or the two words, to go from albums to playlists; the two as the title with two menus under it, too much in little room; everything behind a touch on the title, which someone new
would not find; the filters all written on a line; one panel with the filter and the order side by side; a bar of choices above the tabs, a second menu on top of the first; and the list in groups by record.

What is typed or chosen on Music, Search and a ranking is forgotten after half an hour away, all at once, and the page is back at its top: a filter that one forgot looks like music that disappeared. The order and the filters go, not the choice between lines and covers, which is a taste (`mobile/src/pages/forget.ts`).

The search is in my own music only, albums and playlists together: titles first, then artists, then songs with the place I gave them, and a way to the search of everything when nothing is found. The other button opens the search of everything.

The icons of an [album](brand/aside/kind-album.svg) and of a [playlist](brand/aside/kind-playlist.svg) are kept aside, here and in the design system with the button of two states, which was not chosen for Music.

**The corners of a cover.** Nearly square, as a real one is: 4 px in a line, 6 px among the covers of Music. A large round cuts the picture and makes it look like the icon of an app. What is touched stays round: the two are told apart at once. The card of
the duels keeps its own corners, since it is held and thrown.

**The lines of Music.** As compact as in Deezer, which Lino gave as an example: a small cover, the title, the artist or the number of songs, the bar of progress, the record won in its skin, if there is one, and three dots for what else can be done. The page is the same
whatever the filter, which only takes lines away: an earlier version opened on a shelf of large covers and changed its shape with each filter, and the filters were hard to understand. The button of the order turns
the lines into covers, three to a row and close to each other, with the bar on them and the name on one line, so that all the rows are as high. Lino chose it among seven looks.
What is [archived](ranking-rules.md#archived-rankings) is one more choice at the end of the filters, there only once something is.

**No record behind a cover.** Nowhere, in the app, on the site or in a picture that is sent: a cover is shown alone, and nothing slides out of it as from a sleeve. A record is only seen for itself: in its ring, at the end of a line of Music, or on the screen that gives it.

**The eyes.** On a phone they come only when they have something to say, and leave: at the pause, on the link of a friend, on a page with nothing yet, above a page pulled down. Never on an answer, which comes too often. The [mascot](brand/mascot.md#intention) is
a presence that must never be in the way; the site has room for that at all times, a phone has not, and eyes that are always there are no longer seen. The icon of the app already says whose it is.

**The sound.** On a phone it is never sure. Opening the app cuts nothing: the music of another app stops with the first duel, or the first preview touched, once, and comes back when one leaves. In silent mode, what starts by itself says nothing, and a preview that is touched is heard. A song
never starts nor stops dead, two are never heard together, and it stops when headphones are unplugged, when a call comes and when one leaves the screen. A duel must be as good without any sound: the title, then the cover, are enough to remember a song one loves.
A song that is on the phone starts at once: the one that a finger will want to compare, and the one of the next duel, are loaded while another is heard. On Home, those of the next duel are loaded a moment after the page, then the song of the day, once nothing else is left to load. A song that is not there yet is played as it comes, never waited for whole, and the others leave it the network until it is heard. The links of Deezer live 15 minutes: one that is over is asked again without being tried.
Wherever a song is played, one knows where it is: nothing when it starts at once, three dots where the bars will be when it takes longer (`mobile/src/design/bars.tsx`), and "Cannot be heard for now" in place of its second line when it fails, until it is tried again or one leaves.
On the page of an album or of a playlist, the end of a song starts the next one shown, down to the last, past those that cannot be heard; not under another screen.

**Show the ratings.** The app shows no rating, since the order says enough. For those who like figures, a switch in the settings, off at first, adds them, but "Track by track", which is a drawing of the ratings, always has them: the rating at the right of each song in every ranking, that of the moment touched on the chart, and under each place in the sheet of a song.
For everyone, whose ranking has no rating, it is how popular the song is out of ten, as on the site. After an answer, the line of the winner says each change beside what it changed: the places it went up next to its place, the points it won next to its rating. Never on the two cards before the choice. It is kept on the phone, not in the account. It is also asked once, [right after an account is made](pages.md#the-numbers).

**A ranking**, the page of an album or a playlist. The cover at the top left with the ring of the progress and the record on its corner, its name large beside it, then in words what I have and what comes next. A touch takes [the record in the hand](#what-changes-the-most); on the ring, it says how far the next record is, in a bubble. The name of the artist opens [all their albums](pages.md#the-albums-of-an-artist). "Keep ranking"
stays at the bottom, under the thumb.

- **Whose ranking it is**, as a face each: mine, the one we make together, the friends who rank it, the closest taste first, then everyone's, a planet in the colours of the map of tastes. From me to the whole world: what is mine comes first, and nobody I know comes after strangers. Five places at most, which every iPhone shows without scrolling: when they are more, the last one says how many, "4 more", and opens a sheet with all of them, each with what is known of it. The one chosen there takes the last face, and keeps it. A touch changes the order, and each song goes to its new place. A
  friend whose answer I have not seen yet has a purple ring, and opens the reveal instead. The page opens on mine.
- **A music that friends rank too has a ranking of ours, by itself**, album or playlist: nobody is asked, since they already show me theirs. "Friends", next to mine, is one [common ranking made from all our duels](social-rules.md#the-ranking-friends-make-together), not an average of our rankings. Its sign, two people, has the colours of the friends who count there, without mine. These are the exact colours of their drawings, so that one friend alone makes a gradient too, and none is so bright that the white sign is lost on it (`mobile/src/people/colours.ts`). Its title is the names of those who count, "Bob, Chloé and me", since they differ with who looks. It has its chart over time, as mine does, without a date nor who played which duel. A friend with too few duels to count only has their face, and joins by playing.
- **Nothing to launch to compare.** On the ranking of someone else, an arrow under each rank says how many places the song is above or below where I have it, as in the charts. The line under the title says so, "Compared with me", and a touch on it changes whom, or takes the arrows away. The choice stays from one face to the next.
- **At the top, no word for what the page already shows**: neither "playlist", nor how many duels are left before the next record, which the ring says, nor the names of those who rank it with me, whose faces are right under. A screen reader still hears how far the record is. This is for this page only: the lists keep these words.
- **The songs**: rows of one size, whatever the place, since the order says enough, and the numbers of the first three are only bolder. A playlist shows the cover and the artist of each song; an album, whose songs share one cover, only their titles. No other column, unless two rankings are compared or [the numbers](#what-changes-the-most) are shown. A favourite that stands out
  says "Far ahead of the others" under its name. The songs that no duel has met yet are at the end, in grey, with a dash instead of a number: no line says why, except to a screen reader.
- **A group that ranks it** is in the row too, after "Friends": up to four of its faces, in one circle that they share.
- **How many people rank it** is under the name, from two on: a small sign and the number, never the list. A touch says it in words, "277 people rank this album", in a bubble that also opens by itself once, the first time.
- **The logo of Deezer** at the top, in white, opens the whole album or playlist there: one sees where it leads. The first time, a bubble says so. It is never there together with that of the number of people, which waits for another page.
- **The three dots of a song**: the place each of us gives it, the duels it won, and whether it is too close to another to be sure. The site joins the [tied songs](ranking-rules.md#tied-for-now) with a bracket; here it is a sentence, since the sign had to be explained.
- **The chart** opens over the list, with the button beside the title, and the list follows the finger. "Over time" takes the ranking back to any moment, from the first duel. The moment stays once the finger has left, to look at the list, and "Today", at the end of the line, becomes the button that comes back to it. Behind the first five songs, it draws two hundred curves at most, from the best to the last: more would be a band of one colour. "Track by track" has the songs in the order of the album, with my ranking dotted behind that of someone else.
- **Not ranked yet**, by me or by anyone: the songs in the order of the album or of the playlist, without numbers, even when only a group proposes it, and "Rank it". The opinion of the others is a touch away, never shown first.
- **Inviting** is at the end of the faces, a "+", or at the end of their list when they are too many: one sheet that goes on in steps, each with one thing to do and the way back. First the faces of the friends, chosen with a touch, and under them what to do with those chosen; without any, "Link", "Group" and "Story" ([what each does](pages.md#around-the-ranking)). The faces keep two rows, whatever a search finds, so that nothing moves under the finger. The same choice of friends serves to make a group and to invite to one. When nobody else ranks it, there is no row of faces, since mine alone says nothing: the "+" says "Rank it with a friend" instead. Without a friend yet, only the three ways are there. The other actions are in the three dots at the top, the ones that lose something apart from the rest. A playlist, which can be long, has a search beside them.

**The page of an album** says who [asks me to rank it](social-rules.md#asking-a-friend), and its button answers them. One that I do not rank is the same page: the same faces, on the songs in their order, and "Rank it".

**Sending a link.** On an iPhone the link goes alone, without words: beside words, AirDrop sends a file of text that opens nothing. Messages draw the page behind the link, which says who asks and what. An email takes the words as its subject.

**A face.** It opens the page of the person wherever the rest of the line leads elsewhere, or nowhere. Two exceptions: where faces are choices, whose ranking to see or whom to ask, and where several share one touch.

**A link from a friend.** Their face, the cover and one button that starts the duels, without an account. The answer comes at the first pause of the duels: a guest first says their name, so that the sender recognises them. Then the two faces, a second of silence, the figure that climbs quickly, then more and more slowly, and the songs that say why. The sender sees the same moment, from Home or from the face with a purple ring.

In Music, a playlist is known by its first four covers.

**People.** One comes for one's friends, so the page is their list, the closest taste first, each with a line and the figure. The line is what is most worth saying of them: a song that both love, a diamond of theirs, an album that divides, or "Rank something in common"; two in a row are never of the same kind. Nothing is written above the figure. Five of them; "See all 14", at the right of the title, opens the others: it is in sight at once, and the rest of the page stays within reach. No tabs.

- All my friends have a screen of their own: the same lines, tighter. An order to choose, never a filter, so that nobody disappears: closest taste, most different, most music in common, best records, newest, name. The line under each name then says what the order looks at: "6 albums in common", "1 diamond, 2 platinum", "Friends since March". A name that no friend has is searched on Choosy in one touch. In both lists come first who answered my link, then the friends of this week whom nothing compares yet, the latest first.
- What waits for an answer is above the list, and only then: a request, an invitation to a group, or an album that a friend [asks me to rank](social-rules.md#asking-a-friend). Each takes one line, whatever its kind: what it is about, who sends it, a cross without a ground that puts it away, and in purple the sign of what a yes does, a tick, or the sign of the duels. Only "Compare" is a word, once everything is ranked. A single one is on a ground of its own, answered here. From two on, those of a kind are one line instead, "3 friend requests", with a few faces, so that my friends stay in sight however many wait. It opens all of them, "Friend requests" or "They ask you to rank", a line each, answered in one touch. Someone who answered my link is the first of the list, with "Reveal" in place of the figure.
- The map of tastes is a card with its name, and what it says of me in a sentence. It opens the whole map. The sentence says plainly whether many or few people share my taste, the [same words as on the site](../shared/src/rarity.ts), and never as a reproach: niche is not better than mainstream, and no figure ranks one against the other here.
- At the end of the list, people one could get along with: those with friends in common first, then those with the same taste. The same sign is on each one, a person and a plus, rather than a word on every line; once touched it has a tick and loses its ground, and touched again it takes the request back.
- The button at the top adds someone: a field for a name and, before the first letter, a link to send, then the same people. A name that finds nobody offers the link again, since they can play without an account.
- Without a friend yet: the eyes, "Challenge a friend", then the people one could get along with.

**A person.** Their picture and their name first, large, at the top left, in line: where anyone looks for them, whatever the case, a closed profile included. The name goes up into the bar once it is out of sight.

Then "do we hear the same thing?", in one card: the figure, and a few words that say what it feels like, from "Opposites attract" to "Wanna get married?", the [same as on the site](../shared/src/compatibility.ts). Under it, one song that both love and one that divides, each under its title in words, with the place each of us gives
it. A touch plays it; "More songs" opens the others in place. When we hardly agree, what divides comes first; when nothing really does, it is not there. The card has the colours of the two pictures.

Then their favourites, their records, their skins, and all their music in covers, with the record they have on each. Those I ranked too come first and say how much we agree on them; a cover opens the ranking of this person, next to mine.

- Right under it, one music each. For me, what this person went the furthest on among what I have not begun: a touch opens their ranking, where it can be heard, and "Rank it" starts mine. For a friend, what I ranked best and they do not rank, to [ask for](social-rules.md#asking-a-friend). Beside each cover, one line says why: "Platinum record" for theirs, "Your platinum record" for mine. A ✕ puts one away, for this friend only when it was for them, and the next one takes its place. The title follows our tastes: "Made for you both", "Change each other’s mind", or "Get to know each other" when nothing compares us yet.
- Their records: as on my own page, each in their skin and hung on its cover, but one row only, the rarest three, then "See all 8". A touch takes one in the hand, and leads to their ranking.
- Their skins: one card, with those I don't have yet in front and how many they are. It opens the list of what they found, each with the feat that earns it: first "You don't have these yet", then "You both have these". Someone else's skin is a reason to play, once one knows how to get it.

- Two buttons at the top: write to them, on the networks they gave, and the three dots, to remove a friend, block or report.
- Not a friend yet: the same page, with "Add friend" right under the name. Touched again, it takes the request back.
- Nothing in common: one thing to rank too, in place of the card, or a word when they ranked nothing yet. "3 friends in common" is under the name of someone I don't know. A closed profile: "Private profile" and "Add friend".

Dropped, after a drawing of each: the songs spread between the two faces, what both love in the middle, since someone new had to work out why each cover was where it was, and it took the whole screen; and the five favourites as large as the screen, before
the person.

**Me.** What I would show of myself. It starts as the page of someone else does, my picture and my name large at the top left, so that I know what others see. My music is not there: it has its own tab.

- The picture changes with a touch; a small pencil says so. Under the name, one figure only, how many duels since when. In the glass, sharing my page, or a story of my favourites, and the settings.
- My favourites: the number one large, in the light of its cover, and the four others under it, all in sight. A touch plays them, which a small sign says on the first; the others have their place there, on the cover. "Replay the final" is at the right of the title. As long as the final is closed, one line says how many rankings open it.
- My records: the rarest six, each hung on its cover, which stays in sight: the skin says what I won, the cover on what, and its title is whole under it. The metal is not written: its colour says it, and the record in the hand names it. Then "See all 15". A touch takes one in the hand, as large as the screen: it leans under the finger, leads to its ranking,
  and changes its skin.
- My skins: one card, with its name in it, that says what they are for, and opens [them all](#what-changes-the-most). It has no button of its own, since the whole of it is one. A row of them, drawn first, looked like the records a second time.
- Skins just won are told right under my name, in the same line as on Home: the red dot led here, and what it is about must be in sight, with the same dot on it.
- Without a record yet: the way to the first one, and nothing else but the skins just won, if there are some. Without an account, the button to create one is under the name, only once there are duels to keep, with how long they are kept without it.
- Whoever left the sign-up before the end finds here what it would have asked: "Choose your name", as long as theirs is the one drawn for them, and, after twenty duels, whether the ratings should show. A guest gets this last question too, once.
- Sending my page, or a story that leads to it, when it is closed: the phone asks first whether to [open it for a day](social-rules.md#who-sees-a-profile). Until when is then written under my name, and closing it sooner is in the settings.

**The map of tastes.** The whole screen, opened on me and those around me rather than on everyone. The words about niche and mainstream come first, over the top of it, with the line where my friends are, and a button to share them. They leave as soon as a finger moves the map,
and come back with "Find me". Two fingers go from the cloud of everyone to each person; one touch does it too when nobody can be told apart yet. A person touched comes at the bottom, while the map stays alive behind: how much we agree, the song that says why, and the way to
their page. Pulled down, they go. The map never shows only the void above or under the crowd.

**My skins.** Those just won are named when one stops playing, on a record won, at the pause and at the end of a mix, then on Home; a touch opens this screen on their half, where they come first, marked "New". What I wear, large, at the top: the gold, the diamond and the platinum, with the name of the skin and the feat that earned it, ticked. Under it, all I have, four in a row: a touch wears one, at once, everywhere, and the records above change. Then "To find", the outline of each other skin and how to get it, from the easiest to the hardest, as [on the site](pages.md#collection): no count, no progress.

- First among them, "One of each": four skins in the room of one, and [a different skin on each record](ranking-rules.md#skins). The three at the top are then of three skins.
- The records and the eyes are two halves of the same screen. The eyes still to find sleep.
- One record can have its own skin: from the record in the hand, "Change its skin" lays them out under it, to try on. The first one, "Like the others" or "One of each", has it follow what is worn again.
- In the app, the record in the hand turns with the finger, and the metal catches the light as the phone tilts. A touch on it plays the animation of its skin; a touch beside it closes it, as the cross does. Mine has a button to share it, at the top right.

**The stories.** The same images as [on the site](pages.md#stories), drawn by the phone. The button is where there is something to show: at the top right of a record in the hand, of the answers to a link, of an agreement just revealed, of the five favourites and of the map; in the sheet that invites, for a
ranking. The image takes the screen, with one button under it that opens the menu of the phone; the link is copied along.

**The widget.** On the home screen of the phone, small or medium: one thing to do, which changes through the day. One turn out of two, the next duel, on the same music as the one of Home. Between two duels, one of these: the album of the week until its record is won, my mix, an album to discover;
and, coming back twice as often, a final that waits, or a record ten duels away at most. A touch opens exactly what is shown, the app closed or open: that very duel, first in line. On the lock screen, a ring: how many duels are left before the next record.

- The small one is the picture, from edge to edge, with its words over it. In the medium one the picture is as large as it can be without touching the edges, on a plain ground: the words read as well beside any cover. What it is about is at the top, large; never more than two short lines, broken where one would pause; at the bottom the title and a line, never on two lines each, then how far the record is.
- A long touch, then "Edit Widget", gives the choice of what it shows (from iOS 17): all of it through the day, or only duels, the album of the week, the mix or albums to discover. The album of the week then stays once its record is won. When what was chosen has nothing to show, the widget goes back to all of it. Several widgets may each show something else.
- It never plays nor answers: a widget knows no swipe, and a touch by mistake would count. Its only button gives another discovery, without opening the app (from iOS 17).
- It lives without the app: a new turn every three hours, by the clock, with five duels and five discoveries. The app renews them when it opens, after duels and when one leaves it. A duel answered is not shown again.
- With nothing to rank, the album of the week, which changes by itself on Monday for four weeks. Signed out, nothing of the account stays: the eyes, the question, and a way in.
- What friends did is not there yet: the app would have to be opened to know it.
- It speaks the language of the app; signed out, and where one chooses a widget, that of the phone.
- Dark, as the app. When the phone gives a tint or glass to its widgets, the ground goes away and the covers keep their colours.

**How it works.** The short version: what each answer does, where the ratings come from, how a duel is chosen, what a record takes, and a word on the rest, then a button to the site for the details. It opens from the settings and from the end of a ranking.

**The mix.** It is the first of the rings at the top of Home, made of my own covers: always at the same place, one touch. Lower on the page, each kind of mix has the covers of its first four rankings in a row, none twice when there are fewer, so that one sees that there are several. Both are there from two rankings on. The duels start at once, each from another album, named under the title. The title opens the other kinds of mix, the same as [on
the site](pages.md#mix). It ends on what it moved: how far each ranking is from its next record, and another mix. Now and then, one quiet line under it asks for [an idea](pages.md#mix).

**The first minute.** Four short pages first, turned with a finger or a button, and "Skip": the ranking one gets, the records, then two on friends, whom one challenges and who hear the same. Lino's decision, on 2026-12-29: without a word, people did not understand what the app was for.
Then practice duels, between songs that everyone knows (`mobile/src/first/practice.tsx`): one does each thing once rather than reading about it, listen, choose, much better, equal or skip, undo, leave, and each button comes with its step. They do not count, a cross passes them, and "How it works" opens them again. Such duels had gone on 2026-12-29, for one's own music to come sooner; Lino asked for them on 2026-12-31, since people did not find the gestures alone. Whoever makes an account first has them too, before the question of the music; whoever already chose on this phone, or follows a link, never. Then one question alone on its page: is your music on Deezer? Yes opens the import; no, a wall of albums one knows
by heart, to touch, not to type. One then arrives on Home, not in a duel: the albums picked are there, in the rings, those still being added pale until they are ready, each in its place, and "Your first duel" on the first one is the only thing to do: one line asks which song one prefers and says to swipe, the card shows the movement, and a button under it starts for whoever does not dare to touch it. Until
one has chosen once, the card names the song that the finger goes to, and the first two answers over the whole screen stay long enough to be seen, the cover chosen alone with its name: nobody has to guess which side won. Music picked from Deezer arrives in the same way when there was none before; for whoever already has some,
the first duel of what was added opens. For whoever comes back to the wall later, the way to Deezer is above it, in colour: at its end, nobody saw it. The account is only offered when there is something to keep: at the end of the first set of duels, with what it brings, in place of other music to rank, on the first record, on Me, and in the settings. That first pause says nothing of the skins just won, which Home tells later. A ranking without a record says at its top that it is only a sketch, and how many duels are left before gold. Back on the five pages after the first duels, someone new sees the next page look in, once, with a line that says that a swipe changes page, unless a finger found it before. No story is offered before a first record.

**From Deezer.** Deezer only gives the link of a profile, and only if this profile is public. That is asked before anything else, since nobody reads it beside a button: whoever has a private one sees where to open it, and copies the number of their account on the same page of Deezer, which is enough for Choosy: one visit does it all. Whoever does not know goes on. A link that turns out to be private is
kept, and opened again once it can be: nothing is done twice. What to touch in Deezer shows all at once, two drawings and a few lines, and never one step after the other: one has to remember it there, and would come back to look. The shortest way does not come back at all: in the share
menu of Deezer, Choosy takes the link itself. Else it is copied, and "Paste the link" is here; there is a field to fill only when the phone does not let the app read what was copied. What the profile holds is then one wall, with one choice at its top, playlists or albums: the playlists
of others that one follows come after one's own, under their name, rather than behind a second choice.

**Creating an account, and signing in.** The first real meeting with the eyes: large, in the middle, they stand on the edge of a panel and [keep company](brand/mascot.md#creating-an-account). The panel is at the bottom, under the thumb, as high as what it holds. The keyboard lifts it, and the eyes take the size that the room left allows: the question, its field and its button always stay in sight.

- One thing at a time, centred: never two fields, nor a field beside other ways in. One large field and one button, which turns purple once there is something to send.
- The first page has no field: what an account is for, the button of Apple, "Continue with email", and the way to the other page, "I have an account" or "Create an account". With Apple, only the name is missing, already filled with the one that Apple gives. Apple draws the words of its button, in a button of our size: they are as large as those of the others.
- Then the email, which says whether there is an account: its password is asked if so, whichever page one came from. Someone who came to sign in with an unknown address is told, and may create an account with it.
- For a new account, the password, then the name, with dots that count them. The account exists once the password is given, so that closing the last question loses nothing. The end asks about [the numbers](pages.md#the-numbers).
- Signing in from a guest's phone says in one sentence that what the guest ranked [comes along](social-rules.md#guests).

**Groups.** "My groups" is on People, before the friends, the latest five with the way to all of them, and a way to make one: its people, then its name. [Its page](pages.md#group) has the look of a ranking: up to four of its faces in one circle, with its name, at the top left; then two sides, its rankings and its members. On the first, what is proposed stays low, so that the podiums of what they share show without scrolling; the way to propose is a word in its heading, and no large button competes with "Rank". On the second, "Invite a friend" is the first line, so that no button hides the last members; the only large button at the bottom is "Join", for whoever is not in it. As long as nothing is shared, the first side shows what the group could begin with: covers from my own music, each proposed in one touch. People are never on it: they have their side. The same is in the menu of each of its rankings. A person shows theirs on their page.

**The settings.** Lines that go together share one ground; each has a sign, and shows at its right what is chosen, so that the page is read without opening anything. A sentence stands under a group only when it says what a choice does. From top to bottom:

- Me: my picture, my name and my email open my account. A guest has the button to create one instead, and neither of the next two.
- Who sees my page, in the menu of the system, with what the choice does under it; and being suggested to others, unless nobody sees my page.
- The people blocked, if any.
- What this phone keeps: [Show the ratings](#what-changes-the-most); the [notifications](social-rules.md#what-a-phone-is-told), on their own page, with a switch for each kind ("My friends", "My music", "My duels of the day"; a guest has all but the first); the language, that of the phone until another one is chosen, and the screens change at once.
- How it works, [ideas and help](pages.md#settings), each on its own sheet, and the privacy page of the site.
- "Admin", for those who [run Choosy](social-rules.md#administrators) only.
- Signing out.

My account holds the picture, the name, the email, the password and the networks, each changed on its own sheet. Deleting it is there too, last, away from what one changes every day: it asks for the password, or for Apple when there is [none](social-rules.md#signing-in-with-apple). The margin of the ratings is a setting of the site only.

**The admin pages.** One opens them on a phone to know whether something waits, and whether all is well. So the first screen says how many people were reported and how many messages came, then the four main figures, each with how it moved; the rest is one line each, behind.

- One figure a line, never a table. A touch opens its days on a screen of their own, where a finger goes along the bars and the day under it is read above. The period is the same on all of these screens.
- A person reported, or a message, is a card with what was said and what can be done. Their name leads to their page.
- The album of the week and the song of the day are lists, the current one first and larger; what can be done is in the menu of each line, and the search takes the whole screen.
- **What does not come back asks first**: closing reports or a message, which erases them, suspending, and changing what everyone has on Home at this moment. Restoring someone, or changing what is only planned, does not ask. Deleting a music for everyone is where it already was, in the menu of its ranking.

## What stays on the site

The formulas of the maths and their figures, sorting one's music by columns, reading long lists with all their columns. The app has the short version, and a link.

## To decide

| Question | Why it matters | Proposed |
|---|---|---|
| Dark only, as on the site? | the covers bring the colour, and it is the character of Choosy | yes |
