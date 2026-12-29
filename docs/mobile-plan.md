# The mobile app: the plan

A real mobile app, on iPhone first, then on Android. It will probably become the main way to use Choosy, and the web app stays
the place where ideas are tried first. Why React Native and Expo: [ADR-015](adr/015-mobile-app.md). What the app looks like and how it is used:
[`mobile-design.md`](mobile-design.md), with its interactive drawing, [`mobile/app.html`](mobile/app.html).

**Where it stands.** The code that the site and the app share is in `shared/`. The app opens in Expo Go on a home page with something to play; someone new sees in four short pages what it is, starts with a duel and picks albums, without an account; one finds one's music, its rankings and their charts, searches for more, and goes on with the duels; an album or a playlist is ranked with friends, or with anyone who opens a link; one sees how much one agrees with each friend, and where everyone is on the map of tastes; my page shows my favourites, my records and my skins, the final chooses the first, and most screens make an image for a story. All that the site does is there. The steps below say what is built.

The work is done step by step on the branch `mobile-app`. A step ends with something that Lino can use on a real phone; it is finished when its
"done when" is true, and its boxes are then ticked in the same commit. `dev` is merged into the branch at the start of each step.

## How we build

- **The drawing is the start, not a frontier.** Building shows faults and better ideas. A better detail that follows the principles of `mobile-design.md` is
  built at once, and told to Lino. Lino decides first when it changes what a retained screen is for, removes something, changes a rule of ranking or of
  sharing, or when there is a doubt.
- **The app replaces the drawing, screen after screen.** Once a screen is built, the app is what we look at and correct. `mobile-design.md` follows in the same
  commit; `app.html` does not.
- **What was never drawn is designed in the app**, from the parts already built, then shown to Lino before it is polished: the search, the settings, the final, the map in
  full, changing one's picture, reporting, the story, inviting friends.
- **The system first, by hand what makes Choosy.** Navigation, sheets, menus, keyboards, sharing, vibrations and text sizes come from iOS. Drawn by hand: the duel,
  the records, the eyes, the map.
- **The logic is shared, the screens are not.** What needs neither a page nor a phone moves to `shared/` when the app needs it, with its tests. The web
  loses nothing: its checks pass at each step.
- **The server goes first.** A step starts with what it needs from the API. One API, organised by subject: a route describes a thing, not a screen, and before adding one, look
  for one that is enough. A feature that needs both is published on the site before the app.
- **Nothing closes the door to Android.** What only exists on iPhone has its own file, with a place for the other one.

## What it is made of

| Need | Choice | Why |
|---|---|---|
| Base | Expo SDK 58, TypeScript, in `mobile/`, a third npm workspace | [ADR-015](adr/015-mobile-app.md); one version of React for all, the one that React Native is made with |
| On the phone while we build | Expo Go | it has every native library below: no Apple account, no build, a change shows in a second |
| Navigation | Expo Router: a stack over the five pages | gestures and transitions of iOS, and each screen has an address, for the links |
| The five pages | a list of iOS that stops on each page and our own bar, in the glass of the system (`expo-glass-effect`) | the tab bar of iOS has no swipe from one page to the next, which Lino chose. Plain dark below iOS 26 or with "reduce transparency" |
| Gestures, movements | Gesture Handler and Reanimated | they run beside the code of the app: a slow request never holds the finger |
| Records, eyes, map, light of the covers | Skia | the drawings of the site are SVG and formulas, already written apart from the page |
| Data | TanStack Query and the queries of `shared/`, kept on the phone in SQLite, one line for each answer | the app opens on what it showed last time |
| Session | `expo-secure-store` | the protected storage of the phone |
| Sound | `expo-audio`, behind the same interface as the player of the site | another source can take its place, if Deezer asks for it |
| Long lists, pictures | FlashList, `expo-image` | only what is on screen is drawn |
| The widget | SwiftUI, in `mobile/modules/home-widget`, put in the project by its own plugin at each build | `expo-widgets` draws with the views of `@expo/ui` in an engine of JavaScript beside the app: neither our cut card nor our font, and more memory. Expo Go goes without it |
| Tests | Jest and React Native Testing Library for the screens, Vitest for `shared/` | the usual tools of each side |

