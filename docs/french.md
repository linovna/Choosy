# Choosy in French

The app and the site speak English and French: the language of the device if it is one of the two, English otherwise, until another
one is chosen in the settings. How it works is in `shared/src/i18n.ts`; this page says how to write.

## The voice

- As one speaks to a friend: "tu", short, plain, warm. No jargon, no exclamation marks to look happy.
- Say what the English means, not its words. If French needs to be longer, say less.
- Buttons are verbs in the infinitive: "Classer", "Réessayer". Sentences say "tu". What someone says of themselves is "mon", "mes", as in English,
  and so is the name that stands for them in a list or a comparison: "Moi", "Moi, responsable", never "Toi".
- Never guess whether someone is a man or a woman: "C’est prêt" and not "Tu es prêt", "Entre amis" and not "Tes amies".
- A capital at the start only: "Carte des goûts". The names of songs, albums and people stay as they are.

## The words

| English | French | |
|---|---|---|
| to rank, a ranking | classer, un classement | |
| song, track | titre | one word for both |
| duel | duel | |
| much better (a strong win) | bien mieux, une nette préférence | the longer swipe |
| equal, can't choose | égalité, impossible de choisir | |
| skip | passer | |
| tied | à égalité | |
| rating | score | a "note" is what one never gives |
| margin | marge | |
| popularity | popularité | out of ten |
| placement | premiers duels | what comes before a ranking is stable: the word itself is never shown |
| round | tour | |
| favourite, favourites | préféré, préférés | |
| the clearest favourite | le préféré le plus net | the first song furthest ahead of the others |
| record | disque | a wall of them: "mes disques" |
| gold, platinum, diamond | or, platine, diamant | "disque d’or", "disque de platine", "disque de diamant" |
| skin | skin, masculine | |
| the mix, the final | le mix, la finale | |
| taste map | carte des goûts | |
| compatible, the same taste | compatible, les mêmes goûts | |
| group, manager | groupe, responsable | |
| guest | sans compte, invité | "invité" only where a noun is needed |
| challenge | défi | |
| reveal | découvrir | |
| put away | ne plus proposer | |
| to archive a ranking, the archive | archiver, les archives | never "cacher", which is about who sees it |
| to ask a friend to rank something | proposer | "demander" stays for becoming friends |
| swipe | swipe, swiper | the word people use for a gesture on a phone |
| preview | extrait | |
| cover | pochette | |
| story, playlist, widget | the same | |

## In the code

```tsx
import { phrase, t } from "@choosy/shared/i18n";
import { plural, tn } from "@choosy/shared/format";

t("{name} ranks it", { name })                                       // the English sentence is the key
tn(people, "{n} person ranked it", "{n} people ranked it")           // its French, under the second one: ["{n} personne l'a classé", "{n} personnes l'ont classé"]
t("{duels} to {record}", { duels: plural(left, "duel"), record: goalOf(next.name) })    // the words of `plural` are under "{n} duels"
t("You <b>never</b> give a mark", { b: (words) => <Words kind="strong">{words}</Words> })
t("Open // a button")                                                // what follows " // " is not shown: it tells two uses apart
```

- One whole sentence, with its values inside. Glued pieces cannot change their order.
- The French goes in `shared/src/fr/<area>.ts`; what several areas say goes in `words.ts`.
- Type a plain apostrophe and plain spaces: `t` puts the real apostrophe, and the narrow space before `: ; ? ! »` and after `«`.
- Write "de {name}" and "que {name}": they become "d’Ana", "qu’Ana". So "disque de {record}" gives "disque d’or".
- How far the next record is, "13 duels avant l’or", comes from `duelsToNext`, in `shared/src/next-up.ts`; the names of the records come from `record-names.ts`.
- A text is never made when a module loads, since the language may change: use a function, or `phrase("Friends")` in the table and
  `t(NAMES[who])` where it shows. Nor inside a worklet: make it before.
- Numbers, dates and lists of names come from `format.ts`: `exact`, `compact`, `decimal`, `percent`, `nth`, `formatDay`, `namesOf`.
- The names of the records come from `record-names.ts` ("or", "l’or", "Disque d’or"), those of the skins from `titleOfWorn` and `titleOfEyes`.
- The two long articles of the site, the maths and the tastes, are written whole in each language: `how-it-works-maths.tsx` and
  `how-it-works-maths-french.tsx`, with the same formulas and figures. `how-it-works.test.tsx` fails when a paragraph, a formula or a number is in one only.
- A technical text that the script takes for a sentence ends its line with `// not shown`.

`node shared/scripts/texts.ts` lists what is left to translate, everywhere or under a path: `… texts.ts mobile/src/home`.
`shared/src/french.test.ts` fails when a text is shown without `t`, when a sentence has no French, and when a French one is no longer said.

The pages of who runs Choosy (`/admin`), on the site and in the app, stay in English. Only the way to them, in the settings, is translated.
