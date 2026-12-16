/**
 * The geometry and the movement of the landing page's duel. Everything follows one number, the seam: where the two covers
 * meet, from 0 (the right one fills the space) to 1 (the left one does). 0.5 is the middle.
 */

export interface Framing {
  /** Which part of the picture stays in view when it is cropped, from 0 (left, top) to 1 (right, bottom). */
  x?: number;
  y?: number;
  zoom?: number;
  /** Never cropped: for covers made of words, on a plain background. */
  whole?: boolean;
}

const mix = (from: number, to: number, share: number) => from + (to - from) * share;
export const clamp = (value: number) => Math.min(1, Math.max(0, value));
/** Most of the effect comes at once: a small lean is already felt. */
const soon = (share: number, speed: number) => 1 - Math.exp(-speed * share);

/** How much a cover may grow: what the hover gives, never more. A square stretched over the two columns looks blown up. */
const GROWTH = 0.07;

/** The square picture inside its part of the space. Centred on that part, it moves half as fast as the edges. */
export function placePicture({ x = 0.5, y = 0.5, zoom = 1, whole = false }: Framing, part: number, width: number, height: number) {
  const fit = (w: number) => (whole ? Math.min(w, height) : Math.max(w, height));
  const growth = Math.min(GROWTH, Math.max(0, 2 * part - 1));
  const normal = zoom * mix(fit(width / 2), fit(width), growth) * (1 + 0.03 * soon(growth, 25));
  const size = whole ? normal : Math.max(normal, part * width);
  return { size, left: (clamp(part) * width - size) * x, top: (height - size) * y };
}

/** The darkness over a cover that is losing, and what is left of its words: none when they have no room. */
export function fade(share: number, part: number) {
  const loss = soon(clamp(1 - 2 * share), 12);
  return { shade: 0.5 * loss, words: (1 - 0.5 * loss) * clamp((part - 0.4) / 0.06) };
}

export interface Spring {
  /** Speed, in radians per second. */
  speed: number;
  /** 1 stops dead on the target, less goes slightly past it. */
  damping: number;
}

/** One step of a spring. It starts from the current speed: a movement can be changed at any moment without a jolt. */
export function step(at: { x: number; v: number }, target: number, { speed, damping }: Spring, seconds: number) {
  let { x, v } = at;
  const steps = Math.max(1, Math.ceil(seconds / 0.004));
  const dt = seconds / steps;
  for (let i = 0; i < steps; i++) {
    v += (speed * speed * (target - x) - 2 * damping * speed * v) * dt;
    x += v * dt;
  }
  return { x, v };
}
