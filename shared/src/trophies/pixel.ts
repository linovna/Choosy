/** The trophies drawn pixel by pixel, on the grid of the avatars and with the same dithering (`pixel-avatar.ts`). */
import { MOTIFS, type Random, randomFrom, ripple, SIDE } from "../pixel-avatar";
import { hidden, INK, LILAC, part, PLUM, PURPLE, TURN, type Draw, type Ramp } from "./draw";
import { turns, type Scene } from "./scene";

const { floor, hypot, max, min } = Math;
type Mask = (x: number, y: number) => boolean;
/** From 0, the darkest of the metal, to 4; or a colour. */
type Shade = (x: number, y: number) => number | string;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
/** By whole pixels, without anything between. */
const jumps = (...stops: [number, number][]) => ({
  frames: `0%{transform:none;animation-timing-function:step-end}${stops.map(([at, x]) => `${at}%{transform:translateX(${(x * 96) / SIDE}px);animation-timing-function:step-end}`).join("")}100%{transform:none}`,
});
const steps = (...stops: [at: number, x: number, y: number][]) => ({
  frames: `0%{transform:none;animation-timing-function:step-end}${stops.map(([at, x, y]) => `${at}%{transform:translate(${x * 4}px,${y * 4}px);animation-timing-function:step-end}`).join("")}100%{transform:none}`,
});
const light = (x: number, y: number) => 2.5 - ((x + y - 24) / 24) * 1.9;
const disc = (cx: number, cy: number, r: number): Mask => (x, y) => hypot(x - cx, y - cy) <= r;
const oval = (cx: number, cy: number, rx: number, ry: number): Mask => (x, y) => hypot((x - cx) / rx, (y - cy) / ry) <= 1;
const any = (...masks: Mask[]): Mask => (x, y) => masks.some((mask) => mask(x, y));
const shape = (points: [number, number][]): Mask => {
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
  const [left, right, top, bottom] = [min(...xs), max(...xs), min(...ys), max(...ys)];
  return (x, y) => {
    if (x < left || x > right || y < top || y > bottom) return false;
    let inside = false;
    // By number, not by pair: it is asked for every pixel of every drawing.
    for (let i = 0, last = xs.length - 1; i < xs.length; last = i++) {
      const b = ys[i]!;
      const d = ys[last]!;
      if (b > y !== d > y && x < ((xs[last]! - xs[i]!) * (y - b)) / (d - b) + xs[i]!) inside = !inside;
    }
    return inside;
  };
};

class Grid {
  readonly pixels = new Map<number, string>();
  /** `margin`: how many pixels it may go past each side. */
  constructor(readonly metal: Ramp, readonly margin = 0) {}

  private holds(x: number, y: number) {
    const { margin } = this;
    return x >= -margin && y >= -margin && x < SIDE + margin && y < SIDE + margin;
  }

