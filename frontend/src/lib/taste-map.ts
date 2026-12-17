/** Where everyone goes on the map of tastes, and how crowded each place is. Positions come from the server, between -1 and 1. */

export interface Spot {
  x: number;
  y: number;
}

export interface Frame {
  /** From a position to the share of the width and of the height, 0 to 1. */
  place: (spot: Spot) => { left: number; top: number };
  /** In pixels, for one unit of the map. */
  scale: number;
}

/** Everyone, as large as the drawing allows: a distance is the same in every direction. `aside`: more room kept at the left, for a title. */
export function frame(spots: Spot[], width: number, height: number, margin: number, aside = 0): Frame {
  const xs = spots.map((s) => s.x);
  const ys = spots.map((s) => s.y);
  const [left, right, bottom, top] = [min(xs), max(xs), min(ys), max(ys)];
  const scale = Math.min((width - aside - 2 * margin) / Math.max(right - left, 1e-6), (height - 2 * margin) / Math.max(top - bottom, 1e-6));
  return {
    scale,
    place: ({ x, y }) => ({
      left: 0.5 + ((x - (left + right) / 2) * scale + aside / 2) / width,
      top: 0.5 - ((y - (bottom + top) / 2) * scale) / height,
    }),
  };
}

// Not Math.min(...values), which fails on thousands of them.
const min = (values: number[]) => values.reduce((a, b) => Math.min(a, b), Infinity);
const max = (values: number[]) => values.reduce((a, b) => Math.max(a, b), -Infinity);

/** `name` is null for someone who may not be named. */
export type Someone = Spot & { name: string | null };

export function peopleOf({ dots, names }: { dots: number[]; names: (string | null)[] }): Someone[] {
  return names.map((name, i) => ({ x: dots[2 * i]! / 10_000, y: dots[2 * i + 1]! / 10_000, name }));
}

/** How wide everyone is for one unit of height, within what a page can show. */
export function shapeOf(spots: Spot[]): number {
  const wide = (values: number[]) => max(values) - min(values);
  return Math.min(2, Math.max(0.9, wide(spots.map((s) => s.x)) / Math.max(wide(spots.map((s) => s.y)), 1e-6)));
}

/** The names that can be read: the first ones win, and none is written over a face. Sizes in pixels. */
export function readable<T extends Spot & { name: string }>(names: T[], faces: Spot[], place: Frame["place"], width: number, height: number): T[] {
  const letter = width < 640 ? 7 : 8;
  const taken = faces.map((face) => ({ ...place(face), half: 16 }));
  return names.filter((name) => {
    const spot = { ...place(name), half: (Math.min(16, name.name.length) * letter) / 2 };
    const isFree = taken.every(
      (other) => Math.abs(other.left - spot.left) * width > other.half + spot.half + 16 || Math.abs(other.top - spot.top) * height > 36,
    );
    if (isFree) taken.push(spot);
    return isFree;
  });
}

/** In words, from the part of the people whose taste is more common. */
export function rarityVerdict(rarity: number): string {
  if (rarity >= 0.8) return "A niche taste";
  if (rarity >= 0.6) return "Off the beaten track";
  if (rarity >= 0.4) return "Between niche and mainstream";
  if (rarity >= 0.2) return "Rather mainstream";
  return "A mainstream taste";
}

/** Where faces go on a line, 0 to 1, for each of them to be seen: in their order, and where they are when there is room. Sorted by `at`. */
export function spread(faces: { at: number; room: number }[]): number[] {
  const spots = faces.map(({ at }) => at);
  const gap = (i: number) => (faces[i]!.room + faces[i + 1]!.room) / 2;
  for (let i = spots.length - 2; i >= 0; i--) spots[i] = Math.min(spots[i]!, spots[i + 1]! - gap(i));
  // Pushed past the start, they come back from there.
  if (spots.length > 0) spots[0] = Math.max(0, spots[0]!);
  for (let i = 1; i < spots.length; i++) spots[i] = Math.max(spots[i]!, spots[i - 1]! + gap(i - 1));
  return spots;
}

/** Who is the closest to a point of the screen, within `reach` pixels. */
export function nearest<T extends Spot>(
  spots: T[],
  point: { x: number; y: number },
  reach: number,
  place: Frame["place"],
  { zoom, x, y }: { zoom: number; x: number; y: number },
  { width, height }: { width: number; height: number },
): T | null {
  let [found, gap]: [T | null, number] = [null, reach];
  for (const spot of spots) {
    const { left, top } = place(spot);
    const far = Math.hypot(left * width * zoom + x - point.x, top * height * zoom + y - point.y);
    if (far <= gap) [found, gap] = [spot, far];
  }
  return found;
}
