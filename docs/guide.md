# A guide to Choosy

For whoever discovers the project and wants to understand it in ten minutes. No need to code. It explains the idea of each part, and says
where to read the rest.

## From a duel to a ranking

You open an album. Choosy never asks for a mark out of ten: it plays two songs and asks which one you prefer.

1. **You answer.** One is better, much better, or you cannot choose.
2. **Every song gets a rating.** They all start at 800. After each answer, the app looks for the ratings that best explain everything you have said so far,
   and not only your last answer. A song that beats strong ones climbs more than one that beats weak ones.
3. **The app knows what it does not know.** Each rating has a margin of doubt, which shrinks as you play. Two songs that are too close
   to call are shown as tied.
4. **The next duel is chosen to teach the most**: songs that played little, against others of about the same level. One in four is drawn at random, for the surprise.
5. **The ranking earns a record** once every song has played enough: gold, then platinum, then diamond.

When several people rank the same album, each has one voice, however much they play.

To go further: [the rules](ranking-rules.md), or [the studies](ranking/README.md) that led to them.

## The parts, and how they talk

```mermaid
flowchart LR
  site["The site"] --> server
  app["The iPhone app"] --> server
  server["The server<br>rules, ratings, friends"] --> database[("The database<br>accounts, duels, rankings")]
  server --> deezer["Deezer<br>titles, covers, previews"]
```

- **The site and the app** are what you see. They draw the screens, play the music, and ask the server for everything else. They share part of their code, so
  that a rule is written once.
- **The server** decides. It checks who may see what, computes the ratings and chooses the duels.
- **The database** remembers. [Its page](database.html) shows every table and what links them: download it and open it in a browser.
- **Deezer** gives the titles, the covers and the 30-second previews. Choosy hosts no music.

## The services it relies on

| Service | What it does here | What it costs |
|---|---|---|
| [GitHub](https://github.com/linovna/Choosy) | keeps the code and its history, and runs the checks before a release | free |
| Vercel | puts the site and the server online | free at this size |
| Neon | hosts the database | free at this size |
| Deezer | the music catalogue, open to all, with a limit on how many requests one can make | free |
| Apple | TestFlight, to try the app before everyone, then the App Store | a yearly membership |

## How a novelty reaches people

1. It is written on a **branch**, a copy of the code where nothing can break for the others.
2. Once finished and checked, it joins **`dev`**, which gathers what is ready. A second site, with made-up people, is there to try it.
3. Now and then, `dev` goes into **`main`**. The checks run again, then Vercel updates the public site and its database by itself.
4. The **iPhone app** does not follow by itself: a new version is built on a Mac and sent to TestFlight.

The site and the app are therefore not always at the same point, and the server keeps working with the versions of the app already installed.

## Small glossary

| Word | Meaning |
|---|---|
| Duel | two songs, one question |
| Placement | the first duels of a ranking, until every song has played enough to have a place |
| Mix | duels taken from all your rankings |
| Final | the songs that stand out in all your rankings meet, and the first five go on your profile |
| Record | gold, platinum or diamond: how far a ranking has gone |
| Skin | another look for your records or for the eyes, earned by a feat |
| Compatibility | how much two people agree on the music that both ranked |
| Backend, frontend | the server, the site |
| API | the list of questions that the site and the app may ask the server |
| Migration | a change to the shape of the database, applied without losing what it holds |

## Where to go next

- What Choosy wants to be: [product vision](product-vision.md)
- Who sees what, between friends and strangers: [social rules](social-rules.md)
- Why the big choices were made, and what was turned down: [decision records](adr)
- What is planned: [todo](todo.md), in French
- To run it on a computer: [README](../README.md#run-it)