  dot(x: number, y: number, colour: string) {
    if (this.holds(x, y)) this.pixels.set((y + this.margin) * (SIDE + 2 * this.margin) + x + this.margin, colour);
    return this;
  }
  rect(x: number, y: number, w: number, h: number, colour: string) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.dot(i, j, colour);
    return this;
  }
  /** With `edge`, the side of the light is bright and the other one dark. */
  fill(mask: Mask, shade: Shade = light, edge = true) {
    const wide = SIDE + 2 * this.margin;
    // Asked once for each pixel: the wings of the owl are forty drawings, made as it starts to move.
    const inside = Array.from({ length: wide * wide }, (_, at) => mask((at % wide) - this.margin + 0.5, floor(at / wide) - this.margin + 0.5));
    const has = (i: number, j: number) => this.holds(i, j) && inside[(j + this.margin) * wide + i + this.margin]!;
    for (let j = -this.margin; j < SIDE + this.margin; j++)
      for (let i = -this.margin; i < SIDE + this.margin; i++) {
        if (!has(i, j)) continue;
        const value = shade(i + 0.5, j + 0.5);
        if (typeof value === "string") {
          this.dot(i, j, value);
          continue;
        }
        const clamped = max(0, min(4, value));
        let tone = min(4, floor(clamped) + (clamped % 1 > BAYER[(j & 3) * 4 + (i & 3)]! ? 1 : 0));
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
    const wide = SIDE + 2 * this.margin;
    const paths = new Map<string, string>();
    for (const at of this.pixels.keys()) {
      const colour = this.pixels.get(at)!;
      const follows = (next: number) => next % wide > 0 && this.pixels.get(next) === colour && this.pixels.get(next - 1) === colour;
      if (follows(at)) continue;
      let n = 1;
      while (follows(at + n)) n++;
      paths.set(colour, `${paths.get(colour) ?? ""}M${(at % wide) - this.margin} ${floor(at / wide) - this.margin}h${n}v1h-${n}z`);
    }
    return `<g transform="scale(${96 / SIDE})" shape-rendering="crispEdges">${[...paths].map(([colour, d]) => `<path fill="${colour}" d="${d}"/>`).join("")}</g>`;
  }
}

/** The outline of each coin, for a size. */
const COINS: [Outline, Outline, Outline] = [
  (size) => disc(12, 12, size),
  // Eight sides.
  (size) => (x, y) => {
    const [u, v] = [Math.abs(x - 12), Math.abs(y - 12)];
    return max(u, v, (u + v) * 0.72) <= size * 0.97;
  },
  // Eight points.
  (size) => (x, y) => hypot(x - 12, y - 12) <= size * (0.92 + 0.09 * Math.cos(8 * Math.atan2(y - 12, x - 12))),
];
type Outline = (size: number) => Mask;
/** The motifs of the avatars, with a flower that only the coins have. */
const SHADES = {
  ...MOTIFS,
  flower: (random: Random) => {
    const [petals, turn, phase] = [3 + Math.floor(random() * 4), random() * TURN, random() * TURN];
    return (x: number, y: number) => ripple(Math.hypot(x, y) * 4 + Math.cos(petals * Math.atan2(y, x) + turn) * 0.9 + phase);
  },
};
interface Striking {
  motif: keyof typeof SHADES;
  /** The numbers that draw it, from 0 to 1, as `SHADES` asks for them. */
  numbers: number[];
  /** How far each one may go from there for another ranking. */
  vary: number[];
  /** Folded in eight, it becomes a rose window. */
  folded?: true;
}
/**
 * The first of each is the one of the collection. Nothing is stored: a ranking finds its coin again from its number, so
 * changing these lists, even adding to them, changes coins that people already have.
 */
const STRIKINGS: [Striking[], Striking[], Striking[]] = [
  [{ motif: "diamond", numbers: [0.325, 0.285, 0.538], vary: [0.5, 0.5, 0.7], folded: true }, { motif: "swirl", numbers: [0.53, 0.608, 0.59], vary: [1, 1, 0] }, { motif: "swirl", numbers: [0.53, 0.608, 0.59], vary: [1, 1, 0], folded: true }],
  [{ motif: "flower", numbers: [0.333, 0.222, 0.082], vary: [1, 1, 0.35], folded: true }, { motif: "waves", numbers: [0.426, 0.511, 0.354], vary: [1, 1, 1] }, { motif: "waves", numbers: [0.426, 0.511, 0.354], vary: [1, 1, 1], folded: true }],
  [
    { motif: "swirl", numbers: [0.002, 0.663, 0.202], vary: [1, 1, 0] },
    // The same with two arms, then folded.
    { motif: "swirl", numbers: [0.002, 0.663, 0.8], vary: [1, 1, 0] },
    { motif: "flower", numbers: [0.333, 0.222, 0.082], vary: [1, 1, 1], folded: true },
    { motif: "swirl", numbers: [0.002, 0.663, 0.8], vary: [1, 1, 0], folded: true },
  ],
];

