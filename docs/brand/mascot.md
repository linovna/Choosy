# The eyes of Choosy

The mascot of the brand and of the app: what it is for, who it is, how it is drawn, how it moves.

## Intention

Choosy does one thing: it puts two tracks side by side and asks which one you prefer. The two o's of the
name are those two tracks, two records seen from above. They are also two eyes: someone who looks at both
before choosing.

- **A presence, not a decoration.** The eyes sit at the top left of the interface and watch what the person
  does. The app has no slogan: the eyes are the brand.
- **Alive, like the eyes of the Sphere in Las Vegas.** A face reduced to two eyes holds attention because it
  never stops looking around. Choosy is never a frozen picture where it could move.
- **Never in the way.** Next to content the eyes are small and quiet. They are the show only where there is
  nothing else to look at.

## Character

| Trait | How it shows |
|---|---|
| Sparkling | A white glint that twinkles, pupils that grow when something pleases, stars on a delight, eyes that shine to ask for a favour |
| Curious | Glances all the time, a look around now and then, the pointer followed when it comes close |
| Jumpy | A click makes them jump, and the letters of the name step aside; now and then they answer with another mood |
| Hard to please | They hesitate between two things, look sideways under half-closed lids, roll to the sky |
| Good company | A wink, a bounce in time with the music, a nap when nothing happens, ended with a start |

- Whatever they do, they come back to rest: looking up and to the right, towards what comes next.
- They have no mouth, no eyebrows, no body, and they do not speak. A feeling that needs more than two eyes
  is not theirs: no anger, no sadness, no tears.
- They tease the hesitation, never the choice: no sideways look or rolled eyes in answer to what a person
  picked.

## Drawing

Everything is a fraction of the radius `R` of one eye. `pose` in `shared/src/mascot.ts` holds the numbers.

| Part | Size and place | Colour |
|---|---|---|
| Eye | Disc of radius `R`; the two eyes are `0.11 R` apart | `primary` |
| Reflection | At the bottom, between the rim and a flatter curve, in two tones: from `0.75 R` below the centre, then from `0.91 R` | `primary-shade`, then `primary-deep` |
| Pupil | Disc of radius `0.33 R`; travels up to `0.58 R` from the centre | `page`: a hole, like the centre of a record |
| Glint | Disc of radius `0.1 R`, on the upper left of the pupil | white |
| Second glint | Disc of radius `0.04 R`, on the lower right of the pupil, at 75 % | white |
| White reflection | A comma along the rim, at the upper left, and its dot; `SHINE` in `shared/src/mascot.ts` holds the numbers | white |
| Lids | The eye is cut from the top and from the bottom; shut, it is a line and the pupil is gone | none |

- **At rest** the gaze is `[0.36, -0.12]`: up and to the right. Every fixed version shows this pose.
- **In the name**, the eyes replace the two o's and stand on the baseline. The letters are the outlines of
  "ch" and "sy" in the title font, Bricolage Grotesque at weight 800.
- **The light comes from above and does not move**: when the eye turns, the reflection at the bottom slides a little the other way
  and the white one stays where it is, over the pupil too. They give the eye
  its volume in flat tones, at every size, down to the browser tab.
- **Colours never change with the surface**: purple eye, dark pupil, white glint, on dark and on light. Only
  the letters change: `foreground` on dark, near-black on light.
- **In a browser tab** the icon is a square, where the eyes side by side would be tiny. So they overlap, the
  left one in front, with bigger pupils (`0.4 R`) and no ground, like the icons around them. At that size the
  pupil alone reads as a black hole: there only, the glint grows to `0.25 R` and fills most of it
  (`favicon.svg`).
- **As an app icon**, the same overlapping eyes with the usual small glint, without ground
  (`choosy-icon.svg`). Where a platform wants a full square and fills what is transparent itself, they stand on flat `foreground`,
  near-white (`choosy-app-icon.svg`): the home screen of a phone, the favourites and the start page of Safari.
- **On an iPhone**, the icon follows the look chosen for the home screen: this one in light; in dark, the same eyes on the ground of the
  app; tinted or clear, the eyes in greys, which the system colours. `mobile/scripts/icons.mjs` draws the three from `choosy-app-icon.svg`.
- **Never on a dark square** anywhere else: next to light icons, it looks like a picture that failed to load.
- **As the picture of a link** to the site, the name on the same near-white ground (`choosy-share.svg`), inside the square that some
  messaging apps cut from the middle.
- Keep the height of one eye free around the symbol and around the name.

Two other white reflections were liked and are kept aside, not used anywhere: a [light crescent](aside/symbol-crescent.svg) facing the
one at the bottom, and a [drop](aside/symbol-drop.svg).

