/** Eyes that live in a trophy: they look around, blink and hop as those of the mascot do, with the same springs. */
import { part, times, TURN } from "@/lib/trophies/draw";
import { follow, morph, springing, type Scene } from "@/lib/trophies/scene";

/** Where they are: the middle of each, their radius, and where a pupil rests from the middle. */
export interface Pair {
  left: number;
  right: number;
  y: number;
  r: number;
  pupil: readonly [number, number];
}
type Side = "left" | "right";

/** What the lids leave open, like an almond once they are half shut. Open, it goes around the eye; shut, they meet a little under the middle. */
const opening = (x: number, y: number, r: number, open: number) => {
  const wide = r + 1;
  const n = (value: number) => Math.round(value * 100) / 100;
  const seam = y + r * 0.12 * (1 - open);
  const [top, bottom] = [seam - wide * open * 1.36, seam + wide * open * 1.36];
  return `M${n(x - wide)} ${n(seam)}C${n(x - wide)} ${n(top)} ${n(x + wide)} ${n(top)} ${n(x + wide)} ${n(seam)}C${n(x + wide)} ${n(bottom)} ${n(x - wide)} ${n(bottom)} ${n(x - wide)} ${n(seam)}Z`;
};
/** To put in the `defs` of the drawing: what the lids leave open. */
export const lids = ({ left, right, y, r }: Pair) =>
  Object.entries({ left, right })
    .map(([side, x]) => `<clipPath id="${side}Open"><path id="${side}Lids" d="${opening(x, y, r, 1)}"/></clipPath>`)
    .join("");
export const living = (side: Side, ball: string, pupil: string) => part(side, `<g clip-path="url(#${side}Open)">${ball}${part(`${side}Pupil`, pupil)}</g>`);

type Targets = [at: number, target: number][];
type Place = readonly [number, number];
/** What an eye heads for, in ms. Gaze: where the pupil goes from the middle, 1 being the edge. Lids: from 0, open, to 1. */
interface Acts {
  gaze: [at: number, place: Place | "home"][];
  lids?: Targets;
  pupil?: Targets;
  hops?: number[];
}
export type Mood = Acts & { right?: Partial<Acts> };

export const [LEFT, RIGHT, UP, DOWN] = [[-0.5, -0.04], [0.5, -0.04], [0, -0.5], [0, 0.46]] as const;
export const blinks = (...at: number[]): Targets => at.flatMap((ms) => [[ms, 1], [ms + 80, 0]] as Targets);
/** All the way round, from the left, over the top. */
export const roll = (from: number, ms: number) => times(13, (i): [number, Place] => [from + (i / 12) * ms, [-0.5 * Math.cos((i / 12) * TURN), -0.5 * Math.sin((i / 12) * TURN)]]);

const FRAMES = 75;
const round = (value: number) => Math.round(value * 100) / 100;

/** The mood played in `ms`, at rest again at the end. Stiffness and damping: `SPRINGS` in `lib/mascot.ts`. */
export function mooded(pair: Pair, mood: Mood, ms: number): Scene {
  const scene: Scene = {};
  for (const side of ["left", "right"] as const) {
    const { gaze, lids: shutAt = [], pupil = [], hops = [] } = side === "right" ? { ...mood, ...mood.right } : mood;
    const [x, { y, r }] = [pair[side], pair];
    const way = (axis: 0 | 1) => springing(0, 430, 30, gaze.map(([at, place]) => [at, place === "home" ? 0 : place[axis] * r - pair.pupil[axis]]));
    const [gx, gy, size, shutting] = [way(0), way(1), springing(1, 240, 16, pupil), springing(0, 1100, 52, shutAt)];
    const up = springing(0, 420, 24, hops.flatMap((at) => [[at, -0.7], [at + 130, 0]] as Targets));
    const tall = springing(0, 380, 24, hops.flatMap((at) => [[at - 110, -0.14], [at, 0.08], [at + 230, -0.1], [at + 310, 0]] as Targets));
    const open = (t: number) => Math.max(0.05, Math.min(1, 1 - shutting(t * ms)));
    scene[`${side}Pupil`] = follow(FRAMES, (t) => `translate(${round(gx(t * ms))}px,${round(gy(t * ms))}px) scale(${round(size(t * ms))})`, `${x + pair.pupil[0]}px ${y + pair.pupil[1]}px`);
    scene[side] = follow(FRAMES, (t) => `translateY(${round(up(t * ms) * r)}px) scale(${round(1 - tall(t * ms) * 0.6)},${round(1 + tall(t * ms))})`, `${x}px ${y + r}px`);
    scene[`${side}Lids`] = morph(FRAMES, (t) => opening(x, y, r, open(t)));
  }
  return scene;
}

/** A wink drawn as a curve at rest: it gives way to an open eye (`opened`), and comes back at `at`. */
export const unwinks = (at: number, ms: number, until = 150): Scene => {
  const [from, to] = [(until / ms) * 100, ((at + 110) / ms) * 100].map(round) as [number, number];
  const seen = (before: number, during: number) => ({ frames: `0%,${from}%{opacity:${before}}${from + 0.1}%,${to}%{opacity:${during}}${to + 0.1}%,100%{opacity:${before}}` });
  return { shut: seen(1, 0), opened: seen(0, 1) };
};
