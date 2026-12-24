# The mobile app: how it is designed

The phone app is thought again from what a person does with a phone, not drawn from the pages of the site. It shares the rules and the
logic of the web ([`mobile-plan.md`](mobile-plan.md)), never a layout. [`pages.md`](pages.md) says what a feature does; how it looks and is used on a phone is decided
here, then in the description of each screen.

## Before drawing a screen

Four questions, answered in a few lines, then a drawing that Lino agrees to. No screen is built before.

1. What does the person come here for, in one sentence? That takes the first screen, without scrolling.
2. What of the web page does not serve it? It goes one level deeper, or away. Leaving something out is a normal answer.
3. What is the gesture, and which visible control does the same for someone who does not guess it?
4. What shows in the first instant, before the network answers?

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

## First ideas, screen by screen

Starting points for the drawings, not decisions.

| Screen | On the web | On the phone |
|---|---|---|
| Duel | two covers side by side, buttons, keyboard | the whole screen for two covers; one gesture to listen, a wider one to choose, wider still for "much better". The three layouts of the branch `mobile-ui-test` and the idea of the [to-do](todo.md#interactions-à-ajouter) are tried first |
| Home | sections one under another | the ranking to go on with, one touch from a duel; the rest under it |
| A ranking | a table with columns, search, tabs | cover, rank and title; the rest of a track opens when touched. Pull down to search |
| Profile | favourites, figures, lists, tabs | who it is, how close our tastes are, their five favourites; then the lists, one level deeper |
| Map of tastes | everyone, legends, details beside it | the whole screen, centred on me; pinch and drag, and the person touched in a sheet at the bottom |
| Search | a field and its results | see the keyboard, above |
| Records and skins | a wall | one at a time, large, to swipe and turn |
| The maths of the ranking | long pages with formulas | the short version; the formulas stay on the site |
