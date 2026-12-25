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
/** The same to find the regions, closer: two crowds that nearly touch are still two. Chosen with the next ones, see docs/ranking/vectors.md. */
const REGION_REACH = 0.045;
/** Two hills are one when the pass between them is nearly as high as the lower one… */
const PASS = 0.85;
/** …or when chance alone could have dug it, in standard deviations of the number of people there. */
const SURE = 1.5;
/** A region has at least this part of everyone, and as many people. */
const LEAST = { part: 0.01, people: 8 };

export interface Terrain {
  /** 1 at the busiest place. */
  height: Float32Array;
  /** The hill each cell belongs to, the most crowded first; -1 where nobody is. */
  region: Int16Array;
  /** Of each region, its place on a wheel cut in as many colours as there are regions. */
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
  const region = hills(blur(people, (REGION_REACH / (2 * EDGE)) * GRID), height, people);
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

/**
 * Water that goes down: from the busiest cell to the emptiest, each joins the hill next to it, and starts one when there is none.
 * `busy`: the people around each cell. `height`: the ground that is drawn, all of which gets a region.
 */
function hills(busy: Float32Array, height: Float32Array, people: Float32Array): Int16Array {
  const cells = Array.from(height.keys()).filter((i) => height[i]! > SEEN);
  cells.sort((a, b) => busy[b]! - busy[a]! || height[b]! - height[a]!);
  const of = new Int32Array(GRID * GRID).fill(-1);
  const peaks: number[] = [];
  const parent: number[] = [];
  const passes: { a: number; b: number; high: number }[] = [];
  const root = (hill: number): number => (parent[hill] === hill ? hill : (parent[hill] = root(parent[hill]!)));
  for (const cell of cells) {
    const near = [...new Set(AROUND.map((step) => of[cell + step] ?? -1).filter((hill) => hill >= 0))];
    const highest = AROUND.reduce((best, step) => ((of[cell + step] ?? -1) >= 0 && (best < 0 || busy[cell + step]! > busy[best]!) ? cell + step : best), -1);
    of[cell] = highest < 0 ? peaks.push(busy[cell]!) - 1 : of[highest]!;
    if (highest < 0) parent.push(of[cell]!);
    for (const a of near) for (const b of near) if (a < b) passes.push({ a, b, high: busy[cell]! });
  }
  // The highest passes first, as they were met. The square root of a count varies by one half, whatever the count.
  for (const { a, b, high } of passes) {
    const [p, q] = [root(a), root(b)];
    const [low, top] = peaks[p]! < peaks[q]! ? [p, q] : [q, p];
    if (p !== q && (high > PASS * peaks[low]! || 2 * (Math.sqrt(peaks[low]!) - Math.sqrt(high)) < SURE)) parent[low] = top;
  }
  const crowd = () => {
    const count = new Map<number, number>();
    for (const cell of cells) count.set(root(of[cell]!), (count.get(root(of[cell]!)) ?? 0) + people[cell]!);
    return [...count].sort((a, b) => b[1] - a[1]);
  };
  // The smallest ones join the neighbour they are the most open to or, when they touch nobody, the closest one.
  const least = Math.max(LEAST.people, LEAST.part * people.reduce((a, b) => a + b, 0));
  for (let groups = crowd(); groups.length > 1 && groups.at(-1)![1] < least; groups = crowd()) {
    const small = groups.at(-1)![0];
    const pass = passes.find(({ a, b }) => (root(a) === small) !== (root(b) === small));
    parent[small] = pass ? root(root(pass.a) === small ? pass.b : pass.a) : closest(small);
  }
  function closest(hill: number): number {
    const mine = cells.filter((cell) => root(of[cell]!) === hill);
    let [best, least] = [hill, Infinity];
    for (const cell of cells) {
      if (root(of[cell]!) === hill) continue;
      for (const from of mine) {
        const far = ((cell % GRID) - (from % GRID)) ** 2 + (Math.floor(cell / GRID) - Math.floor(from / GRID)) ** 2;
        if (far < least) [best, least] = [root(of[cell]!), far];
      }
    }
    return best;
  }
  const rank = new Map(crowd().map(([hill], i) => [hill, i]));
  const region = new Int16Array(GRID * GRID).fill(-1);
  for (const cell of cells) region[cell] = rank.get(root(of[cell]!))!;
  return region;
}

/** One of its own for each region, or two far apart would seem to be linked. Those that touch are as far as possible on the wheel. */
function colour(region: Int16Array): number[] {
  const count = region.reduce((a, b) => Math.max(a, b), -1) + 1;
  const touch = Array.from({ length: count }, () => new Uint8Array(count));
  region.forEach((mine, cell) => {
    for (const step of [1, GRID]) {
      const other = region[cell + step] ?? -1;
      if (mine >= 0 && other >= 0 && mine !== other) touch[mine]![other] = touch[other]![mine] = 1;
    }
  });
  const colours = Array.from({ length: count }, (_, i) => i);
  /** How much the colour of a region looks like the others, above all like those it touches. */
  const alike = (mine: number) =>
    colours.reduce((sum, other, i) => {
      const apart = Math.abs(colours[mine]! - other);
      return i === mine ? sum : sum + (touch[mine]![i] ? 1 : 0.15) / Math.min(apart, count - apart) ** 2;
    }, 0);
  const swap = (a: number, b: number) => ([colours[a], colours[b]] = [colours[b]!, colours[a]!]);
  for (let isBetter = true; isBetter; ) {
    isBetter = false;
    for (let a = 0; a < count; a++)
      for (let b = 0; b < a; b++) {
        const before = alike(a) + alike(b);
        swap(a, b);
        if (alike(a) + alike(b) < before - 1e-9) isBetter = true;
        else swap(a, b);
      }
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