The drawings of the records are SVG, of which Skia reads a part only: `shared/src/trophies/moment.test.ts` says which, and fails when a drawing goes past it.

## Step 1: the ground

- [x] `mobile/` opens in the simulator and, by Expo Go, on the iPhone of Lino, over the Wi-Fi. It reads the API of the computer through `shared/`, with a bare sign-in until step 4.
- [x] The device of the app: address of the API, session, player, messages, loading of the covers.
- [x] The language of the app, once for all: colours, type, spacing, the glass buttons, covers, faces, rows, bars and rings, sheets, menus, messages, the three vibrations. One screen, in development only,
      shows them all.
- [x] The five pages, their bar, the stack over them, the swipe between them and the one that goes back, without one taking the place of the other.
- [x] The three risks, tried alone: a record that turns in the hand in several skins, the map with 1,500 people, the glass over covers that scroll.
- [x] Lint, types and tests of `mobile/` run with the others; `README.md` and `CLAUDE.md` say how to run the app.

**Done when** Lino goes through five empty pages on the phone and it already feels like an app of iOS.

## Step 2: the duel

The heart, and what decides whether the app is worth it.

- [x] Server: an answer carries a key made by the phone, so that one sent twice counts once.
- [x] **A choice never waits for the network.** One pair is ready ahead, and the answers leave in order, behind. That pair was chosen without the last answer: measure in
      `backend/simulations/` what the ranking loses. If it is nothing that one can feel, it is kept, and the site can have it too; otherwise Lino decides.
- [x] The card: a touch plays, a swipe chooses, further is "much better". The seam, the light, the climb of the winner. Undo, Equal, Skip.
- [x] The sound: one preview at a time, asked to Deezer by the phone when the server has none; the duels play by themselves, and nothing else cuts the music of someone who did not ask to listen.
- [x] The pause, the end of a dose, a record won, eyes won.
- [x] The mix, with its kinds and its end.
- [x] VoiceOver and "reduce motion", from the start: a gesture added later is a gesture redone.

