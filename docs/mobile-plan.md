# The mobile app: the plan

A real mobile app, on iPhone first, then on Android. It will probably become the main way to use Choosy, and the web app stays
the place where ideas are tried first. Why React Native and Expo: [ADR-015](adr/015-mobile-app.md).

The work is done step by step on the branch `mobile-app`. A step is finished when all its "done when" are true; its boxes are then ticked in
the same commit. `dev` is merged into the branch at the start of each step.

## Rules that hold for every step

- **The web loses nothing.** No feature is removed or simplified there for the sake of the phone.
- **The logic is shared, the screens are not.** What needs neither a page nor a phone goes to `shared/`. The screens of the phone, their gestures and
  what they show are thought again: [`mobile-design.md`](mobile-design.md) has the principles and the targets of speed.
- **Only what has proved itself on the web comes to the phone.** Its rules come as they are. What it shows and how it is used are decided again, and a part
  of it may stay on the web.
- **Two branches are inside this one**, merged on 2026-12-25: `claude/choosy-social-network-architecture-184929` and `claude/music-mix-duels-feature-eb82d4`. They go to `dev` before this one, or with it.
- **No screen is built before Lino has agreed to its drawing.**
- **The interfaces of the system come first**: navigation, tabs, menus, sheets, sharing, vibrations, text sizes, "reduce motion". Drawn by hand:
  only what makes Choosy itself, the duel, the records, the eyes and the map.
- **Nothing closes the door to Android.** What only exists on iPhone has its own file, with a place for the other one.
- **One API, organised by subject.** A route describes a thing, not a screen, and its logic is in `services/`. Before adding one, look for one that is
  enough. A small difference is an option of the route, such as a limit for a long list, not a copy of it. A route made for one screen needs a slowness that was measured.
- **The server goes first.** When a feature needs a new version of both, the site is published before the app.

## Step 1: the shared code

Nothing changes for the visitors of the site.

- [x] `shared/`, `frontend/` and later `mobile/` are npm workspaces, with one lock file and one version of React.
- [x] What the duels need moves there: the API client and its types, the queries, `use-duel.ts`, and the functions about rankings, rules, doses and formats. The
      rest moves when the phone needs it, not before: other branches change those files too.
- [x] What depends on the device is given to the shared code by each app: the address of the API, where the session is kept, the audio player, the
      messages on screen, the loading of the covers.
- [x] A check refuses anything of a browser in `shared/`.
- [ ] Docker, the CI and Vercel build the site from the new layout. Vercel does not promise it for a folder outside of the one of a service: a branch
      `preview/…` tells, with Lino's agreement. If it cannot, `shared/` goes inside `frontend/`, and the rest of the plan holds.
- [x] `CLAUDE.md` and `README.md` describe the new layout.

**Done when** the checks of the README pass, the site behaves as before in a browser, and Vercel has built it.

This step touches files that other branches change. Once finished, propose to Lino to bring it to `dev` at once, without waiting for the app.

## Step 2: the design

The app is thought as a whole before any of its screens is built. This is a step of its own, with as much care as the code: [`mobile-design.md`](mobile-design.md) has the principles, a first
proposal, and what is left to decide.

- [ ] **The shape.** What people come for, the places of the app and what each gathers, what stays on the site. Lino decides on the open questions.
- [ ] **The duel.** Three directions that really differ, to play with on a phone, with real songs. Compared on: a duel with one thumb, the time it takes, the wrong choices,
      and whether someone who was told nothing finds how to listen, to choose and to insist.
- [ ] **The paths**, before the looks: from the first opening to the first record, from a link to the comparison, from a wish to a ranking. The touches are counted.
- [ ] **The language of the app**: sizes of text, colours, depth, movements, vibrations, sounds, the mascot, how the materials of iOS and the character of Choosy live together.
- [ ] **The screens**, two directions for each important one: a ranking, a person, the map, the search, the records. With their hard cases: nothing yet, too much, no network, a long title, a very large text.
- [ ] **Tried by others.** Three to five people who do not know the app use it without help. What they miss is corrected, then tried again.

**Done when** the paths and the main screens can be played with on a phone, Lino has agreed to them, and each choice has its reason written down.

Each drawing goes through the same criticism before it is shown, and a whole one is also judged by someone who did not draw it, path by path: what can still be removed, is it the web page made narrower, does the thumb reach it, what does it show in the first instant.

