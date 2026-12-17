import type { Spot } from "@/lib/taste-map";

/**
 * The map of tastes as a ground: how crowded each place is, the hills, and the lines of equal height. Everything is measured on the
 * map itself, not on the screen: the same people make the same hills on a phone and on a large screen.
 */

/** Cells on each side of a square that holds the whole map, from -EDGE to EDGE, with an empty border so that every line closes. */
export const GRID = 160;
export const EDGE = 1.25;
/** How far a person counts around them. */
const REACH = 0.06;
/** Two hills are one when the pass between them is nearly as high as the lower one. */
const PASS = 0.75;
/** In the order of the wheel: the first one is next to the last. One for each region, or two far apart would seem to be linked. */
export const COLOURS = 8;
const MOST_REGIONS = COLOURS;

export interface Terrain {
  /** 1 at the busiest place. */
  height: Float32Array;
  /** The hill each cell belongs to, the most crowded first; -1 where nobody is. */
  region: Int16Array;
  /** Of each region, 0 to COLOURS - 1, each used once. */
  colours: number[];
}

/** The place of a position in the grid, in cells, not rounded. */
export const toCell = (value: number) => ((value + EDGE) / (2 * EDGE)) * GRID - 0.5;
export const cellOf = ({ x, y }: Spot) => Math.round(toCell(y)) * GRID + Math.round(toCell(x));
const toValue = (cell: number) => ((cell + 0.5) / GRID) * 2 * EDGE - EDGE;

/** The middle of each cell where someone is. `crowd`: cell, people, cell, people… */
export function placesOf(crowd: number[]): Spot[] {
  return crowd.filter((_, i) => i % 2 === 0).map((cell) => ({ x: toValue(cell % GRID), y: toValue(Math.floor(cell / GRID)) }));
}

export function terrain(crowd: number[]): Terrain {
  const people = new Float32Array(GRID * GRID);
  for (let i = 0; i < crowd.length; i += 2) people[crowd[i]!] = crowd[i + 1]!;
  const height = blur(people, (REACH / (2 * EDGE)) * GRID);
  const top = height.reduce((a, b) => Math.max(a, b), 1e-9);
  for (let i = 0; i < height.length; i++) height[i]! /= top;
  const region = hills(height, people);
  return { height, region, colours: colour(region) };
}

/** Gaussian, `sigma` in cells: lines, then columns. */
export function blur(values: Float32Array, sigma: number): Float32Array<ArrayBuffer> {
  const far = Math.ceil(3 * sigma);
  const weights = Array.from({ length: 2 * far + 1 }, (_, i) => Math.exp(-((i - far) ** 2) / (2 * sigma ** 2)));
  const pass = (from: Float32Array, step: number, across: number) => {
    const to = new Float32Array(GRID * GRID);
    for (let line = 0; line < GRID; line++)
      for (let i = 0; i < GRID; i++) {
        const value = from[line * across + i * step]!;
        if (value === 0) continue;
        for (let k = Math.max(-far, -i); k <= Math.min(far, GRID - 1 - i); k++) to[line * across + (i + k) * step]! += value * weights[k + far]!;
      }
    return to;
  };
  return pass(pass(values, 1, GRID), GRID, 1);
}

const AROUND = [-1, 1, -GRID, GRID, -GRID - 1, -GRID + 1, GRID - 1, GRID + 1];
const SEEN = 0.004;

/** Water that goes down: from the highest cell to the lowest, each joins the hill next to it, and starts one when there is none. */
function hills(height: Float32Array, people: Float32Array): Int16Array {
  const cells = Array.from(height.keys()).filter((i) => height[i]! > SEEN);
  cells.sort((a, b) => height[b]! - height[a]!);
  const of = new Int32Array(GRID * GRID).fill(-1);
  const peaks: number[] = [];
  const parent: number[] = [];
  const passes: { a: number; b: number; high: number }[] = [];
  const root = (hill: number): number => (parent[hill] === hill ? hill : (parent[hill] = root(parent[hill]!)));
  for (const cell of cells) {
    const near = [...new Set(AROUND.map((step) => of[cell + step] ?? -1).filter((hill) => hill >= 0))];
    const highest = AROUND.reduce((best, step) => ((of[cell + step] ?? -1) >= 0 && (best < 0 || height[cell + step]! > height[best]!) ? cell + step : best), -1);
    of[cell] = highest < 0 ? peaks.push(height[cell]!) - 1 : of[highest]!;
    if (highest < 0) parent.push(of[cell]!);
    for (const a of near) for (const b of near) if (a < b) passes.push({ a, b, high: height[cell]! });
  }
  const join = (a: number, b: number) => {
    const [low, high] = peaks[a]! < peaks[b]! ? [a, b] : [b, a];
    parent[low] = high;
  };
  // The highest passes first, as they were met.
  for (const { a, b, high } of passes) {
    const [p, q] = [root(a), root(b)];
    if (p !== q && high > PASS * Math.min(peaks[p]!, peaks[q]!)) join(p, q);
  }
  const crowd = () => {
    const count = new Map<number, number>();
    for (const cell of cells) count.set(root(of[cell]!), (count.get(root(of[cell]!)) ?? 0) + people[cell]!);
    return [...count].sort((a, b) => b[1] - a[1]);
  };
  // The smallest ones join the neighbour they are the most open to. One that touches nobody stays an island.
  const all = people.reduce((a, b) => a + b, 0);
  const alone = new Set<number>();
  for (;;) {
    const groups = crowd();
    const small = groups.filter(([hill]) => !alone.has(hill)).at(-1);
    if (!small || (groups.length <= MOST_REGIONS && small[1] >= 0.03 * all)) break;
    const pass = passes.find(({ a, b }) => (root(a) === small[0]) !== (root(b) === small[0]));
    if (!pass) alone.add(small[0]);
    else parent[small[0]] = root(pass.a) === small[0] ? root(pass.b) : root(pass.a);
  }
  const rank = new Map(crowd().map(([hill], i) => [hill, i]));
  const region = new Int16Array(GRID * GRID).fill(-1);
  for (const cell of cells) region[cell] = rank.get(root(of[cell]!))!;
  return region;
}