**Done when** Lino ranks a whole album on the phone, on a connection slowed down on purpose, and wants another one. Lino then writes to Deezer about the [previews](todo.md#conditions-dutilisation-de-deezer).

## Step 3: a ranking, and Music

- [x] The page of an album and of a playlist: the cover and its ring, my ranking, the songs, the three dots of a song, "Keep ranking" under the thumb, the music not ranked yet.
- [x] The two charts, over time and track by track, where the list follows the finger.
- [x] The menu of a ranking: listen on Deezer, update, rename, cover, hide, start over, delete.
- [x] Music: the list, the order, the filters, lines or covers, the search in my own music.

**Done when** everything ranked on the site is found on the phone and can be gone on with, in two touches.

## Step 4: alone from the first opening

- [x] Server: a session lasts as long as the app is used, instead of 24 hours. A change of password still ends all of them.
- [x] The first minute: a duel between two known songs, then the albums one knows by heart. No welcome, no account.
- [x] Search: albums and people in one field, the wall of covers, a pasted link recognised, a Deezer profile to import from.
- [x] Everyone's ranking of an album, and ranking it from there.
- [x] Creating an account, keeping what a guest did, signing in and out, passwords filled in by the phone.
- [x] Settings, and deleting the account.

**Done when** someone who was told nothing goes from the first opening to a first record.

## Step 5: Home

- [x] The rings, the album of the week, the next duel, the mixes, "From your friends", "You might like", the clearest favourite, in the [retained order](mobile-design.md#what-changes-the-most).
- [x] A part whose screen comes later, such as the final or an answer to reveal, joins Home with it.
- [x] Server: what my friends ranked lately among my music, and my favourite that stands out most, with its album.
- [x] Each part alone, then with nothing to say: a new person, someone without friends, someone back after a month.

**Done when** the app opens in under a second on something that one wants to touch, whoever one is.

## Step 6: ranking with others

- [x] Server: the common ranking of an album with my friends, made from all our duels, and its chart from duel to duel, without date or name. Its access goes through `ranked_by_friends`, an
      answer still to reveal waits, and the cost of the chart is measured on a long album. [`social-rules.md`](social-rules.md) and [`ranking-rules.md`](ranking-rules.md) say it; the pages of the site that tell
      the rules will too, once the site shows it.
- [x] The row of faces, from me to the whole world, and comparing with anyone in one touch.
- [x] Shared playlists: "Together", the ranking of each, adding a friend, leaving.
- [x] Inviting: friends, a link, the menu of iOS. Playing from a link, then the reveal, and everyone who answered.

**Done when** two phones rank the same album and each sees the other's songs move to their place.

## Step 7: people

- [x] Server: what the lines of the friends say and what they are ordered by, in one request.
- [x] People: requests, friends, all friends, adding someone, people one could get along with.
- [x] A person: do we hear the same thing, favourites, records, skins, music; their closed profile, or nothing in common.
- [x] Blocking and reporting. Those I blocked are in the settings.
- [x] The map of tastes in full.

**Done when** one goes from a friend to a song that divides us, and back, without wondering where one is.

## Step 8: me

- [x] My page, my picture, my favourites, sharing my page.
- [x] My records, the record in the hand, which turns with the finger and catches the light as the phone tilts. The facets of a diamond one glitter, as on the site.
- [x] My skins and my eyes, each skin with its motion, those still to find.
- [x] The final, from its door on Home to the five favourites.
- [x] The stories, drawn for the phone.
- [x] How it works, the short version.

**Done when** each line of the [table below](#nothing-is-forgotten) is in the app.

## Step 9: what only an app can do

This step needs a build of our own instead of Expo Go, so the Apple developer account of Lino.

- [ ] A link of Choosy opens the app when it is there, the site otherwise. Tried with a build of our own in the simulator, with `choosy://`, the app closed too. Every address of the site already has its screen (`src/device/addresses.ts`). Those that people send open it: an invitation, a group, a person, an album (`frontend/public/.well-known/apple-app-site-association`). The site has to be public with that file before the app is built with it, and another address of the site goes in `associatedDomains` of `app.json`: to try on a real phone.
- [ ] Choosy in the share menu of Deezer: an album or a playlist arrives ready to rank. Built, and tried from Safari: Deezer needs a real phone.
- [ ] Notifications, [few of them](social-rules.md#what-a-phone-is-told). What friends did is sent by our server straight to Apple, with no other company between; what my own music says is planned by the phone. Built, and tried with notices made by the computer, the app closed too: those of friends leave for real once the server has the key of the Apple account (`APPLE_KEY` and its neighbours in `.env.example`).
- [ ] [Signing in with Apple](social-rules.md#signing-in-with-apple). Built, and the server tried with tokens signed by a key of the tests: to try for real, it takes a build of our own and a phone with an Apple account. The key of the server must have "Sign in with Apple" ticked, for Apple to hear of the accounts that are deleted.
- [x] A [widget](mobile-design.md#what-changes-the-most): the next duel, taking turns with the album of the week, the mix, a discovery, a final or a record. What friends did is still to come. Tried in the simulator with a build of our own; on a real phone, the Apple account has to know the widget (`app.choosy.mobile.widget`) and the group it shares with the app (`group.app.choosy.mobile`).

**Done when** a link sent by Messages leads to the first duel in the app within seconds.

## Step 10: finished

- [ ] The [targets of speed](mobile-design.md#it-answers-at-once), measured on a real phone in a release version. What falls short is corrected.
- [x] No network, a slow one, a server that fails: on each screen.
- [x] The largest text, "reduce motion", "reduce transparency", contrasts.
- [ ] VoiceOver from one end to the other, on a real phone: in the simulator, only what it reads could be checked.
- [x] From the smallest iPhone to the one that unfolds: iOS no longer lets an app refuse a change of size.
- [x] A review of the whole app by someone who did not build it, path by path.
- [ ] Three to five people use it for a week. What they miss is corrected, then tried again.

**Done when** nobody who tries it asks how something works.

## Step 11: the App Store

No date: publishing waits for the answer of Deezer.

- [ ] The version of the store, built and sent on demand, never by a push. TestFlight, with a few testers.
- [x] A screen "update the app", there from the first public version: it cannot be added to the phones that already have an older one.
- [x] From then on, a route that an installed version uses only grows. A check compares it with the last version published.
- [ ] What Apple asks for when people see each other: [a filter on what they write, reporting, blocking, an address to write to](https://developer.apple.com/app-store/review/guidelines/#user-generated-content). With it, the privacy policy, a test account for the review, and the page of the
      store.
- [ ] Lino agrees to send it for review.

**Later, Android**: the same app, its own look where the system differs, tests on a modest phone, and the store, where a new personal account needs
[12 testers for 14 days](https://support.google.com/googleplay/android-developer/answer/14151465) before publishing.

## Nothing is forgotten

Each part of [`pages.md`](pages.md), and the step that brings it.

| On the site | Step | On the site | Step |
|---|---|---|---|
| Landing, account of a guest | 4 | Album, by everyone | 4, 6 |
| Home | 5 | Duel | 2 |
| Your music | 3 | Invitation | 6, 9 |
| Import, from a Deezer profile too | 4 | Stories | 8 |
| Playlist, ranking, track by track, history | 3, 6 | Friends, map | 7 |
| Mix | 2 | Profile, comparison | 7, 8 |
| Final | 8 | Collection | 8 |
| Search | 4 | Settings, account | 4 |
| How it works, short | 8 | Its maths and figures | [stay on the site](mobile-design.md#what-stays-on-the-site) |

## What could go wrong

| Risk | When we know | What we do |
|---|---|---|
| Deezer refuses that we play its previews | after step 2, when Lino has written | the player is apart: the official widget of Deezer, or an app that plays nothing and stays good, as the duel must be |
| The records, the map or the glass are too heavy | step 1 | drawn once and kept as pictures in the lists, alive only in the hand; less glass |
| One pair ahead spoils the choice of the duels | step 2 | two pairs sent, one for each answer possible, or a shorter wait hidden by the result |
| The server is slow from far away | step 2, on a slowed connection | it is hidden by what is kept and by what is ready ahead; a route is only merged with another once measured |
| `mobile-app` drifts away from `dev` | each step | what the site can already use, server and shared code, goes to `dev` at the end of each step. The mix and the social network, merged here on 2026-12-25 from their own branches, go with the first of them |

## What only Lino can do

| When | What |
|---|---|
| Step 1 | Install Expo Go on the iPhone, from the App Store, on the same Wi-Fi as the computer |
| Before the shared code goes to `dev` | Agree to one `preview/…` branch, to see that Vercel builds the site from the new layout. If it cannot, `shared/` goes inside `frontend/` and the plan holds |
| Before the CI can check `mobile/` | Allow the GitHub CLI to change the workflows |
| After step 2 | Say whether the duel is right, and write to Deezer |
| Step 5 to 9 | Answer the [open questions](mobile-design.md#to-decide), each before its step |
| Step 9, or earlier | An Apple developer account, 99 dollars a year, and an Expo account connected to it. Until then the app only runs on the phone while the computer is near: earlier, Lino can take it everywhere |
| Step 10 | Find three to five people |
| Step 11 | Agree to each version sent to Apple |
