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
  /** A quarter, a rest, and again. */
  quarters: { frames: [0, 90, 90, 180, 180, 270, 270, 360].map((d) => ({ rotate: `${d}deg` })), ms: 1300 },
  /** A coin, or a card. */
  flip: { frames: [0, 360].map((d) => ({ transform: `perspective(300px) rotateY(${d}deg)` })), ms: 900, easing: "cubic-bezier(0.3, 0, 0.2, 1)" },
  flicker: { frames: [1, 0.2, 1, 0.5, 1, 1, 0.15, 1].map((opacity) => ({ opacity })), ms: 800, easing: "linear" },
  beat: { frames: sizes("1.25 1.25", "1 1", "1.2 1.2"), ms: 850 },
  /** In time with the music. */
  bop: { frames: sizes("1.1 0.88", "0.96 1.06", "1.1 0.88", "0.96 1.06", "1.1 0.88"), ms: 1100 },
  flutter: { frames: sizes("0.3 1", "1 1", "0.3 1", "1 1", "0.3 1").map((frame, i) => ({ ...frame, translate: `0 ${[0, -8, -14, -14, -10, -4, 0][i]}%` })), ms: 900 },
  bloom: { frames: [REST, { rotate: "-60deg", scale: "0.6 0.6", translate: "0 0" }, { rotate: "8deg", scale: "1.15 1.15", translate: "0 0" }, REST], ms: 1000 },
  float: { frames: [REST, ...["10% -14%", "-8% -20%", "6% -10%"].map((translate, i) => ({ ...REST, translate, rotate: `${[6, -6, 3][i]}deg` })), REST], ms: 1500 },
  fly: { frames: [REST, { ...REST, translate: "16% -22%", rotate: "10deg" }, { ...REST, translate: "-6% -28%", rotate: "-10deg" }, REST], ms: 1200 },
  hop: { frames: [REST, { ...REST, scale: "1.15 0.8", translate: "0 8%" }, { ...REST, scale: "0.92 1.1", translate: "0 -24%" }, { ...REST, scale: "1.12 0.86", translate: "0 6%" }, REST], ms: 750 },
  toss: { frames: [REST, { ...REST, translate: "0 -32%", rotate: "-16deg" }, { ...REST, translate: "0 -32%", rotate: "14deg" }, { ...REST, scale: "1.1 0.9" }, REST], ms: 850 },
  /** The head on one side, then on the other. */
  wonder: { frames: tilt(-16, -16, 14, 14), ms: 1200 },
  shake: { frames: tilt(-14, 11, -8, 5), ms: 700 },
  rock: { frames: tilt(-28, 20, -10), ms: 1300 },
  /** From the thread that holds it. */
  swing: { frames: tilt(18, -14, 9, -5).map((frame) => ({ ...frame, transformOrigin: "50% 0" })), ms: 1400 },
  stamp: { frames: sizes("1.35 1.35", "0.86 0.86", "1.04 1.04"), ms: 650 },
  shine: { frames: [1, 1.7, 1].map((light, i) => ({ filter: `brightness(${light})`, scale: i === 1 ? "1.15 1.15" : "1 1" })), ms: 800 },
  rainbow: { frames: [0, 360].map((d) => ({ filter: `hue-rotate(${d}deg)` })), ms: 1400, easing: "linear" },
  /** Both eyes, twice. */
  blink: { frames: sizes("1.04 0.08", "1 1", "1 1", "1.04 0.08"), ms: 900 },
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