Not done:

- no flat purple tile with a white pictogram, no gradient behind the eyes, and no white eyes;
- nothing drawn on or around the eyes: mouth, eyebrows, lashes, outline, gradient, nor any shadow but the reflection at the bottom;
- one eye alone, except in a wink;
- the eyes turned, slanted or stretched out of a mood;
- the eyes as a progress indicator, or as a loading spinner: they only [look for what is new](#refreshing-a-page) when a person asks for it.

[Skins](#skins) are the one exception to the colours and to the gradients.

One exception: the [skins](../ranking-rules.md#skins) of the records, small collectables where the eyes may be in metal, or belong to
an owl, a cat or a cup. They are drawings of the mascot, not the mascot: they only move under the pointer, with a [mood](#moods) of their own, and appear
nowhere else.

## Motion

- **Springs, not timelines.** Gaze, size, jump, pupil, lids and glint are each a damped spring: a move starts
  fast, overshoots a little and settles. Nothing is linear and nothing loops visibly.
- **A glance far more often than a number.** Left alone, the eyes blink every 2 to 5 seconds, drift by a
  hair, and glance somewhere. A special mood is rare: it stays a surprise.
- **The person comes first.** A pointer that moves cuts a mood the eyes started by themselves. A mood a page
  asked for plays to its end.
- **Two tempos.** `calm`, next to content: something every 4 to 10 seconds, almost always a glance. `lively`,
  where the eyes are the show: every 3 to 7.5 seconds, the whole range, plus a slow breath and a twinkle of
  the glint that never stop, each eye a little out of step with the other.
- **Nothing drawn that nobody sees.** At the size of the logo, the breath, the twinkle and the drift move by less than half
  a pixel: the eyes leave them out. Out of sight, they stop drawing. They are on every page, so they must cost nothing at
  rest. Larger, they draw the breath and the drift ten times a second, and a real move sixty times, even on a faster screen.
- **Never a `backdrop-blur` under the eyes or around them.** The browser computes the blur of the whole surface again each time
  something moves over it, which slows the computer down. Behind a window, the page itself is blurred, once
  (`lib/page-blur.ts`), and its eyes pause. The bar at the top of small screens is nearly opaque instead.
- **Following the pointer, only from close.** The eyes follow the pointer when it comes within 360 pixels
  of them, the corner of the page around the logo. Each eye aims on its own, so they converge on what is
  close; over the last 140 pixels the gaze leaves rest little by little. Further away they are at rest:
  the logo keeps its normal look, and nothing on the page tracks the person all the time. Near them, once
  the pointer has been still for a couple of seconds, they go back to rest at their next idle moment.
- **Large and in the middle, they follow it everywhere.** Wherever the eyes are the show of a page (`BigMascot`), they follow
  the pointer on the whole screen, and let it go little by little towards its two bottom corners.
- **A click is a draw.** Most often a `startle`, sometimes a `wink`, a `delight`, a `roll`, a `cross`, a
  `judge`, a `beat`, a `plead` or a `hesitate`, never the same twice in a row. The weights are `CLICK` in
  `shared/src/mascot.ts`.
- **Reduce motion**: the resting pose, nothing else.

### Skins

All the eyes of the app can wear another drawing, earned by a [rare feat](../ranking-rules.md#skins) and chosen in the
[collection](../pages.md#collection): those of the name, the large ones (`BigMascot`), the tiny ones of the [visits](#visits) and of the
button "Rank". One character, dressed the same everywhere. A skin worn shows only to the person who wears it: the icons, the landing page
and the pictures in messages keep the classic eyes, so that the brand has one face for the others.

- Few of them, each a world of its own, where the eyes stay recognisable: two balls and a dark pupil with its glint.
- Each reacts in its own way to what the eyes live:

| Skin | What it is | What only it does |
|---|---|---|
| Gig poster | Silk-screen dots for the shadow and the light | A jump sends a wave through the dots, and the inks slip |
| Lava lamp | Wax that flows, melts together and goes round the pupil | Everything is shaken when the eyes jump or turn |
| Constellation | A quaver on the left, Lyra on the right, under the milky way | A start scatters the stars, which draw their figure again; shooting stars |
| 8-bit | The same eyes on an old console | Hearts for a delight, a broken picture for a start |
| Black vinyl | A record that turns | A start scratches it, the music speeds it up, a nap stops it |
| Prism | The light of a diamond record | A whole turn of light with sparks, for a delight or a start |

- On a ball, the grooves turn with the gaze and the light stays where the lamp is.
- A skin is drawn as rarely as it can: thirty times a second if it never stops, ten otherwise, and every frame only while something
  happens. Each says so itself (`shared/src/eyes`). Where they are too small for it, as in the name, or only calm, a skin moves with the eyes and no more.

### Moods

A mood lasts from under a second (`wink`) to about five (`doze`) and ends at rest. They are listed in `MOODS`; `play` runs any of them.

| Mood | What the eyes do | What it says | Comes by itself |
|---|---|---|---|
| `glance` | One or two quick looks elsewhere | "What's over there?" | calm, lively: the most frequent |
| `around` | Left, right, up, down, with two blinks | Taking in the place | calm, lively |
| `hesitate` | From one side to the other and back, looking down | "Which of the two?" Made for the duel | never: a page asks for it |
| `startle` | A jump, wide eyes, small pupils, two nervous looks, two blinks | "Oh!" | the usual answer to a click; rarely alone |
| `roll` | To the sky and all the way round | "Really?" | rarely |
| `judge` | Half-closed lids, a slow look from side to side, one raised eye | "Hmm. Convince me." | lively only |
| `delight` | Big pupils, smiling lids, two hops, stars | "Yes!" | lively only |
| `wink` | The right eye closes, the left one smiles, two stars | "Between us." | calm, lively |
| `cross` | Each eye looks at the other | Clowning | rarely |
| `doze` | The lids fall in steps, a short sleep, a wake with a start | Nothing is happening | lively only |
| `beat` | Six bounces in time, looking from side to side | The music is good | lively only |
| `plead` | A shy look down, then huge shining pupils raised to the person, a slow blink, a little hop | "Please?" Asking for a favour | lively only, and now and then on a click |
| `suggest` | A contented hop, heavy lids, then wide awake: a look at each side below, and one at the person | "That was good. And these?" | never: the end of a dose asks for it |
| `eager` | Wide eyes on the person, impatient hops, a look down at what is waited for | "Go on!" | never: creating an account asks for it |
| `peek` | One of two shut eyes opens a little, looks, and shuts at once | "I saw nothing." | never: the password of a new account asks for it |

The logo plays them alone or on a click; the duel page directs them in the visits below, and once the
[dose](../ranking-rules.md#dose) is done; creating an account directs them too.

### Creating an account

The first real meeting with the mascot, wherever an account is made: on the landing page, in the window over a page, and in the app. The eyes climb on
the edge of what asks and want the person to stay. `shared/src/sign-up.ts` directs them.

| Moment | The eyes |
|---|---|
| The first question | Peep over the edge, climb on it, look at the person and `plead` |
| The pointer moves | [Follow it](#motion), like all the large eyes |
| Something is typed | Read it, from left to right. Typing cuts any mood |
| Nothing is typed for a while, and the pointer is still | `eager`, then `plead`, in turn |
| An answer is given | `delight` |
| The password | Go down and shut, so as not to look. Now and then they `peek`, and shut at once if the person types |
| Something is refused | `startle` |
| The name is given | `delight`, then a `wink` |

They react to each answer but do not measure the progress: the dots do. With "reduce motion" they stand at rest.

### Refreshing a page

On the phone, a page pulled down shows the eyes one wears, which come out from under its top. `mobile/src/mascot/looking.tsx` directs them.

| Moment | The eyes |
|---|---|
| The finger pulls | Come out shut, then open little by little with it, heavy lids, looking down at it |
| It has pulled enough | Open wide at once, as the phone gives a light touch: letting go refreshes |
| It lets go too early | Shut and go back |
| What is new is on its way | Look for it: one side, the other, then all the way round with a blink, and again |
| It is there | A blink, a glad look down at the page, and they go up with it |

The whole lasts just over a second at least, so that they never only twitch. They are not there on a page that only bounces, and cost nothing at rest.
With "reduce motion" they are open and still.

### Visits

Easter eggs: tiny eyes peep over the top edge of a cover, look around, wink or cross their eyes, and go down after four
seconds. They come for no reason, never to mark a progress, and rarely enough to stay a pleasant surprise. They say nothing about
the choice just made, and do not come with "reduce motion". `components/visits.tsx` directs them.

- during the duels, over the covers: about one pair of tracks out of 40;
- elsewhere, a few seconds after a page opens, about one page out of 15: over a cover of a list, or over the cover of a
  playlist. Only an edge that shows can hide them: no visit over bare background;
- never twice within three minutes, whatever the pages and even if the app is loaded again, and never behind a dialog or a menu.

They come up as those of the button "Rank" do (`PeepingEyes`): in one move, halfway, since they hide; they follow the pointer, and
never look down, where the edge would hide their pupils. They belong to a cover: never over the space between two, up with the edge of
the one that grows under the pointer, and along with the covers under the finger. Once the duel is answered, they go down for good.
The odds are in `lib/surprises.ts`.
