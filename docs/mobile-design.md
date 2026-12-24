# The mobile app: how it is designed

The phone app is thought again from what a person does with a phone, not drawn from the pages of the site. It shares the rules and the
logic of the web ([`mobile-plan.md`](mobile-plan.md)), never a layout. [`pages.md`](pages.md) says what a feature does; how it looks and is used on a phone is decided
here, then in the description of each screen.

## Before drawing a screen

Five questions, answered in a few lines, then a drawing that Lino agrees to. No screen is built before.

1. What does the person come here for, in one sentence? That takes the first screen, without scrolling.
2. What of the web page does not serve it? It goes one level deeper, or away. Leaving something out is a normal answer.
3. What is the gesture, and which visible control does the same for someone who does not guess it?
4. What shows in the first instant, before the network answers?
5. What does a phone allow here that a computer does not: a thumb, a vibration, a tilt, the share menu, a notification?

The way to it is in the [plan](mobile-plan.md#step-2-the-design): at least two directions that really differ for each important screen, tried in the hand, and
the reason why one was kept. A screen that looks like its web page, only narrower, has not been thought: start again.

## Less on the screen

- One main action for each screen, and one subject.
- What is secondary opens on demand: a sheet, a menu held under the finger, the next screen.
- A figure stays only if it changes what one does next. The others are in the detail.
- The content reaches the edges of the screen. Titles and bars shrink while scrolling.

## Made for fingers

- Nothing to touch is smaller than 44 × 44 points, and two of them never touch each other.
- What is used all the time is at the bottom, under the thumb. What is rare or destructive is far from it, and can be undone or asks first.
- Gestures of the system keep their meaning: from the left edge to go back, down to close a sheet, held for a menu. A swipe of Choosy never takes their place.
- A gesture is never the only way, for VoiceOver and for whoever does not find it.
- There is no hover and no shortcut: what the web says that way is visible, or not said.
- A vibration confirms what matters, a choice, "much better", a record, and nothing else.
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
| The next duel, after the result | already there: never a wait |

- **The network never holds the finger.** The app shows the result of an action, sends it behind, and says so only if it failed. On 2026-12-24, the site
  of `dev` took 1.4 to 4 seconds to save an answer, from far away: on a phone, that wait will be common.
- Lists only draw what is on screen, pictures come at the size they are shown, and heavy calculations leave the thread that draws.
- The app stays usable when the connection drops, and cold in the hand: what moves stops when nobody looks at it.

## What people come for

A proposal, to discuss with Lino, like all that follows. The site is a place where one settles down; a phone is taken out for a moment, with one hand, often without sound.

| The moment | What the app owes them |
|---|---|
| Two minutes to fill, standing, one hand | a duel at once, without choosing anything first; stopping at any time loses nothing |
| An album just listened to, or loved for years | find it in a few touches, then go to the end of its ranking |
| A friend sent a link | playing within seconds, without an account, then "do we hear the same thing?" |
| Side by side with someone | a ranking or an agreement that reads at arm's length, and passes from hand to hand |
| A friend answered | straight to the result, from the notification |
| Curiosity, at night | wander: a person, their favourites, the map |

The first one is probably the most frequent on a phone, which only its use will tell, and the site serves it least: it opens on a page of covers, where one has to choose. The shape of the
app starts from it.

## The shape of the app

**It opens on a home page**, not on a duel: Lino's decision, on 2026-12-24. The two minutes above still hold, so that page has one duty before all others: a duel is one touch
away, under the thumb, on music that needs no choosing. It is not the home page of the site made narrower: that one lists eight kinds of things, this one has a single subject.

Three places at the bottom, and the search next to them, where iOS puts it:

| Place | What it is | What it gathers from the site |
|---|---|---|
| **Home** | what to rank now | Home, the final, the album of the week, who answered my link |
| **Music** | my rankings, as a shelf | Your music, Playlist, Album by everyone, History, Track by track |
| **People** | those who hear like me | Friends, Profile, Compatibility, Invitations, the map |
| Search | one field for everything | Search, Import, Import from a Deezer profile, Add friends |

My picture, at the top, opens what is mine: profile, records and skins, settings.

- **One search instead of four.** Typed text finds albums and people; a pasted link is recognised, whatever it leads to. When a Deezer link was just copied, a
  button offers to paste it, without typing anything.
- **Two levels at most** under each place. Beyond, it is a sheet over what one was looking at, so that one never wonders how to come back.
- **Whose ranking it is replaces the tabs of a ranking**: mine, a friend's, ours, everyone's. That is what people compare. The charts are one level deeper.

The duel has no place at the bottom: it takes the whole screen, over any of the three, and gives back the page it came from.

Rejected: a feed to scroll, which shows a lot and has nothing ranked, when the app exists to ask for [as little as possible](product-vision.md#ranking).

## What changes the most

**Home.** Three directions, to try in [`mobile/home.html`](mobile/home.html):

| | The idea | What it risks |
|---|---|---|
| **One at a time** | a single cover fills the screen like a poster, with the reason why it is there; the next ones wait beside it | one never sees what one has |
| **The shelf** | all one's records stand on a shelf under the thumb, by their spine; sliding along it takes them out one by one, pulling one up starts it | a gesture to discover, so a button does the same; beyond fourteen records, the others only slide in at the ends |
| **Today** | a short page that changes each day and ends: a question already asked, the friend who answered, the album of the week | closest to the page of the site; on a day without news, nearly empty |

**The duel.** Two tracks of an album have the same cover: on the site, the same picture shows twice, and takes most of the page. On a phone it is there once, behind, and
the two titles are what one sees, very large, each in its half. Two covers only when they differ. The thumb does everything without moving: listen, choose, insist. The rest, draw, skip
and undo, is small and at the bottom. The directions to compare: a half for each song; a thumb that slides from anywhere towards one of them; one song at a time, that turns over.
They come from the branch `mobile-ui-test` and the [to-do](todo.md#interactions-à-ajouter).

**The sound.** On a phone it is never sure. The app does not cut the music that someone is already listening to before they ask to hear a preview, says nothing in silent mode unless a preview is touched,
and stops when headphones are unplugged or a call comes. A duel must be as good without any sound: the title, then the cover, are enough to remember a song one loves.

**A ranking.** The first five, large, as something one is proud of and would show; the others follow, tighter. No columns: the rating and the duels of a track are in its detail, since
the place says enough. The history needs width: it is what the phone shows when it is turned on its side.

**A person.** The site gives figures, then lists. The phone answers "do we hear the same thing?": the face, the agreement, the song both love and the one that divides, ready to play. Their five favourites
come next, one at a time, heard as they pass. Everything else is one level deeper.

**The map of tastes.** The whole screen, opened on me and those around me rather than on everyone. Fingers move it, a person touched comes in a sheet at the bottom while the map stays
alive behind. The words about niche and mainstream come first, on their own, as something to share.

**Records and skins.** One at a time, as large as the screen, to turn with the finger; the metal catches the light as the phone tilts. The whole collection is behind it.

**The first minute.** Before there is anything to put on a home page, the app shows a duel between two songs that everyone knows: no welcome, no explanation, no account. After a few, it asks which albums one knows by heart, to touch, not to type. The
account is only offered when there is something to keep.

## What stays on the site

The formulas of the maths and their figures, sorting one's music by columns, comparing long lists side by side. The app has the short version, and a link.

## To decide

| Question | Why it matters | Proposed |
|---|---|---|
| Which home page? | it gives its character to the app | the shelf: everything one has, under one thumb |
| Signing in with Apple | an email and a password are the longest typing of the app | yes, next to the email: it changes the accounts on the server |
| Which notifications? | useful, or uninstalled | only what a person did: an answer to my link, a friend request |
| Dark only, as on the site? | the covers bring the colour, and it is the character of Choosy | yes |
