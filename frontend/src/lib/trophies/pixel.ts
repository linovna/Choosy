/** The trophies drawn pixel by pixel, on the grid of the avatars and with the same dithering (`pixel-avatar.ts`). */
import { MOTIF_NAMES, MOTIFS, randomFrom, SIDE } from "@/lib/pixel-avatar";
import { INK, LILAC, PLUM, PURPLE, type Draw, type Ramp } from "@/lib/trophies/draw";

const { abs, floor, hypot, max, min, sin } = Math;
type Mask = (x: number, y: number) => boolean;
/** From 0, the darkest of the metal, to 4; or a colour. */
type Shade = (x: number, y: number) => number | string;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
const light = (x: number, y: number) => 2.5 - ((x + y - 24) / 24) * 1.9;
const disc = (cx: number, cy: number, r: number): Mask => (x, y) => hypot(x - cx, y - cy) <= r;
const oval = (cx: number, cy: number, rx: number, ry: number): Mask => (x, y) => hypot((x - cx) / rx, (y - cy) / ry) <= 1;
const any = (...masks: Mask[]): Mask => (x, y) => masks.some((mask) => mask(x, y));
const shape = (points: [number, number][]): Mask => (x, y) =>
  points.reduce((inside, [a, b], i) => {
    const [c, d] = points.at(i - 1)!;
    return b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a ? !inside : inside;
  }, false);

class Grid {
  readonly pixels = new Map<number, string>();
  constructor(readonly metal: Ramp) {}

  dot(x: number, y: number, colour: string) {
    if (x >= 0 && y >= 0 && x < SIDE && y < SIDE) this.pixels.set(y * SIDE + x, colour);
    return this;
  }
  rect(x: number, y: number, w: number, h: number, colour: string) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.dot(i, j, colour);
    return this;
  }
  /** With `edge`, the side of the light is bright and the other one dark. */
  fill(mask: Mask, shade: Shade = light, edge = true) {
    const has = (i: number, j: number) => i >= 0 && j >= 0 && i < SIDE && j < SIDE && mask(i + 0.5, j + 0.5);
    for (let j = 0; j < SIDE; j++)
      for (let i = 0; i < SIDE; i++) {
        if (!has(i, j)) continue;
        const value = shade(i + 0.5, j + 0.5);
        if (typeof value === "string") {
          this.dot(i, j, value);
          continue;
        }
        const clamped = max(0, min(4, value));
        let tone = min(4, floor(clamped) + (clamped % 1 > BAYER[(j % 4) * 4 + (i % 4)]! ? 1 : 0));
        if (edge && (!has(i + 1, j) || !has(i, j + 1))) tone = 0;
        else if (edge && (!has(i - 1, j) || !has(i, j - 1))) tone = tone > 2 ? 3 : 1;
        this.dot(i, j, this.metal[tone]!);
      }
    return this;
  }
  spark(x: number, y: number, big = false) {
    this.dot(x, y, "#ffffff");
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      this.dot(x + a, y + b, big ? "#ffffff" : LILAC);
      if (big) this.dot(x + 2 * a, y + 2 * b, LILAC);
    }
    return this;
  }
  eye(cx: number, cy: number, look: number) {
    return this.fill(disc(cx, cy, 4), () => PURPLE, false).rect(cx - 1 + look, cy - 1, 3, 3, INK).dot(cx - 1 + look, cy - 1, "#ffffff");
  }
  wink(cx: number, cy: number) {
    this.rect(cx - 2, cy - 2, 4, 1, PURPLE).rect(cx - 3, cy - 1, 6, 1, PURPLE).rect(cx - 4, cy, 3, 1, PURPLE).rect(cx + 1, cy, 3, 1, PURPLE);
    return this.rect(cx - 4, cy + 1, 2, 1, PLUM).rect(cx + 2, cy + 1, 2, 1, PLUM);
  }
  svg() {
    const paths = new Map<string, string>();
    for (const [at, colour] of this.pixels) paths.set(colour, `${paths.get(colour) ?? ""}M${at % SIDE} ${floor(at / SIDE)}h1v1h-1z`);
    return `<g transform="scale(${96 / SIDE})" shape-rendering="crispEdges">${[...paths].map(([colour, d]) => `<path fill="${colour}" d="${d}"/>`).join("")}</g>`;
  }
}

/** Struck with the motif of an avatar, drawn from the ranking it rewards: no two are alike. */
export const coin: Draw = (metal, _tier, seed) => {
  const random = randomFrom(seed);
  const motif = MOTIFS[MOTIF_NAMES[floor(random() * MOTIF_NAMES.length)]!](random);
  const at = (x: number, y: number) => motif((x - 12) / 9, (y - 12) / 9);
  const inner = disc(12, 12, 9.2);
  const values: number[] = [];
  for (let j = 0.5; j < SIDE; j++) for (let i = 0.5; i < SIDE; i++) if (inner(i, j)) values.push(at(i, j));
  const [low, high] = [min(...values), max(...values)];
  return new Grid(metal).fill(disc(12, 12, 11.4)).fill(inner, (x, y) => (((at(x, y) - low) / (high - low) - 0.5) * 1.35 + 0.5) * 4, false).svg();
};

