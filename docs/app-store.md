# The page of the App Store

What is typed in App Store Connect. English first, as the app is; a page in French can come with the app in French.

| Field | Text |
|---|---|
| Name (30) | Choosy: rank your music |
| Subtitle (30) | Two songs, one choice |
| Category | Music, then Entertainment |
| Keywords (100) | `album,song,playlist,rank,rating,duel,versus,taste,friends,compare,favourite,top,tier,list,battle` |
| Age | 13 and over: people see the names and pictures of others |
| Support, privacy | the address of the site, then `/privacy` |

**Promotional text (170).** Which song of the album is really the best? Swipe between two songs, again and again, and find out. Then see if your friends hear the same thing.

**Description.**

> You know your favourite album by heart. But which song comes first? And which comes last?
>
> Choosy plays you two songs. Swipe towards the one you prefer. A few minutes later, your ranking is there, and it is really yours: nobody gives marks here.
>
> - Any album, any playlist from Deezer. Tap a cover to hear the song.
> - Gold, platinum, diamond: a record for each album you know well.
> - Send a link to a friend. They rank it without seeing yours, then you find out how much you agree.
> - A map of tastes, to see who hears music as you do.
> - A final where the best of all your music meets, down to your five favourites.
>
> No account needed to start. No ads.

**Pictures (6.9 inches).** A duel · a ranking with its record · the figure shared with a friend · the map of tastes · the five favourites · the wall of records. One short sentence above each:
"Two songs. One choice." "Your real ranking." "Do you hear the same thing?" "Find who hears like you." "Your five favourites." "A record for each album."

## What Apple asks about data

Used for the app to work only, linked to the person, never to follow them elsewhere: email address, name, photo (if chosen), what they rank and play,
friends, an identifier for the account and one for notifications, with the time difference of the phone. No advertising, no contacts, and the phone is never asked where it is.

For analytics, not linked to the person: "Coarse Location", which is only the country of the connection, and "Other Data", the model of the phone.
Both are added to the totals of a day.

The source is the page [Privacy](../frontend/src/pages/privacy.tsx): both change together.

Encryption: only that of the system (HTTPS), hence `ITSAppUsesNonExemptEncryption` false in `app.json`.

## Notes for the review

> No account is needed: the app opens on a first duel, "Which one do you prefer?". Tap a side to listen, swipe to choose, then pick the albums you know. To see friends, rankings together and the map, sign in with the test account below.
>
> Covers and 30-second previews come from the public API of Deezer.
>
> What people write is only a name and the titles of their playlists. A filter refuses slurs; anyone can be reported or blocked from the three dots of their page; we
> read the reports and suspend accounts. Accounts are deleted from Settings, "Delete my account".
>
> Signing in with Apple both opens an account and creates it. The name asked just after is the one that friends see: it is filled with the first name that Apple gives, and can be any other.

The test account is made on the public site the day of the review, with a few friends and rankings. Its password is only given to Apple.

## The day a version is sent

1. The version goes up in `mobile/app.json`; the app is built with `EXPO_PUBLIC_SITE`, the address of the site.
2. `python -m app.core.app_contract` keeps the routes it uses ([why](../backend/README.md#api-conventions)).
3. `OLDEST_APP` only goes up when an old version can really no longer work: everyone who has it is stopped until they update.