/** One of its own, as far as possible on the wheel from those of the regions it touches. */
function colour(region: Int16Array): number[] {
  const touching: Set<number>[] = Array.from({ length: region.reduce((a, b) => Math.max(a, b), -1) + 1 }, () => new Set());
  region.forEach((mine, cell) => {
    for (const step of [1, GRID]) {
      const other = region[cell + step] ?? -1;
      if (mine < 0 || other < 0 || mine === other) continue;
      touching[mine]!.add(other);
      touching[other]!.add(mine);
    }
  });
  const colours: number[] = [];
  const apart = (a: number, b: number) => Math.min(Math.abs(a - b), COLOURS - Math.abs(a - b));
  for (const others of touching) {
    const near = [...others].flatMap((other) => colours[other] ?? []);
    // Nobody next to it yet: far from all the others, for the few largest regions to share the wheel.
    const avoided = near.length > 0 ? near : colours;
    const room = (c: number) => Math.min(COLOURS, ...avoided.map((other) => apart(c, other)));
    const free = Array.from({ length: COLOURS }, (_, c) => c).filter((c) => !colours.includes(c));
    colours.push(free.reduce((best, c) => (room(c) > room(best) ? c : best), free[0] ?? 0));
  }
  return colours;
}

export type Loop = { x: number; y: number }[];

/** The closed lines where the ground is at `level`, in cells. */
export function outline(height: Float32Array, level: number): Loop[] {
  const at = (x: number, y: number) => height[y * GRID + x]!;
  // An edge of the grid is named by its first corner, and by whether it goes right or down. A line enters a cell by one, leaves by another,
  // always with the high side on the same hand: following them comes back to the start.
  const right = (x: number, y: number) => 2 * (y * GRID + x);
  const down = (x: number, y: number) => 2 * (y * GRID + x) + 1;
  const next = new Map<number, number>();
  for (let y = 0; y < GRID - 1; y++)
    for (let x = 0; x < GRID - 1; x++) {
      const [a, b, c, d] = [at(x, y) > level, at(x + 1, y) > level, at(x + 1, y + 1) > level, at(x, y + 1) > level];
      if (a === b && b === c && c === d) continue;
      const [T, R, B, L] = [right(x, y), down(x + 1, y), right(x, y + 1), down(x, y)];
      const enters = [a && !b && T, b && !c && R, c && !d && B, d && !a && L].filter((e) => e !== false);
      const leaves = [b && !a && T, c && !b && R, d && !c && B, a && !d && L].filter((e) => e !== false);
      if (enters.length === 1) next.set(enters[0]!, leaves[0]!);
      else if (a) next.set(T, L).set(B, R);
      else next.set(L, B).set(R, T);
    }
  const point = (edge: number) => {
    const [cell, goesDown] = [edge >> 1, edge & 1];
    const [x, y] = [cell % GRID, Math.floor(cell / GRID)];
    const [from, to] = [at(x, y), goesDown ? at(x, y + 1) : at(x + 1, y)];
    const part = (level - from) / (to - from);
    return goesDown ? { x, y: y + part } : { x: x + part, y };
  };
  const loops: Loop[] = [];
  while (next.size > 0) {
    const loop: Loop = [];
    let edge: number | undefined = next.keys().next().value;
    while (edge !== undefined && next.has(edge)) {
      loop.push(point(edge));
      const following: number = next.get(edge)!;
      next.delete(edge);
      edge = following;
    }
    loops.push(loop);
  }
  return loops;
}
