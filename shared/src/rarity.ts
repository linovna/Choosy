import { phrase, t, type Phrase } from "./i18n";

/** From which part of the people whose taste is more common: said to me, then by me. Plain, and kind at both ends: niche is not better than mainstream. */
const TASTES: [from: number, toMe: Phrase, byMe: Phrase][] = [
  [0.8, phrase("One of a kind: few people share your taste"), phrase("One of a kind: few people share my taste")],
  [0.6, phrase("Your taste stands out from the crowd"), phrase("My taste stands out from the crowd")],
  [0.4, phrase("A bit like everyone, a bit like no one"), phrase("A bit like everyone, a bit like no one")],
  [0.2, phrase("Lots of people love what you love"), phrase("Lots of people love what I love")],
  [0, phrase("You love what everyone loves"), phrase("I love what everyone loves")],
];

const at = (rarity: number) => TASTES.find(([from]) => rarity >= from) ?? TASTES[TASTES.length - 1]!;

/** What the map of tastes says of me. The same words on the site and in the app. */
export const rarityVerdict = (rarity: number): string => t(at(rarity)[1]);

/** The same, in what I share. */
export const rarityInMyWords = (rarity: number): string => t(at(rarity)[2]);
