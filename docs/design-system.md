# Design system

How to use the visual identity. The values of the tokens are in `frontend/src/index.css`; the content of the
pages is in [`pages.md`](pages.md).

## Character

- **Dark only**, close to Deezer's mood: near-black violet page, one vivid purple, very bold titles,
  round buttons.
- **The covers bring the colour.** Surfaces stay neutral; the duel and playlist pages take their halo
  from the artwork. The `Halo` component draws it: the cover itself, blurred until only its colours are
  left, fading into the next one when it changes.
- **People bring colour too.** Their avatars are drawn in pixel art with their own colours, the only ones outside the
  tokens (`shared/src/pixel-avatar.ts`). A new pattern is a function there: a smooth shade, which the dithering turns into pixels.
- **Motion stays in the background.** What moves by itself is slow, soft-edged and dim, behind the content
  (`Takeover`): no effect covers the page, shines or calls for attention.
- **Space and few words.** No sentence that explains the interface, no filler content, no crowded page.
- **One purple action per screen.** Other buttons are neutral.
- **Buttons that can be seen together have the same size and share an edge.** In a dialog, a button alone takes the whole
  width. Among fields, what opens something else has the box of a field (`FIELD_BOX`), not the shape of a button.
- **A card cut in two on a slant** (`DuelIcon`, drawn in `shared/src/duel-sign.ts`) marks every button that starts a duel, on the site as in the app (`isDuel`), except the main one of a playlist, which has the eyes behind it (`RankEyes`).
- Ratings, counters and durations use tabular figures.
- Counters stay short: exact up to 999, then three figures at most, one of them after the point when
  there is room: `4.2K`, `23.6K`, `460K`, `1.2M` (`compact` in `shared/src/format.ts`), with the exact figure
  on hover. This covers wins, draws and losses, and the sentences too. Ranks and ratings are never shortened: their columns widen
  instead.

## Mascot

The two o's of the name are two records and two eyes: the mascot of the brand and of the app. Who it is, how it
is drawn and how it moves: [`brand/mascot.md`](brand/mascot.md). On a page:

