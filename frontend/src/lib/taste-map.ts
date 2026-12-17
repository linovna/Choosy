/** Where everyone goes on the map of tastes, and how crowded each place is. Positions come from the server, between -1 and 1. */

export interface Spot {
  x: number;
  y: number;
}

export interface Frame {
  /** From a position to the share of the width and of the height, 0 to 1. */
  place: (spot: Spot) => { left: number; top: number };
}

/** Everyone, as large as the drawing allows: a distance is the same in every direction. */
export function frame(spots: Spot[], width: number, height: number, margin: number): Frame {
  const xs = spots.map((s) => s.x);
  const ys = spots.map((s) => s.y);
  const [left, right, bottom, top] = [min(xs), max(xs), min(ys), max(ys)];
  const scale = Math.min((width - 2 * margin) / Math.max(right - left, 1e-6), (height - 2 * margin) / Math.max(top - bottom, 1e-6));
  return {
    place: ({ x, y }) => ({
      left: 0.5 + ((x - (left + right) / 2) * scale) / width,
      top: 0.5 - ((y - (bottom + top) / 2) * scale) / height,
    }),
  };
}

// Not Math.min(...values), which fails on thousands of them.
const min = (values: number[]) => values.reduce((a, b) => Math.min(a, b), Infinity);
const max = (values: number[]) => values.reduce((a, b) => Math.max(a, b), -Infinity);

export function spotsOf(dots: number[]): Spot[] {
  return Array.from({ length: dots.length / 2 }, (_, i) => ({ x: dots[2 * i]! / 1000, y: dots[2 * i + 1]! / 1000 }));
}

/** How wide everyone is for one unit of height, within what a page can show. */
export function shapeOf(spots: Spot[]): number {
  const wide = (values: number[]) => max(values) - min(values);
  return Math.min(2, Math.max(0.9, wide(spots.map((s) => s.x)) / Math.max(wide(spots.map((s) => s.y)), 1e-6)));
}

export const CELLS = 96;
const REACH = 8;

export interface Crowd {
  /** CELLS lines of CELLS places, from the top left: 1 at the busiest one. */
  grid: Float32Array;
  at: (point: Point) => number;
}

/** In shares of the width and of the height of the drawing. */
interface Point {
  left: number;
  top: number;
}

/** How crowded each place of the drawing is. */
export function crowding(points: Point[]): Crowd {
  const grid = new Float32Array(CELLS * CELLS);
  const cell = (share: number) => Math.min(CELLS - 1, Math.max(0, Math.floor(share * CELLS)));
  for (const { left, top } of points) {
    const [column, row] = [cell(left), cell(top)];
    for (let y = Math.max(0, row - REACH); y <= Math.min(CELLS - 1, row + REACH); y++)
      for (let x = Math.max(0, column - REACH); x <= Math.min(CELLS - 1, column + REACH); x++)
        grid[y * CELLS + x]! += Math.exp((-4.5 * ((x - column) ** 2 + (y - row) ** 2)) / REACH ** 2);
  }
  const busiest = grid.reduce((a, b) => Math.max(a, b), 1e-6);
  return { grid: grid.map((n) => n / busiest), at: ({ left, top }) => grid[cell(top) * CELLS + cell(left)]! / busiest };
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
