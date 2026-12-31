/** How much the seam between the two covers leans, on each side of its middle, in % of the width. */
export const LEAN = 16;

/** One card out of two leans the other way. */
export const isFlipped = (duelId: number) => duelId % 2 === 1;

/** Which cover is under a finger, on a card at rest: the seam leans, so the middle of the card is not the limit everywhere. */
export function sideAt({ x, y }: { x: number; y: number }, { size, height, duelId }: { size: number; height: number; duelId: number }): 0 | 1 {
  const lean = ((isFlipped(duelId) ? -LEAN : LEAN) * size) / 100;
  return x > size / 2 + lean * (1 - (2 * y) / height) ? 1 : 0;
}