- `Logo` is the name with the eyes; `MascotSymbol` is the eyes alone, where the name has no room;
  `BigMascot` is the eyes large and in the middle of a page: always use it there, so that they behave the same. All of them wear the
  [skin](brand/mascot.md#skins) of the person.
- `calm` next to content, `lively` where the mascot is the show. The eyes follow the pointer when it
  comes close. A click on the logo makes them react.
- A page directs them through a ref: `play("delight")` plays a mood, `hold([x, y])` keeps them on something
  until `hold(null)`. A new mood goes in `shared/src/mascot.ts`, not in a page.
- Where nothing can move, the resting pose as files: `docs/brand/` holds the symbol and the name in SVG
  (white letters for dark surfaces, `-on-light` for the others); `frontend/public/` holds the icon of the
  browser tab (`favicon.svg`) and the PNG icons of the app, two overlapping eyes without ground, drawn
  from `docs/brand/choosy-icon.svg`; only the icons for Apple and for the home screen of
  Android have a ground, flat and near-white (`choosy-app-icon.svg`). `share.png`, from `choosy-share.svg`, is the picture of a link to
  the site. `favicon.ico` is for what asks for that address without reading the page. When an icon changes, raise the `?v=` of its address:
  Safari keeps the old one for long.

## Illustrations

Large drawings for a page that has nothing else to show, in `frontend/src/assets/illustrations/`, one SVG file each. They are objects of
music, or everyday ones that a record gets into: the padlock of a private profile is a record. Buttons, menus and lists keep the line
icons of Lucide: under 48 pixels, an illustration is a blur.

- On a square of 240: an outline of 5 in the colour of the `page`, flat colours, and a darker tone of each at the bottom right.
- The white comma and its dot, at the upper left, are the reflection of [the eyes](brand/mascot.md#drawing).
- The purple of the app first, then pink `#ff5c93`, peach `#ffb36b`, mint `#4fd6b5` and near-white `#f6ecff`.
- One for a page, without a ground, above a title that says it all: the drawing is hidden from screen readers.

## Tokens

Names follow shadcn, so its recipes work unchanged.

| Token | Use |
|---|---|
| `page` | page background |
| `card`, `popover` | raised surfaces: panels, then dialogs and menus |
| `muted`, `elevated` | fields and placeholders, then switches and badges |
| `foreground`, `muted-foreground` | main text, secondary text |
| `primary` | purple **fills**: main button, progress, winner's ring |
| `primary-shade`, `primary-deep` | the reflection at the bottom of the eyes; nothing else |
| `primary-text` | purple **text**: lighter, readable on every surface |
| `destructive`, `success` | deletion and errors; rating gains |
| `waits` | the number of people who wait for me, and nothing else: a dot for something to discover is `primary`. In the app, that of the skins just won too ([why](mobile-design.md#the-shape-of-the-app)) |
| `line-1` to `line-6` | curves of a chart, in this order, always with the title next to the colour; the first two are me and the other person in a comparison; never anything else |
| `region-1` to `region-8` | the wheel that the regions of the map of tastes take their colours from: muted, one colour for each region, at equal distances around the wheel, whatever their number; always with names of artists on them; never anything else |
| `gold`, `platinum`, `diamond` | the [records](ranking-rules.md#records) of finished rankings; nothing else: they stay a reward. Their skins have their own shades of each (`shared/src/trophies/draw.ts`): whatever the drawing, one must tell gold, platinum and diamond apart at 24 pixels |
| `ring` | keyboard focus |

- Titles: `font-display`, extra bold. Text: `font-sans`.
- The main pages open with `PageHead`: one size of title, low, with the tabs right under it, at the same place on every page.
- A record never shows [behind a cover](mobile-design.md#what-changes-the-most), as from a sleeve.
- Radii: `rounded-cover` for covers, `rounded-3xl` for panels and dialogs, `rounded-full` for buttons and search.
- No hard-coded colour in components. Neutral overlays use `foreground` with an opacity.

## States

- Hover lightens the surface, press scales the button down slightly, focus shows the `ring` outline.
- A button whose action is running shows a spinner, ignores clicks and keeps the focus.
- A small change shows at once, and the server is told behind; if it fails, what there was comes back, with a line that says so ([what waits instead](mobile-design.md#it-answers-at-once)).
- Every list has a loading skeleton, an empty state that says what to do, and an error with "Try again".
- Actions shown on hover are always visible on touch screens. One exception: the cover that starts a duel (`RankCover`), whose sign would
  hide the picture.
- With "reduce motion" set in the system, transitions and animations are cut, except the fade of the halo: only its
  colours change.

## Smoothness

A phone has 16 ms to draw each picture of a movement, on a processor several times slower than the one of a laptop. What has
frozen the app before, and must not come back:

- **No live blur**, neither `backdrop-blur` nor `blur-*`, on what moves, fades, or repeats in a list: the browser computes it again
  each time. The `Halo` blurs a cover once, and the page is blurred once behind a window.
- **A calculation that takes more than 10 ms on a laptop runs beside the page**, through `inBackground` (`lib/background.ts`).
- **A list that may have hundreds of rows** draws its first screen, then the rest (`useDeferredValue`), in rows with
  `content-visibility: auto`. That property cuts what goes past the edge of its element, rounded corners included.
- **What follows a finger has a layer of its own** (`will-change`); nothing else does, for each takes memory.
- Measure in a browser with the processor slowed six times: a pause under 50 ms is not felt, one of 100 ms is.

## Tooltips

A white bubble with a small arrow, shown on hover or keyboard focus. Nothing is only said there: a touch screen never shows it.

- `components/ui/tooltip.tsx`, for an icon-only button whose icon does not say everything, in a few words. A toggle names its
  state in bold, then what it does. The button keeps its own accessible name. Not on a button that opens a menu or a dialog.
  A record has two lines: what it is in bold, then a detail.
- `data-tip="…"` on any element, for plain text: an exact figure, a sign, the title of a track (`components/ui/tips.tsx`), which only has
  its bubble when it is cut. The title of an album or a playlist never has one: most are cut, so that bubbles would open everywhere, and
  its page gives it whole. Never `title`, whose grey bubble belongs to the browser.

## Long texts

One line with an ellipsis, and the full text as a tooltip where [it is worth one](#tooltips). On the duel page, titles are written on the covers
and take up to three lines, smaller when they are long.
