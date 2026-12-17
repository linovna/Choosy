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
  /** It pushes the water, and glides. */
  swim: { frames: [REST, { ...REST, scale: "1.14 0.84", translate: "0 5%" }, { ...REST, scale: "0.86 1.14", translate: "0 -16%" }, { ...REST, scale: "1.08 0.92", translate: "0 -10%" }, { ...REST, scale: "0.94 1.06", translate: "0 -14%" }, REST], ms: 2000 },
  float: { frames: [REST, ...["10% -14%", "-8% -20%", "6% -10%"].map((translate, i) => ({ ...REST, translate, rotate: `${[6, -6, 3][i]}deg` })), REST], ms: 2200 },
  fly: { frames: [REST, { ...REST, translate: "16% -22%", rotate: "10deg" }, { ...REST, translate: "-6% -28%", rotate: "-10deg" }, REST], ms: 1600 },
  hop: { frames: [REST, { ...REST, scale: "1.15 0.8", translate: "0 8%" }, { ...REST, scale: "0.92 1.1", translate: "0 -24%" }, { ...REST, scale: "1.12 0.86", translate: "0 6%" }, REST], ms: 750 },
  toss: { frames: [REST, { ...REST, translate: "0 -32%", rotate: "-16deg" }, { ...REST, translate: "0 -32%", rotate: "14deg" }, { ...REST, scale: "1.1 0.9" }, REST], ms: 850 },
  /** The head on one side, then on the other. */
  wonder: { frames: tilt(-16, -16, 14, 14), ms: 1800 },
  shake: { frames: tilt(-14, 11, -8, 5), ms: 700 },
  rock: { frames: tilt(-28, 20, -10), ms: 1300 },
  /** From the thread that holds it. */
  swing: { frames: tilt(18, -14, 9, -5).map((frame) => ({ ...frame, transformOrigin: "50% 0" })), ms: 1400 },
  shine: { frames: [1, 1.7, 1].map((light, i) => ({ filter: `brightness(${light})`, scale: i === 1 ? "1.15 1.15" : "1 1" })), ms: 800 },
  rainbow: { frames: [0, 360].map((d) => ({ filter: `hue-rotate(${d}deg)` })), ms: 1400, easing: "linear" },
  /** The glass first, then the snow takes its time. */
  snowfall: { frames: [[0, 0], [0.05, -13], [0.12, 12], [0.19, -9], [0.26, 5], [0.33, 0], [1, 0]].map(([offset, d]) => ({ ...REST, offset, rotate: `${d}deg` })), ms: 2800 },
  /** Only the parts move, as their scene says. */
  play: { frames: [REST, REST], ms: 2600 },
  pass: { frames: [REST, REST], ms: 2800 },
  stare: { frames: [REST, REST], ms: 2600 },
  weave: { frames: [REST, REST], ms: 2200 },
  arrange: { frames: [REST, REST], ms: 2000 },
  blossom: { frames: [REST, REST], ms: 1800 },
  tear: { frames: [REST, REST], ms: 1700 },
  hide: { frames: [REST, REST], ms: 2300 },
  orbit: { frames: tilt(-8, 6), ms: 2400 },
  /** The card first, then what it shows. */
  reveal: { frames: [[0, 0], [0.4, 360], [1, 360]].map(([offset, d]) => ({ offset, transform: `perspective(300px) rotateY(${d}deg)` })), ms: 2000 },
  purr: { frames: [REST, REST], ms: 2200 },
  burn: { frames: [REST, REST], ms: 1900 },
  munch: { frames: [REST, REST], ms: 2000 },
  clack: { frames: [REST, REST], ms: 1700 },
  strum: { frames: [REST, REST], ms: 1400 },
  gleam: { frames: tilt(-5, 5), ms: 1600 },
  groove: { frames: sizes("1.05 0.94", "0.98 1.03", "1.05 0.94", "0.98 1.03", "1.05 0.94", "0.98 1.03"), ms: 1700 },
} satisfies Record<string, Motion>;
export type MotionName = keyof typeof MOTIONS;

/** Once it has begun, it goes to its end: cut halfway, it would jump. Answers how long it lasts, if it starts. */
export function play(element: HTMLElement, name: MotionName, delay = 0) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || element.getAnimations?.().some(({ id }) => id === "trophy")) return undefined;
  const { frames, ms, easing = "ease-in-out" }: Motion = MOTIONS[name];
  // `easing` on each step: over the whole, the middle of a long motion would rush.
  const animation = element.animate?.(frames.map((frame) => ({ easing, ...frame })), { id: "trophy", duration: ms, delay });
  return animation && ms;
}
