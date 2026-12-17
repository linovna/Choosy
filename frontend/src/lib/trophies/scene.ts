import { stepSpring, type Spring } from "@/lib/mascot";

/**
 * What the parts of a trophy do while it moves, each on its own: a tail, a flame, snow. Written inside the drawing,
 * where an image plays it without the page taking part. Everything starts and ends at rest.
 */
export type Scene = Record<string, { frames: string; origin?: string } | { attribute: string; values: string[] }>;
/** The scene of a trophy, the same for the three records or not. */
export type Scenes = Scene | ((tier: 0 | 1 | 2) => Scene);

const percent = (part: number) => `${Math.round(part * 1000) / 10}%`;

/** From rest, through each of these at an even pace, and back. `origin`: the point that stays, in the drawing. */
export const move = (origin: string, ...transforms: string[]) => ({
  origin,
  frames: `0%,100%{transform:none}${transforms.map((transform, i) => `${percent((i + 1) / (transforms.length + 1))}{transform:${transform}}`).join("")}`,
});

/** Eyes whose middle is at this height: twice, the second time quickly after the first. */
export const blink = (y: number) => ({ origin: `48px ${y}px`, frames: "0%,38%,46%,52%,60%,100%{transform:none}42%,56%{transform:scaleY(.08)}" });

/** Pupils that look on one side, then on the other, by this much. */
export const glance = (far: number) => ({
  frames: `0%,10%,84%,100%{transform:none}16%,34%{transform:translate(${-1.6 * far}px,0)}62%,78%{transform:translate(${0.4 * far}px,${0.5 * far}px)}`,
});

/** Whole turns around a point. Two layers that turn opposite ways weave into each other. */
export const turns = (origin: string, n: number, from = 0) => ({ origin, frames: `0%,${percent(from)}{transform:none}100%{transform:rotate(${n * 360}deg)}` });

/** Something that leaves, and fades on its way: `from` and `to` are parts of the scene. */
export const rise = (x: string, y: string, from: number, to: number) => ({
  frames: `0%,${percent(from)}{opacity:0;transform:none}${percent(from + (to - from) * 0.25)}{opacity:1}${percent(to)},100%{opacity:0;transform:translate(${x},${y})}`,
});

/** From 0 to 1 at an even pace. */
const pace = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);

/** A shape that changes: the piece with this `id` takes each of these outlines, or another attribute, at an even pace. */
export const morph = (steps: number, at: (t: number) => string, attribute = "d") => ({ attribute, values: pace(steps).map(at) });

/** A transform written for each moment, from 0 to 1. */
export const follow = (steps: number, at: (t: number) => string, origin?: string) => ({
  origin,
  frames: pace(steps).map((t) => `${percent(t)}{transform:${at(t)};animation-timing-function:linear}`).join(""),
});

/** The way of a damped spring, as those of the mascot: it starts from `rest`, then heads for each target from its time on, in ms. */
export function springing(rest: number, stiffness: number, damping: number, targets: [at: number, target: number][]): (ms: number) => number {
  const step = 4;
  const spring: Spring = { value: rest, target: rest, speed: 0 };
  const way = [rest];
  return (ms) => {
    for (let now = way.length * step; now <= ms + step; now += step) {
      spring.target = targets.findLast(([at]) => at <= now)?.[1] ?? rest;
      stepSpring(spring, stiffness, damping, step / 1000);
      way.push(spring.value);
    }
    return way[Math.round(ms / step)]!;
  };
}

/** What plays a scene once, to put before the drawing: CSS for the parts that move, SMIL for what CSS cannot change everywhere. */
export const played = (scene: Scene, ms: number) => {
  const [styles, changes] = [[] as string[], [] as string[]];
  for (const [part, act] of Object.entries(scene)) {
    if ("values" in act) changes.push(`<animate href="#${part}" attributeName="${act.attribute}" values="${act.values.join(";")}" dur="${ms}ms" fill="freeze"/>`);
    else styles.push(`@keyframes ${part}{${act.frames}}.${part}{animation:${part} ${ms}ms ease-in-out both;${act.origin ? `transform-origin:${act.origin}` : ""}}`);
  }
  return `<style>${styles.join("")}</style>${changes.join("")}`;
};