## Step 3: a prototype of the duel

It answers one question before the rest is built: does what is special to Choosy run well enough on a phone?

- [ ] The direction kept for the duel, or the last two if only the real app can tell them apart.
- [ ] `mobile/`, an Expo app in TypeScript, opens in the iPhone simulator.
- [ ] The shared code runs on the engine of the app. To check first: `format.ts` counts on `Intl`, of which it may lack a part, such as `RelativeTimeFormat`.
- [ ] One duel after the other on a real album, as a guest: tap or swipe, "much better", draw, skip, undo.
- [ ] The previews play one at a time, and one that the server lacks is asked to Deezer by the phone.
- [ ] Vibrations, and the colours of the covers in the background.
- [ ] A choice never waits for the network. Today, `use-duel.ts` waits for the answer of the server before the next pair, which depends on it. Having one pair ahead
      means that it was chosen without the last answer: measure in `backend/simulations/` what the ranking loses, then let Lino decide. The web can profit from it too.
- [ ] Two trials, without the pages around them: a record that turns over, and the map of tastes with 1,500 people.
- [ ] Installed on the iPhone of Lino, against the site of `dev`.

**Done when** Lino has played with it on a real phone, and the swipe, the record and the map have been measured there in a release version: the
[targets](mobile-design.md#it-answers-at-once) are reached. What falls short is listed, with a way to solve it.

Lino then decides to go on or not, and writes to Deezer about the [previews](todo.md#conditions-dutilisation-de-deezer). The player stays apart from the rest of the
app, so that another source of sound can take its place.

## Step 4: from the first opening to a ranking

- [ ] Try without an account, sign up, sign in, turn a guest into an account, sign out, delete the account.
- [ ] A session lasts as long as the app is used, instead of 24 hours. It is kept in the protected storage of the phone.
- [ ] The first minute, the choice of what to play, the search, the import of an album or a playlist.
- [ ] The duel, complete: pauses, records, eyes.
- [ ] The ranking of an album or a playlist, with its menu.
- [ ] Settings.
- [ ] Lost connection, empty lists, large text, VoiceOver, "reduce motion".
- [ ] The CI checks `mobile/` too, and Vercel does not build the site when only `mobile/` changed.

**Done when** a new person goes from the first opening to their first record without help, in the simulator and on a phone.

## Step 5: the others

- [ ] What the prototype and the first screens have taught is brought back to the drawings that remain.
- [ ] Friends, suggestions, profiles, compatibility, shared rankings.
- [ ] Invitations: a link opens the app when it is there, the site otherwise. An image goes to the stories.
- [ ] The [mix](pages.md#mix), duels from everything one ranks. Its logic is in `shared/`; its place in the app is still to draw.
- [ ] The final, the collection and the skins, the map of tastes, the common ranking of an album, the history.
- [ ] Blocking and reporting. The server part is here, but no page shows them yet.
- [ ] Widgets and notifications, if Lino wants them: what they say has to be decided first.

**Done when** each feature of [`pages.md`](pages.md) has its place on the phone, or a line in [`mobile-design.md`](mobile-design.md) that says why it stays on the web.

## Step 6: ready for the App Store

No date: publishing is not planned yet, and waits for the answer of Deezer.

- [ ] Expo builds the app and sends it to Apple, on demand: a new version is never sent by a push.
- [ ] TestFlight, with a few testers.
- [ ] A screen "update the app", there from the first public version: it cannot be added to the phones that already have an older one.
- [ ] From then on, a route that an installed version uses only grows: nothing is renamed or removed. A check compares it with the last version published.
- [ ] What Apple asks for: a filter on what people write, an address to write to, the privacy policy, the page of the store.
- [ ] Lino agrees to send it for review.

## Later: Android

The same app. Its own look where the system differs, tests on a modest phone, and the store: a new personal account needs
[12 testers for 14 days](https://support.google.com/googleplay/android-developer/answer/14151465) before publishing.

## What only Lino can do

| When | What |
|---|---|
| Step 1 | Agree to one `preview/…` branch on Vercel |
| Step 2 | Decide the shape of the app, choose among the directions, and find a few people to try them |
| Step 3 | Create an Expo account and connect it to the Apple developer account; try the prototype; write to Deezer |
| Step 6 | Invite the testers, and agree to each version sent to Apple |
