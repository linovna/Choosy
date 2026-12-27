import { MOTIONS, type Motion, type MotionName } from "@choosy/shared/trophies/motions";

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
