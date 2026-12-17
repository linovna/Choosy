/** The trophies drawn pixel by pixel, on the grid of the avatars and with the same dithering (`pixel-avatar.ts`). */
import { MOTIF_NAMES, MOTIFS, randomFrom, SIDE } from "@/lib/pixel-avatar";
import { hidden, INK, LILAC, part, PLUM, PURPLE, type Draw, type Ramp } from "@/lib/trophies/draw";
import { turns, type Scene } from "@/lib/trophies/scene";

const { floor, hypot, max, min } = Math;
type Mask = (x: number, y: number) => boolean;
/** From 0, the darkest of the metal, to 4; or a colour. */
type Shade = (x: number, y: number) => number | string;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
/** By whole pixels, without anything between. */
const jumps = (...stops: [number, number][]) => ({
  frames: `0%{transform:none;animation-timing-function:step-end}${stops.map(([at, x]) => `${at}%{transform:translateX(${(x * 96) / SIDE}px);animation-timing-function:step-end}`).join("")}100%{transform:none}`,
});
const light = (x: number, y: number) => 2.5 - ((x + y - 24) / 24) * 1.9;
const disc = (cx: number, cy: number, r: number): Mask => (x, y) => hypot(x - cx, y - cy) <= r;
const oval = (cx: number, cy: number, rx: number, ry: number): Mask => (x, y) => hypot((x - cx) / rx, (y - cy) / ry) <= 1;
const any = (...masks: Mask[]): Mask => (x, y) => masks.some((mask) => mask(x, y));
const shape = (points: [number, number][]): Mask => (x, y) =>
  points.reduce((inside, [a, b], i) => {
    const [c, d] = points.at(i - 1)!;
    return b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a ? !inside : inside;
  }, false);

