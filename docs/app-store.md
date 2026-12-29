# The page of the App Store

What is typed in App Store Connect, in three languages: French (France), English (U.K.) and English (U.S.). The two English pages are the same.
The App Store of France looks in the French page and in the English (U.K.) one
([Apple](https://developer.apple.com/help/app-store-connect/reference/app-information/app-store-localizations/)): without that one, its keywords are lost there.
Words of two pages are not put together: each keyword only meets those of its own page.

| Field, and its limit | French | English |
|---|---|---|
| Name (30) | Choosy : classement de musique (30) | Choosy: rank your music (23) |
| Subtitle (30) | Tes albums en duel entre amis (29) | Two songs, one choice (21) |
| Keywords (100 bytes) | `classer,playlist,chanson,titre,comparer,gout,musical,noter,top,favori,prefere,artiste,rap,vote,carte` (100) | `album,playlist,ranking,rating,tier,list,versus,battle,duel,taste,friends,compare,favourite,top,swipe` (100) |
| Category | Music, then Entertainment | the same |
| Age | 13 and over: people see the names and pictures of others | the same |
| Support, privacy | the address of the site, then `/privacy` | the same |

Keywords: commas without spaces, more than two letters each, and none that is already in the name, the subtitle or the category, which are searched too. An accent
counts for two bytes, so they have none. Never the name of another app or company, Deezer included: Apple refuses it. The description may name it, and is not searched.

## In French

**Promotional text (170, here 159).** Quel est vraiment le meilleur titre de l’album ? Choisis entre deux titres, encore et encore, et découvre-le. Puis regarde si tes amis entendent la même chose.

**Description (4000, here 855).**

> Tu connais ton album préféré par cœur. Mais quel titre passe en premier ? Et lequel en dernier ?
>
> Choosy te fait écouter deux titres. Glisse vers celui que tu préfères. Quelques minutes plus tard, ton classement est là, et c’est vraiment le tien : ici, personne ne met de note.
>
> - N’importe quel album, n’importe quelle playlist publique de Deezer. Touche une pochette pour écouter un extrait.
> - Or, platine, diamant : un disque pour chaque album que tu connais bien.
> - Envoie un lien : le même album à classer, sans voir ton classement. Puis vous découvrez à quel point vous êtes d’accord.
> - Des groupes, pour faire un classement à plusieurs.
> - Une carte des goûts, pour voir qui écoute la musique comme toi.
> - Une finale où le meilleur de toute ta musique se rencontre, jusqu’à tes cinq titres préférés.
>
> Pas besoin de compte pour commencer. Pas de pub.

**Pictures (6.9 inches).** The same as in English, of the app in French, with these sentences: "Deux titres. Un choix." "Ton vrai classement." "Entendez-vous la même chose ?"
"Trouve qui écoute comme toi." "Tes cinq préférés." "Un disque pour chaque album."

## In English

**Promotional text (170, here 145).** Which song of the album is really the best? Swipe between two songs, again and again, and find out. Then see if your friends hear the same thing.

**Description (4000, here 651).**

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

Used for the app to work only, linked to the person, never to follow them elsewhere: email address, name, photo (the cover of a ranking, if chosen), what they rank and play, the days when they come,
the albums, playlists and people they no longer want suggested, friends, an identifier for the account and one for notifications, with the time difference of the phone. No advertising, no contacts, and the phone is never asked where it is.

"Customer Support", linked to the person, for the app to work: the ideas and problems that people write to us from the settings. They are kept with the
version of the app and the model of the phone, until they are handled or the account is deleted.

"Other Data", the model of the phone, is linked to the person because of those messages, for the app to work. It is also added to the totals of a day, for analytics.
Apple takes one answer for each type of data: linked.

For analytics, not linked to the person: "Coarse Location", which is only the country of the connection, added to the totals of a day.

The source is the page [Privacy](../frontend/src/pages/privacy.tsx): both change together.

Encryption: only that of the system (HTTPS), hence `ITSAppUsesNonExemptEncryption` false in `app.json`.

## Notes for the review

> No account is needed: after four short pages, answer "No, pick albums", and pick some that you know. In a duel, tap a side to listen, swipe to choose. To see friends, rankings together and the map, sign in with the test account below.
>
> Covers and 30-second previews come from the public API of Deezer.
>
> What people write for others is only a name and the titles of their playlists. The ideas and problems they send from the settings are only read by us. A filter refuses slurs; anyone can be reported or blocked from the three dots of their page; we
> read the reports and suspend accounts. Accounts are deleted from Settings, then one's own name at the top, "Delete my account".
>
> Signing in with Apple both opens an account and creates it. The name asked just after is the one that friends see: it is filled with the first name that Apple gives, and can be any other.

The test account is made on the public site the day of the review, with a few friends and rankings. Its password is only given to Apple.

## The day a version is sent

1. The version goes up in `mobile/app.json` each time, for TestFlight too: 1.0.1 for small changes, 1.1.0 for new features, and 2.0.0 the day the app is on the App Store; the app is built with `EXPO_PUBLIC_SITE`, the address of the site.
2. `python -m app.core.app_contract` keeps the routes it uses ([why](../backend/README.md#api-conventions)).
3. `OLDEST_APP` only goes up when an old version can really no longer work: everyone who has it is stopped until they update.