/** Struck as the avatars are drawn: the ranking it rewards chooses one of the motifs of its metal, and its numbers. */
export const coin: Draw = (metal, tier, seed) => {
  const random = randomFrom(seed);
  const strikings = STRIKINGS[tier];
  const { motif, numbers, vary, folded } = strikings[seed === 0 ? 0 : floor(random() * strikings.length)]!;
  const drawn = numbers.map((n, i) => (seed === 0 ? n : (n + (random() - 0.5) * vary[i]! + 1) % 1));
  let next = 0;
  const shade = SHADES[motif](() => drawn[next++]!);
  const at = (x: number, y: number) => {
    const [u, v] = [(x - 12) / 9, (y - 12) / 9];
    return folded ? shade(max(Math.abs(u), Math.abs(v)), min(Math.abs(u), Math.abs(v))) : shade(u, v);
  };
  const outline = COINS[tier];
  const inner = outline(9.2);
  const values: number[] = [];
  for (let j = 0.5; j < SIDE; j++) for (let i = 0.5; i < SIDE; i++) if (inner(i, j)) values.push(at(i, j));
  const [low, high] = [min(...values), max(...values)];
  return new Grid(metal).fill(outline(11.6)).fill(inner, (x, y) => (((at(x, y) - low) / (high - low) - 0.5) * 1.35 + 0.5) * 4, false).svg();
};

/** What turns with its head: the first column of each piece at rest, how many it takes, and where it is around the head. */
const FACE = {
  leftEye: [4, 8, -30], rightEye: [12, 8, 30], beak: [11, 2, 0],
  // Behind.
  leftNape: [5, 4, 140], nape: [10, 4, 180], rightNape: [15, 4, 220],
} satisfies Record<string, [left: number, width: number, degrees: number]>;

const EARS = any(shape([[3.5, 1], [10, 5], [4, 10]]), shape([[20.5, 1], [14, 5], [20, 10]]));
const BODY = oval(12, 13, 8.8, 9.6);
/** The owl without its face. */
const bird = (metal: Ramp, body: Mask) =>
  new Grid(metal).fill(any(body, EARS), (x, y) => light(x, y) + (y > 14 && (floor(x / 2) + floor(y / 2)) % 2 ? -1 : 0.3)).rect(8, 22, 2, 1, LILAC).rect(14, 22, 2, 1, LILAC);

