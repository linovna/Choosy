# UI specifications

What each page shows and does. The look is in `05_design_system.md`.

| Page | Path |
|---|---|
| Landing | `/`, signed out |
| Home | `/` |
| Playlist | `/playlists/:id` |
| Duel | `/playlists/:id/duel` |
| Friends | `/friends` |
| Profile | `/u/:username` |
| Settings | `/settings` |

Signed out, every path leads to the landing page. On large screens, a side bar gives access to the
albums, the playlists, the friends, the import and the account; on small ones, a top bar. The number of friend requests
waiting for an answer shows next to Friends, or on the account button of small screens.

## Landing

Creating an account is the main action. The page fills the window exactly and does not scroll, whatever
the height left by the browser bars.

- Left, on a purple halo: the question, then a small ranking of five songs that keeps sorting itself. At
  each step, a song overtakes the one above it. It stays still with "reduce motion".
- Right: the account form, open on "Create your account", with a link to sign in.
- On small screens, "Create an account" and "Sign in" buttons open that form in a dialog.
- "Try it without an account", a secondary button, when the demo is enabled.
- The songs come from the demo album, or else from the demo playlist, one per artist; explicit ones are left out.
  Classical pieces take their place without a demo or when Deezer does not answer.

## Home

Albums come first, here as in the side bar and on profiles. Playlists follow, with the same cards and the same actions.

- Grid of albums, then of playlists: cover, title, artist of an album, progress. The cover opens the playlist, the round button starts a
  duel, the menu edits (title, cover, who can see it) or deletes. Shared playlists are among the others, with a small sign; a member
  can only leave them.
- Import: the Deezer link of an album or a public playlist.
  - Already imported: open it, or start over, which erases its ranking.
  - Tracks left out (personal files, duplicates) or without a preview are listed with the reason.

## Playlist

An album has the same page, with its artist and its year, and without the date of the last update. Only who can see it can
be edited: its title and cover are the same for everyone.

- Cover, title, number of tracks, length, duels played, last update from Deezer, progress.
- Podium, once each track has played two duels on average.
- Tracks by rating, with search, preview, record and rating. A track without any duel shows no rank.
- The update button takes the latest tracks from Deezer and keeps the ranking. It then lists the new tracks,
  those that are back with their rating, and those that left.
- The share button, next to the update one, opens the list of people who rank the playlist, with the duels each
  played. The owner adds friends there and takes people out. Once shared, the button shows their initials. Guests do
  not have it.
- Deleting or starting over a shared playlist says that everyone loses it.
- Only the owner sees the update button and the crosses that remove tracks.
- The owner sees who can see the playlist, after its figures; the others see the owner's name, which leads to their profile.
- A visitor only looks and listens. One button imports the same playlist for them to rank.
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

## Friends

- Add someone by exact username. Asking a person who already asked makes you friends at once.
- Requests to accept or decline, then people you may know with the number of friends in common, then friends, then requests without an answer, which can be cancelled.
- Removing a friend asks for confirmation; the playlists already shared stay shared.
- Names lead to profiles. Guests do not have this page.

## Profile

- Name, arrival, duels played, playlists ranked, friends, friends in common, and one button for the friendship.
- Agreement, when both people ranked the same album or playlist on their own: the share of pairs of tracks in the same order,
  up to three tracks both love, up to three they disagree on.
- Favourites: the five best placed tracks, with their preview.
- Albums, then playlists the visitor may open, with their progress, and their podium for a playlist.
- An empty section is not shown. One's own profile shows every playlist, with who can see it. Guests have no profile and see none.
- A private profile, for someone who is not a friend: the name, "Private profile" and the friendship button.

## Settings

- Listening: autoplay, volume. Playlists: confirmation before removing a track. Kept in the browser.
- Privacy: private profile, which puts "Public" out of reach for playlists; be suggested to the friends of one's friends. Not for guests.
- Account: username, email, sign out. A guest sees a form to create an account and keep
  the rankings instead, first on the page; the account menu leads to it.
