export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Goes a little too far, then comes back. */
export const BACK_OUT = "cubic-bezier(0.34, 1.56, 0.64, 1)";

/** A number drawn at random. */
export const between = (min: number, max: number) => min + Math.random() * (max - min);
