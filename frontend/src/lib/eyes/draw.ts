/** What the skins of the eyes share. Each eye is drawn around 0, for a radius of 40 whatever its size. */
import { write, type EyeParts, type Look } from "@/lib/mascot";
import { INK } from "@choosy/shared/trophies/draw";

export const R = 40;
/** Radius of the pupil at rest. */
export const PUPIL = R * 0.33;
export const TURN = 2 * Math.PI;

export type Eye = 0 | 1;
/** The node of a drawing that has this `data-k`. */
export type Find = (key: string) => Element;
export type EyeSkin = {
  /** The drawing of one eye, as SVG. `id` is unique to it, for its gradients. */
  body: (id: string, eye: Eye) => string;
  /** What moves it, at the slowest pace that looks right. Whatever it has to remember stays inside. */
  animate: (find: Find, eye: Eye) => NonNullable<EyeParts["paint"]>;
  /** Its edge is not a circle, and its lids move by steps of this size. */
  grain?: number;
};

export const short = (value: number) => +value.toFixed(2);
export const times = <T>(count: number, make: (i: number) => T) => Array.from({ length: count }, (_, i) => make(i));
export const repeat = (count: number, make: (i: number) => string) => times(count, make).join("");
export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
/** From 0 to 1, slow at both ends. */
export const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

export function set(node: Element, attributes: Record<string, string | number>) {
  for (const [name, value] of Object.entries(attributes)) write(node, name, typeof value === "number" ? String(short(value)) : value);
}

/** Always the same numbers, from 0 to 1. */
export function dice(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

/** A slice of a disc, from one angle to another. */
export const sector = (from: number, to: number, r: number) =>
  `M0 0L${short(Math.cos(from) * r)} ${short(Math.sin(from) * r)}L${short(Math.cos(to) * r)} ${short(Math.sin(to) * r)}Z`;
export const dot = (x: number, y: number, r: number) =>
  `M${short(x - r)} ${short(y)}a${short(r)} ${short(r)} 0 1 0 ${short(2 * r)} 0a${short(r)} ${short(r)} 0 1 0 ${short(-2 * r)} 0`;
/** A star with four points. */
export const star = (r: number) => {
  const [far, near] = [short(r), short(r * 0.12)];
  return `M0 ${-far}Q${near} ${-near} ${far} 0Q${near} ${near} 0 ${far}Q${-near} ${near} ${-far} 0Q${-near} ${-near} 0 ${-far}Z`;
};

/** The pupil and its glints, over everything else. */
export const PUPIL_PARTS = `<circle data-k="pupil" fill="${INK}"/><circle data-k="glint" fill="#fff"/><circle data-k="spark" fill="#fff"/>`;
export function drawPupil(find: Find, { x, y, r, glint, seen }: Pick<Look, "x" | "y" | "r" | "glint" | "seen">) {
  set(find("pupil"), { cx: x, cy: y, r, opacity: seen });
  set(find("glint"), { cx: x - r * 0.38, cy: y - r * 0.4, r: r * 0.3 * glint, opacity: seen });
  set(find("spark"), { cx: x + r * 0.42, cy: y + r * 0.34, r: r * 0.126 * glint, opacity: seen * 0.75 });
}

/** What is painted around the pupil turns with the ball: narrower along the gaze as it nears the rim. */
export function turned(x: number, y: number) {
  const far = Math.hypot(x, y) / R;
  const angle = short((Math.atan2(y, x) * 180) / Math.PI);
  return `translate(${short(x)} ${short(y)}) rotate(${angle}) scale(${short(1 - 0.572 * far * far)} 1) rotate(${-angle})`;
}

/** Grooves around the pupil, for a ball that turns: `first` is the closest to the middle of the gaze, in radians, then every `step`. */
export function grooves(find: Find, count: number, first: number, step: number) {
  let drawn = "";
  return (x: number, y: number) => {
    const now = `${short(x)} ${short(y)}`;
    if (now === drawn) return;
    drawn = now;
    for (let i = 0; i < count; i++) set(find(`groove${i}`), { d: groove(first + i * step, x, y) });
  };
}

/** A circle drawn on the ball, `theta` away from the middle of the gaze: the ball turns, the circle goes round it and behind. */
function groove(theta: number, x: number, y: number) {
  const steps = 56;
  const sin = Math.min(0.95, Math.hypot(x, y) / R);
  const cos = Math.sqrt(1 - sin * sin);
  const angle = Math.atan2(y, x);
  const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
  const [high, wide] = [Math.cos(theta), Math.sin(theta)];
  let d = "";
  let isDrawing = false;
  for (let i = 0; i <= steps; i++) {
    const around = (TURN * i) / steps - angle;
    const side = wide * Math.sin(around);
    const along = wide * Math.cos(around);
    // Behind the ball.
    if (high * cos - along * sin < 0) {
      isDrawing = false;
      continue;
    }
    const out = high * sin + along * cos;
    d += `${isDrawing ? "L" : "M"}${short(R * (out * ux - side * uy))} ${short(R * (out * uy + side * ux))}`;
    isDrawing = true;
  }
  return d || "M0 0";
}