export const owl: Draw = (metal, tier) => {
  const grid = new Grid(metal).fill(
    any(oval(12, 13, 8.8, 9.6), shape([[3.5, 1], [10, 5], [4, 10]]), shape([[20.5, 1], [14, 5], [20, 10]])),
    (x, y) => light(x, y) + (y > 14 && (floor(x / 2) + floor(y / 2)) % 2 ? -1 : 0.3),
  );
  grid.eye(8, 9, tier === 2 ? 0 : 1);
  if (tier === 1) grid.wink(16, 9);
  else grid.eye(16, 9, 0);
  grid.rect(11, 11, 2, 2, "#ffffff").rect(11, 13, 2, 1, LILAC).rect(8, 22, 2, 1, LILAC).rect(14, 22, 2, 1, LILAC);
  if (tier === 2) grid.spark(21, 19).spark(12, 2);
  return grid.svg();
};

/** It takes a crown, then an aura. */
export const ghost: Draw = (metal, tier) => {
  const body: Mask = (x, y) => (y < 12 ? hypot(x - 12, y - 12) <= 8.6 : x > 3.4 && x < 20.6 && y < (floor((x - 3) / 3) % 2 ? 20 : 22));
  const grid = new Grid(metal).fill(body, (x, y) => light(x, y) + 0.5);
  for (const cx of [8, 16]) grid.fill(disc(cx, 12, 3.1), () => "#ffffff", false).rect(cx, 11, 2, 2, INK).dot(cx, 11, LILAC);
  if (tier > 0) {
    grid.rect(8, 2, 8, 2, PURPLE);
    for (const x of [8, 11, 12, 15]) grid.dot(x, 1, PURPLE).dot(x, 0, LILAC);
  }
  if (tier === 2) grid.spark(2, 6).spark(21, 7);
  return grid.svg();
};

/** Two reels, two eyes. */
export const cassette: Draw = (metal, tier) => {
  const grid = new Grid(metal).fill((x, y) => x > 0 && x < 24 && y > 4 && y < 20 && min(x, 24 - x) + min(y - 4, 20 - y) >= 2);
  grid.rect(3, 6, 18, 2, PURPLE).rect(3, 8, 18, 7, INK);
  for (const cx of [7, 17]) {
    if (tier === 1 && cx === 17) grid.rect(cx - 2, 11, 5, 1, LILAC);
    else grid.fill(disc(cx, 11.5, 3.1), () => (tier === 2 ? metal[3] : LILAC), false).rect(cx, 10, 2, 2, INK).dot(cx, 10, "#ffffff");
  }
  grid.fill(shape([[6, 20], [8, 16], [16, 16], [18, 20]]), () => metal[1], false).rect(9, 17, 1, 1, INK).rect(14, 17, 1, 1, INK);
  if (tier === 2) grid.spark(21, 4);
  return grid.svg();
};

export const crown: Draw = (metal, tier) => {
  // Its left half, from the third row down.
  const rows = [
    "...........#", "..........##", ".#........##", "###......###", ".##......###", ".###....####", ".####..#####", ".#####.#####",
    ".###########", ".###########", ".###########", ".###########", "..##########", "............", "..##########", "..##########",
  ];
  const grid = new Grid(metal).fill((x, y) => rows[floor(y) - 3]?.[x < 12 ? floor(x) : 23 - floor(x)] === "#");
  for (const x of tier > 0 ? [5, 11, 12, 18] : [11, 12]) grid.rect(x, 13, 1, 2, PURPLE);
  if (tier > 0) for (const x of [5, 11, 18]) grid.dot(x, 13, LILAC);
  if (tier === 2) grid.spark(12, 3, true).spark(1, 5).spark(22, 5);
  return grid.svg();
};

/** Two wings, one motif. */
export const butterfly: Draw = (metal, tier) => {
  const from = (x: number) => abs(x - 12);
  const wing: Mask = (x, y) => oval(6.4, 7.6, 5.2, 5.9)(from(x), y) || oval(5.2, 16.8, 4.3, 4.7)(from(x), y) || (from(x) < 5 && y > 7 && y < 18);
  const grid = new Grid(metal).fill(wing, (x, y) => 2.3 + 1.5 * sin([0.8, 1, 1.25][tier]! * hypot(from(x) - 1, y - 12) + tier));
  for (const x of [5, 17]) {
    grid.rect(x, 6, 2, 2, tier > 0 ? PURPLE : metal[0]).dot(x, 6, tier > 0 ? LILAC : metal[1]);
    if (tier === 2) grid.rect(x === 5 ? 6 : 16, 17, 2, 2, PURPLE);
  }
  grid.rect(11, 6, 2, 14, PLUM).rect(11, 6, 2, 2, PURPLE);
  for (const [x, y] of [[10, 4], [13, 4], [9, 3], [14, 3], [10, 5], [13, 5]] as const) grid.dot(x, y, LILAC);
  if (tier === 2) grid.spark(21, 20);
  return grid.svg();
};

export const heart: Draw = (metal, tier) => {
  const grid = new Grid(metal).fill(
    any(disc(6.8, 8.2, 5.6), disc(17.2, 8.2, 5.6), shape([[1.6, 10.4], [22.4, 10.4], [12, 22.4]]), shape([[7, 6], [17, 6], [17, 12], [7, 12]])),
    (x, y) => light(x, y) - 0.1,
  );
  grid.rect(5, 6, 3, 2, metal[4]).rect(5, 8, 1, 2, metal[4]);
  if (tier > 0) grid.fill(any(disc(10, 10.6, 2.4), disc(14, 10.6, 2.4), shape([[7.6, 11.4], [16.4, 11.4], [12, 16.4]])), () => PURPLE, false);
  if (tier === 2) grid.spark(18, 6, true);
  return grid.svg();
};