export class Grid {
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

/** What turns with its head: the first column of each piece at rest, how many it takes, and where it is around the head. */
const FACE = {
  leftEye: [4, 8, -30], rightEye: [12, 8, 30], beak: [11, 2, 0],
  // Behind.
  leftNape: [5, 4, 140], nape: [10, 4, 180], rightNape: [15, 4, 220],
} satisfies Record<string, [left: number, width: number, degrees: number]>;

export const owl: Draw = (metal, tier) => {
  const grid = new Grid(metal).fill(
    any(oval(12, 13, 8.8, 9.6), shape([[3.5, 1], [10, 5], [4, 10]]), shape([[20.5, 1], [14, 5], [20, 10]])),
    (x, y) => light(x, y) + (y > 14 && (floor(x / 2) + floor(y / 2)) % 2 ? -1 : 0.3),
  );
  grid.rect(8, 22, 2, 1, LILAC).rect(14, 22, 2, 1, LILAC);
  if (tier === 2) grid.spark(21, 19).spark(12, 2);
  const eye = (cx: number, look: number) => {
    const ball = disc(cx, 9, 4);
    const lid = (until: number, seam: string) => new Grid(metal).fill((x, y) => ball(x, y) && y < until, (x, y) => (y > until - 1 ? seam : light(x, y) - 0.4), false).svg();
    return (
      new Grid(metal).fill(ball, () => PURPLE, false).svg() +
      part("pupils", new Grid(metal).rect(cx - 1 + look, 8, 3, 3, INK).dot(cx - 1 + look, 8, "#ffffff").svg()) +
      hidden("half", lid(9, metal[1])) + hidden("shut", lid(13, metal[0]))
    );
  };
  const feather = ([left]: readonly number[]) => {
    const marks = new Grid(metal);
    for (const y of [6, 10]) marks.rect(left!, y, 1, 2, metal[1]).rect(left! + 3, y, 1, 2, metal[1]).rect(left! + 1, y + 2, 2, 1, metal[1]);
    return marks.svg();
  };
  return (
    grid.svg() +
    hidden("leftNape", feather(FACE.leftNape)) + hidden("nape", feather(FACE.nape)) + hidden("rightNape", feather(FACE.rightNape)) +
    part("leftEye", eye(8, tier === 2 ? 0 : 1)) +
    part("rightEye", tier === 1 ? new Grid(metal).wink(16, 9).svg() : eye(16, 0)) +
    part("beak", new Grid(metal).rect(11, 11, 2, 2, "#ffffff").rect(11, 13, 2, 1, LILAC).svg())
  );
};

/** All the way round, as only an owl can, with a rest while it looks behind: how far the head is, in degrees, at each part of the scene. */
const HEAD = [[20, 0], [42, 180], [52, 180], [72, 360]] as const;
const TURNING = 26;
const around = ([left, width, degrees]: readonly [number, number, number]) => {
  const [start, end] = [HEAD[0][0], HEAD.at(-1)![0]];
  const frames = Array.from({ length: TURNING + 1 }, (_, i) => {
    const at = start + ((end - start) * i) / TURNING;
    const next = max(1, HEAD.findIndex(([stop]) => stop >= at));
    const [[from, a], [to, b]] = [HEAD[next - 1]!, HEAD[next]!];
    const t = (at - from) / (to - from);
    const angle = ((a + (b - a) * t * t * (3 - 2 * t) + degrees) * Math.PI) / 180;
    // As on a cylinder: a piece gets narrower as it goes to the side, by whole pixels.
    const wide = min(width, Math.round((width * Math.cos(angle)) / Math.cos(Math.PI / 6)));
    const x = max(4, min(20 - wide, Math.round(12 + 8 * Math.sin(angle) - wide / 2)));
    return `${Math.round(at * 10) / 10}%{opacity:${wide > 0 ? 1 : 0};transform:translateX(${(x - left) * 4}px) scaleX(${max(0, wide) / width});animation-timing-function:step-end}`;
  });
  const isBehind = Math.abs(degrees) > 90;
  const rest = `{opacity:${isBehind ? 0 : 1};transform:none;animation-timing-function:step-end}`;
  return { origin: `${left * 4}px 0`, frames: `0%${rest}${frames.join("")}${end + 0.1}%,100%${rest}` };
};
/** Seen between these parts of the scene only. */
const shown = (...spans: [from: number, to: number][]) => ({
  frames: `0%{opacity:0;animation-timing-function:step-end}${spans.map(([from, to]) => `${from}%{opacity:1;animation-timing-function:step-end}${to}%{opacity:0;animation-timing-function:step-end}`).join("")}100%{opacity:0}`,
});
/** A slow blink, a glance, the whole turn, then two quick blinks, as if nothing had happened. */
export const owlScene: Scene = {
  ...Object.fromEntries(Object.entries(FACE).map(([piece, place]) => [piece, around(place)])),
  half: shown([3, 5], [10, 12], [78, 79.5], [85, 86.5]),
  shut: shown([5, 10], [79.5, 82], [86.5, 89]),
  pupils: jumps([14, 1], [66, -1], [75, 0]),
};

/** It takes a crown, then an aura. */
export const ghost: Draw = (metal, tier) => {
  const body: Mask = (x, y) => (y < 12 ? hypot(x - 12, y - 12) <= 8.6 : x > 3.4 && x < 20.6 && y < (floor((x - 3) / 3) % 2 ? 20 : 22));
  const grid = new Grid(metal).fill(body, (x, y) => light(x, y) + 0.5);
  const pupils = new Grid(metal);
  for (const cx of [8, 16]) {
    grid.fill(disc(cx, 12, 3.1), () => "#ffffff", false);
    pupils.rect(cx, 11, 2, 2, INK).dot(cx, 11, LILAC);
  }
  if (tier > 0) {
    grid.rect(8, 2, 8, 2, PURPLE);
    for (const x of [8, 11, 12, 15]) grid.dot(x, 1, PURPLE).dot(x, 0, LILAC);
  }
  if (tier === 2) grid.spark(2, 6).spark(21, 7);
  return grid.svg() + part("pupils", pupils.svg());
};
export const ghostScene: Scene = { pupils: jumps([12, -1], [18, -2], [46, -1], [52, 0], [66, -2], [80, 0]) };

/** Two reels, two eyes. */
export const cassette: Draw = (metal, tier) => {
  const grid = new Grid(metal).fill((x, y) => x > 0 && x < 24 && y > 4 && y < 20 && min(x, 24 - x) + min(y - 4, 20 - y) >= 2);
  grid.rect(3, 6, 18, 2, PURPLE).rect(3, 8, 18, 7, INK);
  let reels = "";
  for (const [i, cx] of [7, 17].entries()) {
    if (tier === 1 && cx === 17) grid.rect(cx - 2, 11, 5, 1, LILAC);
    else grid.fill(disc(cx, 11.5, 3.1), () => (tier === 2 ? metal[3] : LILAC), false);
    if (tier !== 1 || i === 0) reels += part(`reel${i}`, new Grid(metal).rect(cx, 10, 2, 2, INK).dot(cx, 10, "#ffffff").svg());
  }
  grid.fill(shape([[6, 20], [8, 16], [16, 16], [18, 20]]), () => metal[1], false).rect(9, 17, 1, 1, INK).rect(14, 17, 1, 1, INK);
  if (tier === 2) grid.spark(21, 4);
  return grid.svg() + reels;
};
/** The tape goes from one reel to the other. */
export const cassetteScene: Scene = { reel0: turns("28px 46px", 3), reel1: turns("68px 46px", 3) };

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

/** The one that helps to write the app, as it looks in a terminal. It puts headphones on for the rarer records. */
export const coder: Draw = (metal, tier) => {
  const layer = (draw: (grid: Grid) => Grid) => draw(new Grid(metal)).svg();
  const box = (x: number, y: number, w: number, h: number): Mask => (i, j) => i > x && i < x + w && j > y && j < y + h;
  const legs = [[5, 8], [14, 17]].flat();
  const top = 7;
  return (
    part("left", layer((g) => g.fill(box(1, top + 4, 4, 3)))) + part("right", layer((g) => g.fill(box(19, top + 4, 4, 3)))) +
    legs.map((x, i) => part(`leg${i % 2}`, layer((g) => g.fill(box(x, top + 9, 2, 5), () => 1.4)))).join("") +
    part("body", layer((g) => {
      g.fill(box(4, top, 16, 11), (x, y) => light(x, y) + 0.4);
      if (tier > 0) {
        g.rect(6, top - 3, 12, 1, LILAC).rect(4, top - 2, 16, 1, PURPLE).rect(3, top - 1, 2, 2, PURPLE).rect(19, top - 1, 2, 2, PURPLE);
        for (const x of [2, 19]) g.rect(x, top + 1, 3, 5, PURPLE).rect(x, top + 1, 1, 4, LILAC).rect(x + 2, top + 2, 1, 4, PLUM);
      }
      return g;
    }) + part("eyes", layer((g) => (tier === 1 ? g.rect(8, top + 3, 2, 4, INK).rect(13, top + 5, 1, 1, INK).rect(14, top + 4, 2, 1, INK).rect(16, top + 5, 1, 1, INK) : g.rect(8, top + 3, 2, 4, INK).rect(14, top + 3, 2, 4, INK))))) +
    // It thinks.
    `<g class="thought" opacity="0"><path d="M82 4V20M75 8L89 16M75 16L89 8" stroke="${LILAC}" stroke-width="3" stroke-linecap="round"/></g>` +
    (tier === 2 ? layer((g) => g.spark(2, 3).spark(21, 21)) : "")
  );
};
const steps = (...stops: [at: number, x: number, y: number][]) => ({
  frames: `0%{transform:none;animation-timing-function:step-end}${stops.map(([at, x, y]) => `${at}%{transform:translate(${x * 4}px,${y * 4}px);animation-timing-function:step-end}`).join("")}100%{transform:none}`,
});
export const coderScene: Scene = {
  // It thinks, then has it: arms up, and a little dance.
  thought: { origin: "82px 12px", frames: `0%,4%{opacity:0;animation-timing-function:step-end}${Array.from({ length: 9 }, (_, i) => `${6 + i * 4}%{opacity:1;transform:rotate(${i * 30}deg) scale(${[0.6, 0.8, 1, 1.1, 1, 0.8][i % 6]});animation-timing-function:step-end}`).join("")}42%,100%{opacity:0}` },
  eyes: steps([8, 1, -1], [26, 2, -1], [42, 0, 0]),
  body: steps([44, 0, -1], [50, 0, 0], [56, 0, -1], [62, 0, 0], [68, 0, -1], [74, 0, 0], [80, 0, -1], [86, 0, 0]),
  left: steps([44, 0, -4], [50, 0, -2], [56, 0, -4], [62, 0, -2], [68, 0, -4], [74, 0, -2], [80, 0, -4], [86, 0, 0]),
  right: steps([44, 0, -2], [50, 0, -4], [56, 0, -2], [62, 0, -4], [68, 0, -2], [74, 0, -4], [80, 0, -2], [86, 0, 0]),
  leg0: steps([44, 0, -1], [50, 0, 0], [56, 0, -1], [62, 0, 0], [68, 0, -1], [74, 0, 0], [80, 0, -1], [86, 0, 0]),
  leg1: steps([50, 0, -1], [56, 0, 0], [62, 0, -1], [68, 0, 0], [74, 0, -1], [80, 0, 0], [86, 0, 0]),
};