export const owl: Draw = (metal, tier) => {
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
    part("perched", bird(metal, BODY).svg()) +
    (tier === 2 ? new Grid(metal).spark(21, 19).spark(12, 2).svg() : "") +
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

/** How many pixels its open wings take on each side of the drawing, as a part of its size. */
const SPREAD = 8;
export const owlRoom = SPREAD / SIDE;
/** How high each wing points, in degrees, and how far it is open, at each part of the scene. Between two, it slows down at both ends. */
const SPREADING: [at: number, degrees: number, open: number][] = [[8, -78, 0.55], [30, 52, 1], [36, 52, 1], [50, -30, 1], [64, 44, 1], [68, 44, 1], [88, -78, 0.55]];
const wingAt = (at: number): [number, number] => {
  const next = SPREADING.findIndex(([stop]) => stop >= at);
  if (next <= 0) return next === 0 ? [SPREADING[0]![1], SPREADING[0]![2]] : [SPREADING.at(-1)![1], SPREADING.at(-1)![2]];
  const [[from, a, small], [to, b, large]] = [SPREADING[next - 1]!, SPREADING[next]!];
  const t = (at - from) / (to - from);
  const eased = t * t * (3 - 2 * t);
  return [a + (b - a) * eased, small + (large - small) * eased];
};
const POSES = 40;
const poseAt = (i: number) => 8 + (i * 83) / POSES;
/** The tip follows the shoulder a little later, which makes the wing bend as in the air. */
const wingOf = (at: number): [number, number][] => {
  const joints = 8;
  // Folded, they are the sides of its body.
  const shoulder = 7.5 - ((1 - wingAt(at)[1]) / 0.45) * 3.6;
  const [front, back]: [number, number][][] = [[[shoulder, 11]], [[8, 18]]];
  let [x, y] = [shoulder, 11];
  for (let i = 1; i <= joints; i++) {
    const [degrees, open] = wingAt(at - i * 0.7);
    const angle = ((degrees - i * 2.5) * Math.PI) / 180;
    x -= (open * 14.5 * Math.cos(angle)) / joints;
    y -= (open * 14.5 * Math.sin(angle)) / joints;
    front!.push([x, y]);
    // Long in the middle, and each feather ends on its own.
    const long = [8.5, 9.2, 9.2, 8.8, 8, 7, 5.6, 2.6][i - 1]! * (0.6 + 0.4 * open);
    back!.push([x - long * 0.75 * Math.sin(angle) - 0.1, y + long * Math.cos(angle) * 0.95 + 0.6 * Math.max(0, Math.sin(angle))]);
    if (i < joints) back!.push([x - (long - 1.6) * 0.75 * Math.sin(angle) - 0.8, y + (long - 1.6) * Math.cos(angle)]);
  }
  return [...front!, ...back!.reverse()];
};
/** Its head alone, round under each eye: cut straight, it would look laid on the body. */
const HEAD_ALONE = any((x, y) => y < 9 && BODY(x, y), disc(8, 9, 4.4), disc(16, 9, 4.4));
/** Its body, from the whole of it, wings folded (0), to what is left once they are open (1). */
const chest = (open: number) => oval(12, 13 + open, 8.8 - 2.4 * open, 9.6 - open);
const THINNER = 6;
/** When each of these bodies shows: it gets thinner as the wings leave it, and whole again as they fold. */
const CHESTS = Array.from({ length: THINNER }, (_, i) => {
  const spans: [number, number][] = [];
  for (let pose = 0; pose < POSES; pose++) {
    const open = (wingAt(poseAt(pose))[1] - 0.55) / 0.45;
    if (Math.round(open * (THINNER - 1)) !== i) continue;
    if (spans.at(-1)?.[1] === poseAt(pose)) spans.at(-1)![1] = poseAt(pose + 1);
    else spans.push([poseAt(pose), poseAt(pose + 1)]);
  }
  return spans;
});
/** Behind the rest while it spreads its wings. They are the sides of its body: the more they open, the thinner what is left of it. */
const spreadWings = (metal: Ramp) =>
  Array.from({ length: POSES }, (_, i) => {
    const points = wingOf(poseAt(i));
    const left = shape(points);
    const front = points.slice(0, 9);
    const both: Mask = (x, y) => left(x, y) || left(SIDE - x, y);
    // Bright along the arm, then each row of feathers darker.
    const far = (x: number, y: number) => min(...front.map(([a, b]) => hypot(a - min(x, SIDE - x), b - y)));
    return hidden(`pose${i}`, new Grid(metal, SPREAD).fill(both, (x, y) => (x < 12 ? 3.3 : 2.5) - floor(far(x, y) / 2.4) * 0.75).svg());
  }).join("") + CHESTS.map((_, i) => hidden(`chest${i}`, bird(metal, any(HEAD_ALONE, chest(i / (CHESTS.length - 1)))).svg())).join("");
const wingsOf = new Map<Ramp, string>();
export function owlWings(metal: Ramp) {
  let wings = wingsOf.get(metal);
  if (!wings) wingsOf.set(metal, (wings = spreadWings(metal)));
  return wings;
}
export const owlSpread: Scene = {
  ...Object.fromEntries(Array.from({ length: POSES }, (_, i) => [`pose${i}`, shown([poseAt(i), poseAt(i + 1)])])),
  ...Object.fromEntries(CHESTS.map((spans, i) => [`chest${i}`, shown(...spans)])),
  perched: { frames: "0%{opacity:1;animation-timing-function:step-end}8%{opacity:0;animation-timing-function:step-end}91%,100%{opacity:1}" },
  // Its eyes open with its wings.
  half: shown([5, 8], [21, 24], [93, 94.5]),
  shut: shown([8, 21], [94.5, 97]),
};

/** How a sheet hangs: where its head is, in pixels, how far its hem trails behind, and how much it crouches or spreads its arms. */
interface Hang {
  x: number;
  y: number;
  /** Positive: the hem trails to the right, as when it goes left. */
  drag: number;
  /** The waves along its hem and its sides, in radians. */
  wave: number;
  crouch: number;
  boo: number;
}
const HANGS: Hang = { x: 0, y: 0, drag: 0, wave: 0, crouch: 0, boo: 0 };
/** Its sheet: a head, then cloth that falls, ripples and trails. */
const cloth = ({ x: hx, y: hy, drag, wave, crouch, boo }: Hang): Mask => (x, y) => {
  const [u, v] = [x - hx, y - hy - crouch];
  const down = Math.max(0, v - 12) / 9;
  const shift = drag * down ** 1.4 * 2.4 + 0.7 * Math.sin(wave - v * 0.7) * down;
  const spread = boo * 2.2 * down + crouch * 1.4 * down;
  const arm = boo > 0 && (hypot(u - 12 - (8.6 + boo * 2.6), v - 12.5 + boo * 2.5) <= 2.4 * boo || hypot(u - 12 + (8.6 + boo * 2.6), v - 12.5 + boo * 2.5) <= 2.4 * boo);
  if (arm) return true;
  if (v < 12) return hypot(u - 12, v - 12) <= 8.6 + boo * 0.3;
  const hem = 21 - crouch * 0.6 + boo * 0.6 + 1.25 * Math.sin((u - shift) * 1.15 + wave * 1.3);
  return (u > 3.4 - spread + shift && u < 20.6 + spread + shift && v < hem);
};
/** The sheet of the ghost. `step`: how far its waves have gone. `arms`: raised, to scare. */
const sheet = (metal: Ramp, step = 0, arms = false) => new Grid(metal).fill(cloth({ ...HANGS, wave: (step / 6) * TURN, boo: arms ? 1 : 0 }), (x, y) => light(x, y) + 0.5);
/** It takes a crown, then an aura. */
export const ghost: Draw = (metal, tier) => {
  const eyes = new Grid(metal);
  const pupils = new Grid(metal);
  for (const cx of [8, 16]) {
    eyes.fill(disc(cx, 12, 3.1), () => "#ffffff", false);
    pupils.rect(cx, 11, 2, 2, INK).dot(cx, 11, LILAC);
  }
  const crown = new Grid(metal);
  if (tier > 0) {
    crown.rect(8, 2, 8, 2, PURPLE);
    for (const x of [8, 11, 12, 15]) crown.dot(x, 1, PURPLE).dot(x, 0, LILAC);
  }
  if (tier === 2) crown.spark(2, 6).spark(21, 7);
  return part("still", part("all", part("body", sheet(metal).svg()) + part("face", eyes.svg() + part("pupils", pupils.svg()) + crown.svg())));
};
const FOLDS = 6;
/** Its sheet in the wind, and all its arms up. Under the face, which does not change. */
export const ghostSheets = (metal: Ramp) =>
  part("all", Array.from({ length: FOLDS - 1 }, (_, i) => hidden(`fold${i + 1}`, sheet(metal, i + 1).svg())).join("") + hidden("boo", sheet(metal, 0, true).svg()));
export const ghostMouth = (metal: Ramp) => part("all", hidden("mouth", new Grid(metal).fill(oval(12, 17, 2.1, 2.6), () => INK, false).rect(11, 18, 2, 1, PURPLE).svg()));
/** The opposite of `shown`. */
const away = (...spans: [from: number, to: number][]) => ({
  frames: `0%{opacity:1;animation-timing-function:step-end}${spans.map(([from, to]) => `${from}%{opacity:0;animation-timing-function:step-end}${to}%{opacity:1;animation-timing-function:step-end}`).join("")}100%{opacity:1}`,
});
/** The folds run along its sheet between these moments, one step every `every` % of the scene. */
const fluttering = (every: number, ...spans: [from: number, to: number][]) => {
  const seen: [number, number][][] = Array.from({ length: FOLDS }, () => []);
  for (const [from, to] of spans) for (let i = 0; from + i * every < to; i++) seen[(i + 1) % FOLDS]!.push([from + i * every, min(to, from + (i + 1) * every)]);
  return seen;
};
const foldsOf = (seen: [number, number][][]): Scene => Object.fromEntries(seen.slice(1).map((spans, i) => [`fold${i + 1}`, shown(...spans)]));
type Drift = [at: number, hang: Partial<Hang>, look: number][];
/** Where it is at each part of its scene, from 0 to 100: it drifts left, then right, and comes back. */
const DRIFT: Drift = [
  [0, {}, 0], [14, { x: -1, y: -1, drag: 0.7 }, -2], [34, { x: -3, y: -2, drag: 1.2 }, -2], [46, { x: -1, y: -1, drag: -0.6 }, 0],
  [64, { x: 3, y: -2, drag: -1.2 }, 0], [78, { x: 1, y: -1, drag: 0.6 }, -1], [90, { drag: 0.3 }, 0], [100, {}, 0],
];
/** The same, shorter, then it gathers itself and jumps out. */
const SCARE: Drift = [
  [0, {}, 0], [12, { x: -1, y: -1, drag: 0.7 }, -2], [30, { x: -3, y: -2, drag: 1.2 }, -2], [40, { x: -2, y: -1, drag: -0.5 }, 0],
  [55, { x: 3, y: -2, drag: -1.2 }, 0], [64, { x: 1, y: 0, drag: 0.6 }, -1], [71, { y: 1, crouch: 1 }, -1], [77, { y: -2, boo: 1 }, -1],
  [87, { y: -2, boo: 1 }, -1], [93, { y: -1, drag: 0.2 }, 0], [100, {}, 0],
];
const POSES_OF_THE_GHOST = 32;
/** The scene played as a flip book, one drawing for each moment: cloth is not moved whole. */
const MARGIN = 3;
export const ghostRoom = MARGIN / SIDE;
const hangAt = (drift: Drift, at: number): [Hang, number] => {
  const next = Math.max(1, drift.findIndex(([stop]) => stop >= at));
  const [[from, a, look], [to, b]] = [drift[next - 1]!, drift[next]!];
  const t = (at - from) / (to - from);
  const eased = t * t * (3 - 2 * t);
  const value = (key: keyof Hang) => (a[key] ?? 0) + ((b[key] ?? 0) - (a[key] ?? 0)) * eased;
  return [{ x: Math.round(value("x")), y: Math.round(value("y")), drag: value("drag"), crouch: Math.round(value("crouch")), boo: value("boo") > 0.5 ? 1 : 0, wave: (at / 100) * TURN * 3 }, look];
};
const flipBooks = new Map<string, string>();
export const ghostFlipBook = (scares: boolean) => (metal: Ramp, tier: 0 | 1 | 2) => {
  const key = `${metal[2]}${tier}${scares}`;
  let book = flipBooks.get(key);
  if (book) return book;
  book = Array.from({ length: POSES_OF_THE_GHOST }, (_, i) => {
    const [hang, look] = hangAt(scares ? SCARE : DRIFT, (i / (POSES_OF_THE_GHOST - 1)) * 100);
    const [x, y] = [hang.x, hang.y + hang.crouch];
    const grid = new Grid(metal, MARGIN).fill(cloth(hang), (i, j) => light(i - x, j - y) + 0.5);
    for (const cx of [8, 16]) {
      grid.fill(disc(cx + x, 12 + y, 3.1), () => "#ffffff", false);
      grid.rect(cx + x + look / 2, 11 + y, 2, 2, INK).dot(cx + x + look / 2, 11 + y, LILAC);
    }
    if (hang.boo) grid.fill(oval(12 + x, 17.2 + y, 2.1, 2.6), () => INK, false).rect(11 + x, 18 + y, 2, 1, PURPLE);
    if (tier > 0) {
      grid.rect(8 + x, 2 + y, 8, 2, PURPLE);
      for (const cx of [8, 11, 12, 15]) grid.dot(cx + x, 1 + y, PURPLE).dot(cx + x, y, LILAC);
    }
    if (tier === 2) grid.spark(2 + x, 6 + y).spark(21 + x, 7 + y);
    return hidden(`pose${i}`, grid.svg());
  }).join("");
  flipBooks.set(key, book);
  return book;
};
export const ghostScene: Scene = {
  still: { frames: "0%,100%{opacity:0}" },
  ...Object.fromEntries(Array.from({ length: POSES_OF_THE_GHOST - 1 }, (_, i) => [`pose${i}`, shown([(i * 100) / POSES_OF_THE_GHOST, ((i + 1) * 100) / POSES_OF_THE_GHOST])])),
  // The last stays until the drawing at rest takes its place.
  [`pose${POSES_OF_THE_GHOST - 1}`]: { frames: `0%,${100 - 100 / POSES_OF_THE_GHOST}%{opacity:0;animation-timing-function:step-end}${100 - 100 / POSES_OF_THE_GHOST}%,100%{opacity:1}` },
};
/** What is left of it, as a part of its pixels, while it goes or comes. */
const FADING = [0.75, 0.5, 0.25];
export const ghostFading = (metal: Ramp) =>
  ghostSheets(metal) +
  part("all", FADING.map((left, i) => {
    const grid = sheet(metal);
    for (const at of grid.pixels.keys()) if (BAYER[(floor(at / SIDE) & 3) * 4 + (at % SIDE & 3)]! > left) grid.pixels.delete(at);
    return hidden(`fading${i}`, grid.svg());
  }).join(""));
export const ghostVanishRoom = 10 / SIDE;
/** It fades, all but its eyes, then is somewhere else: on that side. */
export const ghostVanish = (side: 1 | -1, scares: boolean): Scene => {
  const [out, back] = [8, 47];
  const home = fluttering(2, [70, 94]);
  return {
    ...foldsOf(home),
    body: away([out, back + 6], ...(scares ? [[54, 68] as [number, number]] : []), ...home.slice(1).flat().sort(([a], [b]) => a - b)),
    ...Object.fromEntries(FADING.map((_, i) => [`fading${i}`, shown([out + i * 2, out + (i + 1) * 2], [back + (2 - i) * 2, back + (3 - i) * 2])])),
    face: away([26, 42]),
    ...(scares && { boo: shown([54, 68]), mouth: shown([54, 67]) }),
    pupils: jumps([4, -2], [12, 0], [17, -2], [22, 0], [42, side > 0 ? -2 : 0], [53, -1], [70, side > 0 ? -2 : 0], [94, 0]),
    all: steps([30, 9 * side, -5], ...(scares ? ([[54, 9 * side, -7], [57, 9 * side, -6], [60, 9 * side, -7], [63, 9 * side, -6]] as [number, number, number][]) : [[60, 9 * side, -6] as [number, number, number]]), ...Array.from({ length: 9 }, (_, i): [number, number, number] => [70 + i * 2.6, (8 - i) * side, [-6, -5, -4, -3, -3, -2, -2, -1, 0][i]!])),
  };
};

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

/** Its idea: a spark cut by hand, its ten rays uneven in length, width and spacing, each a little bent, their ends cut askew. */
const THOUGHT = `<path d="M83.0 11.3L81.1 11.1L81.4 3.5L82.9 4.2ZM83.3 12.0L81.7 10.7L85.4 6.9L87.1 7.6ZM83.0 12.6L82.5 11.0L89.4 8.7L89.3 10.2ZM82.5 13.2L83.1 11.3L88.2 13.5L87.0 15.0ZM81.8 13.2L83.2 12.0L87.6 16.5L86.9 18.0ZM81.2 12.9L82.9 12.7L83.1 20.2L81.7 19.7ZM80.6 12.1L82.6 13.2L80.4 17.5L78.5 17.3ZM80.9 11.5L81.7 13.2L75.2 15.6L75.2 13.9ZM81.5 10.8L81.0 12.8L75.6 11.6L75.3 9.9ZM82.1 10.8L80.8 12.0L76.6 6.1L78.2 5.7ZM80.4 10.9L82.3 10.2L83.8 11.3L83.6 13.2L81.7 14L80.3 12.9Z"/>`;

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
    `<g class="thought" opacity="0" fill="${LILAC}" stroke="${LILAC}" stroke-width="0.35" stroke-linejoin="round">${THOUGHT}</g>` +
    (tier === 2 ? layer((g) => g.spark(2, 3).spark(21, 21)) : "")
  );
};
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
/** What its screen shows when it crashes, then starts again. */
export const coderScreens = (metal: Ramp) => {
  const [left, top, wide, high] = [5, 8, 14, 9];
  const screen = (colour: string) => new Grid(metal).rect(left, top, wide, high, colour);
  const blue = screen("#1b3cff").rect(8, 10, 2, 1, "#ffffff").rect(8, 13, 2, 1, "#ffffff");
  for (const [x, y] of [[14, 9], [13, 10], [12, 11], [12, 12], [13, 13], [14, 14]] as const) blue.dot(x, y, "#ffffff");
  const bar = Array.from({ length: 5 }, (_, i) => hidden(`bar${i}`, new Grid(metal).rect(7 + i * 2, 12, 2, 1, i % 2 ? PURPLE : LILAC).svg())).join("");
  return part("body", hidden("blue", blue.svg()) + hidden("boot", screen(INK).rect(6, 11, 12, 3, PLUM).rect(7, 12, 10, 1, INK).svg() + bar) + hidden("cursor", new Grid(metal).rect(7, 10, 2, 1, LILAC).svg()));
};
export const coderCrash: Scene = {
  // It was dancing so well. It freezes, loses its legs, then starts again from nothing.
  body: steps([4, 0, -1], [7, 0, 0], [10, 0, -1], [12, 1, -1], [13.5, -1, -1], [15, 1, 0], [16.5, 0, 0], [24, 0, 1], [26, 0, 3], [78, 0, 2], [80, 0, 1], [82, 0, 0], [87, 0, -2], [91, 0, 0]),
  left: steps([4, 0, -4], [7, 0, -2], [10, 0, -4], [24, 0, 1], [26, 0, 4], [80, 0, 2], [82, 0, 0], [87, 0, -4], [92, 0, 0]),
  right: steps([4, 0, -2], [7, 0, -4], [10, 0, -2], [24, 0, 1], [26, 0, 4], [80, 0, 2], [82, 0, 0], [87, 0, -4], [92, 0, 0]),
  leg0: steps([24, 0, -1], [26, 0, -2], [80, 0, -1], [82, 0, 0], [87, 0, -1], [91, 0, 0]),
  leg1: steps([24, 0, -1], [26, 0, -2], [80, 0, -1], [82, 0, 0], [87, 0, -1], [91, 0, 0]),
  blue: shown([13, 14], [15.5, 48]),
  boot: shown([48, 78]),
  cursor: shown([50, 52], [54, 56]),
  ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`bar${i}`, shown([[58, 60, 62, 70, 73][i]!, 78])])),
};
