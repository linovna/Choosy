/** How a trophy moves when someone comes near it. Each one starts and ends at rest, and is played whole. */

interface Motion {
  frames: Keyframe[];
  ms: number;
  easing?: string;
}

const REST: Keyframe = { rotate: "0deg", scale: "1 1", translate: "0 0" };
const tilt = (...degrees: number[]): Keyframe[] => [REST, ...degrees.map((d) => ({ ...REST, rotate: `${d}deg` })), REST];
const sizes = (...scales: string[]): Keyframe[] => [REST, ...scales.map((scale) => ({ ...REST, scale })), REST];

export const MOTIONS = {
  /** A record on its deck. */
  turn: { frames: [{ rotate: "0deg" }, { rotate: "360deg" }], ms: 1000, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
  /** A coin, or a card. */
  flip: { frames: [0, 360].map((d) => ({ transform: `perspective(300px) rotateY(${d}deg)` })), ms: 900, easing: "cubic-bezier(0.3, 0, 0.2, 1)" },
  flicker: { frames: [1, 0.2, 1, 0.5, 1, 1, 0.15, 1].map((opacity) => ({ opacity })), ms: 800, easing: "linear" },
  beat: { frames: sizes("1.25 1.25", "1 1", "1.2 1.2"), ms: 850 },
  /** In time with the music. */
  bop: { frames: sizes("1.1 0.88", "0.96 1.06", "1.1 0.88", "0.96 1.06", "1.1 0.88"), ms: 1100 },
  /** Each stroke of its bell sends it up, then it sinks slowly. */
  swim: { frames: [[0, 0, 0], [0.05, 0, 0], [0.2, -15, -4], [0.48, -7, -1], [0.64, -20, 4], [1, 0, 0]].map(([offset, y, d]) => ({ ...REST, offset, translate: `0 ${y}%`, rotate: `${d}deg` })), ms: 2800 },
  /** It wanders from side to side, makes itself small, then jumps out. */
  float: {
    frames: [
      [0, 0, 0, 0, 1, 1], [0.08, 0, 5, 0, 1.08, 0.9], [0.28, -15, -13, -9, 0.97, 1.04], [0.42, -3, -3, 0, 1.03, 0.97], [0.58, 15, -14, 9, 0.97, 1.04],
      [0.7, 3, 4, 0, 0.82, 0.78], [0.75, 0, -7, 0, 1.36, 1.36], [0.79, 0, -5, -3, 1.28, 1.28], [0.83, 0, -5, 3, 1.3, 1.3], [0.88, 0, -5, 0, 1.28, 1.28], [1, 0, 0, 0, 1, 1],
    ].map(([offset, x, y, d, wide, high]) => ({ offset, translate: `${x}% ${y}%`, rotate: `${d}deg`, scale: `${wide} ${high}` })),
    ms: 3200,
  },
  /** Its scene takes it away. */
  vanish: { frames: [REST, REST], ms: 4000 },
  fly: { frames: [REST, { ...REST, translate: "16% -22%", rotate: "10deg" }, { ...REST, translate: "-6% -28%", rotate: "-10deg" }, REST], ms: 1600 },
  hop: { frames: [REST, { ...REST, scale: "1.15 0.8", translate: "0 8%" }, { ...REST, scale: "0.92 1.1", translate: "0 -24%" }, { ...REST, scale: "1.12 0.86", translate: "0 6%" }, REST], ms: 750 },
  toss: { frames: [REST, { ...REST, translate: "0 -32%", rotate: "-16deg" }, { ...REST, translate: "0 -32%", rotate: "14deg" }, { ...REST, scale: "1.1 0.9" }, REST], ms: 850 },
  /** The head turns, then the feathers settle. */
  swivel: { frames: [[0, "1 1"], [0.7, "1 1"], [0.75, "1.07 0.93"], [0.81, "0.97 1.04"], [0.88, "1 1"], [1, "1 1"]].map(([offset, scale]) => ({ ...REST, offset: Number(offset), scale: String(scale) })), ms: 3000 },
  /** It fills its chest, and stays where it is. */
  spread: {
    frames: [[0, 1, 1], [0.08, 1.04, 0.95], [0.32, 0.98, 1.05], [0.5, 1.02, 0.98], [0.66, 0.99, 1.03], [0.9, 1.04, 0.95], [1, 1, 1]].map(([offset, x, y]) => ({
      ...REST,
      offset,
      scale: `${x} ${y}`,
      // The feet do not move. Another `transformOrigin` would also move the image, made larger for the wings.
      translate: `0 ${(1 - y!) * 42}%`,
    })),
    ms: 2200,
  },
  shake: { frames: tilt(-14, 11, -8, 5), ms: 700 },
  rock: { frames: tilt(-28, 20, -10), ms: 1300 },
  /** From the thread that holds it. */
  swing: { frames: tilt(18, -14, 9, -5).map((frame) => ({ ...frame, transformOrigin: "50% 0" })), ms: 1400 },
  shine: { frames: [1, 1.7, 1].map((light, i) => ({ filter: `brightness(${light})`, scale: i === 1 ? "1.15 1.15" : "1 1" })), ms: 800 },
  rainbow: { frames: tilt(-4, 4), ms: 2800 },
  /** The glass first, then the snow takes its time. */
  snowfall: { frames: [[0, 0], [0.05, -13], [0.12, 12], [0.19, -9], [0.26, 5], [0.33, 0], [1, 0]].map(([offset, d]) => ({ ...REST, offset, rotate: `${d}deg` })), ms: 2800 },
  /** Only the parts move, as their scene says. */
  play: { frames: [REST, REST], ms: 2600 },
  pass: { frames: [REST, REST], ms: 2800 },
  stare: { frames: [REST, REST], ms: 3000 },
  weave: { frames: [REST, REST], ms: 2200 },
  arrange: { frames: [REST, REST], ms: 2000 },
  blossom: { frames: [REST, REST], ms: 1800 },
  tear: { frames: [REST, REST], ms: 1700 },
  hide: { frames: [REST, REST], ms: 2300 },
  orbit: { frames: tilt(-8, 6), ms: 3000 },
  /** The card turns and shows another, then turns back. It is seen from the side at 4, 11, 86 and 93%: what it shows changes there. */
  reveal: {
    frames: ([[0, 0, "ease-in"], [0.04, 90, "linear"], [0.11, 270, "ease-out"], [0.16, 360], [0.81, 360, "ease-in"], [0.86, 450, "linear"], [0.93, 630, "ease-out"], [1, 720]] as [number, number, string?][])
      .map(([offset, d, easing = "linear"]) => ({ offset, easing, transform: `perspective(300px) rotateY(${d}deg)` })),
    ms: 4000,
  },
  listen: { frames: [REST, REST], ms: 3600 },
  compute: { frames: [REST, REST], ms: 2800 },
  follow: { frames: [REST, REST], ms: 2800 },
  /** Every program does, one day. */
  crash: { frames: [REST, REST], ms: 4600 },
  doze: { frames: [REST, REST], ms: 9000 },
  purr: { frames: [REST, REST], ms: 2200 },
  burn: { frames: [REST, REST], ms: 2600 },
  munch: { frames: [REST, REST], ms: 2000 },
  dangle: { frames: tilt(17, -15, 11, -7, 3).map((frame) => ({ ...frame, transformOrigin: "64% 12%" })), ms: 2200 },
  strum: { frames: [REST, REST], ms: 1400 },
  gleam: { frames: tilt(-5, 5), ms: 1600 },
} satisfies Record<string, Motion>;
export type MotionName = keyof typeof MOTIONS;

const running = (element: HTMLElement) => (element.getAnimations?.() ?? []).filter(({ id }) => id === "trophy");
/** It does not start again before its end. */
export const isMoving = (element: HTMLElement) => running(element).length > 0;
export const stop = (element: HTMLElement) => running(element).forEach((animation) => animation.cancel());

/** Once it has begun, it goes to its end: cut halfway, it would jump. Answers how long it lasts, if it starts. */
export function play(element: HTMLElement, name: MotionName, delay = 0) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || isMoving(element)) return undefined;
  const { frames, ms, easing = "ease-in-out" }: Motion = MOTIONS[name];
  // `easing` on each step: over the whole, the middle of a long motion would rush.
  const animation = element.animate?.(frames.map((frame) => ({ easing, ...frame })), { id: "trophy", duration: ms, delay });
  return animation && ms;
}
