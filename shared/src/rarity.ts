/** From which part of the people whose taste is more common: said to me, then by me. Plain, and kind at both ends: niche is not better than mainstream. */
const TASTES: [from: number, toMe: string, byMe: string][] = [
  [0.8, "One of a kind: few people share your taste", "One of a kind: few people share my taste"],
  [0.6, "Your taste stands out from the crowd", "My taste stands out from the crowd"],
  [0.4, "A bit like everyone, a bit like no one", "A bit like everyone, a bit like no one"],
  [0.2, "Lots of people love what you love", "Lots of people love what I love"],
  [0, "You love what everyone loves", "I love what everyone loves"],
];

const at = (rarity: number) => TASTES.find(([from]) => rarity >= from) ?? TASTES[TASTES.length - 1]!;

/** What the map of tastes says of me. The same words on the site and in the app. */
export const rarityVerdict = (rarity: number): string => at(rarity)[1];

/** The same, in what I share. */
export const rarityInMyWords = (rarity: number): string => at(rarity)[2];
