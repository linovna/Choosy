/**
 * What the parts of a trophy do while it moves, each on its own: a tail, a flame, snow. Written as CSS inside the drawing,
 * where an image plays it without the page taking part. Everything starts and ends at rest.
 */
export type Scene = Record<string, { frames: string; origin?: string }>;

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

export const sceneStyle = (scene: Scene, ms: number) =>
  `<style>${Object.entries(scene)
    .map(([part, { frames, origin }]) => `@keyframes ${part}{${frames}}.${part}{animation:${part} ${ms}ms ease-in-out both;${origin ? `transform-origin:${origin}` : ""}}`)
    .join("")}</style>`;
