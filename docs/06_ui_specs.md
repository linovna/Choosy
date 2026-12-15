# UI specifications

What each page shows and does. The look is in `05_design_system.md`.

| Page | Path |
|---|---|
| Landing | `/`, signed out |
| Home | `/` |
| Playlist | `/playlists/:id` |
| Duel | `/playlists/:id/duel` |
| Settings | `/settings` |

Signed out, every path leads to the landing page. On large screens, a side bar gives access to the
playlists, the import and the account; on small ones, a top bar.

## Landing

Creating an account is the main action. The page fills the window exactly and does not scroll, whatever
the height left by the browser bars.

- Left, on a purple halo: the question, then a small ranking of five songs that keeps sorting itself. At
  each step, a song overtakes the one above it. It stays still with "reduce motion".
- Right: the account form, open on "Create your account", with a link to sign in.
- On small screens, "Create an account" and "Sign in" buttons open that form in a dialog.
- "Try it without an account", a secondary button, when the demo is enabled.
- The songs come from the demo playlist, one per artist, without explicit ones; classical pieces take
  their place without a demo playlist or when Deezer does not answer.

## Home

- Grid of playlists: cover, title, progress. The cover opens the playlist, the round button starts a
  duel, the menu edits (title, cover) or deletes.
- Import: a Deezer link or id.
  - Already imported: open it, or start over, which erases its ranking.
  - Tracks left out (personal files, duplicates) or without a preview are listed with the reason.

## Playlist

- Cover, title, number of tracks, length, duels played, last update from Deezer, progress.
- The halo behind the header takes the colours of the track being heard, then those of the playlist again.
- Podium, once each track has played two duels on average.
- Tracks by rating, with search, preview, record and rating. A track without any duel shows no rank.
- The update button takes the latest tracks from Deezer and keeps the ranking. It then lists the new tracks,
  those that are back with their rating, and those that left.
- Removing a track asks for confirmation, unless "Don't ask again" was ticked.

## Duel

The heart of the app: fast, playable with one hand or on the keyboard.

| Action | Mouse or touch | Keyboard |
|---|---|---|
| Prefer left or right | click or tap the cover, or swipe towards it from anywhere below the header | ← → |
| Can't choose (draw) | button | ↓ or D |
| Play a preview, then the other | play buttons | Space |

- Shortcuts work wherever the focus is, except on the volume slider (and Space on a focused button).
- One preview at a time. A random side plays as soon as a duel opens; the headphones button turns this off.
- Ratings are hidden until the answer, so that they cannot influence it.
- The next pair loads while the result is shown, and appears with its covers ready.
- A duel is answered once, even with repeated keys. If saving fails, the pair stays, with a message.
- Back returns to the page the visitor came from.
- Behind the pair, each half of the screen takes the colours of its cover. Dragging towards a cover
  lights its half and dims the other. Once chosen, the winner's colours spread over the whole screen and
  the loser's go out; nothing changes on a draw. With "reduce motion", the colours change without spreading.

## Settings

- Listening: autoplay, volume. Playlists: confirmation before removing a track. Kept in the browser.
- Account: username, email, sign out. A guest sees a form to create an account and keep
  the rankings instead, first on the page; the account menu leads to it.
