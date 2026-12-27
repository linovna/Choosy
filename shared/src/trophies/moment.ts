import type { Frame, Motion } from "./motions";
import type { Scene } from "./scene";

/**
 * A scene at a given moment, written in the drawing itself, for what draws SVG without playing the style sheet that `played`
 * writes for a browser: a phone. The same frames, read by hand.
 */

type Matrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number];
type Step = { name: string; values: number[] };
interface Stop {
  at: number;
  ease: (t: number) => number;
  transform?: Step[];
  /** The others are plain numbers: `opacity`, `stroke-dashoffset`. */
  numbers: Record<string, number>;
}

const SAME: Matrix = [1, 0, 0, 1, 0, 0];
const times = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const RADIAN = Math.PI / 180;

function matrixOf(steps: Step[]): Matrix {
  return steps.reduce((sum, { name, values: [x = 0, y = 0] }) => {
    if (name === "translate") return times(sum, [1, 0, 0, 1, x, y]);
    if (name === "scale") return times(sum, [x, 0, 0, y, 0, 0]);
    if (name === "skewX") return times(sum, [1, 0, Math.tan(x * RADIAN), 1, 0, 0]);
    const [cos, sin] = [Math.cos(x * RADIAN), Math.sin(x * RADIAN)];
    return times(sum, [cos, sin, -sin, cos, 0, 0]);
  }, SAME);
}

/** The same place, reached by a list that is always the same: to go from one to another that is written otherwise. */
function plain([a, b, c, d, e, f]: Matrix): Step[] {
  const wide = Math.hypot(a, b);
  const angle = wide === 0 ? 0 : Math.atan2(b, a);
  const lean = wide === 0 ? 0 : (a * c + b * d) / wide;
  const high = wide === 0 ? Math.hypot(c, d) : (a * d - b * c) / wide;
  return [
    { name: "translate", values: [e, f] },
    { name: "rotate", values: [angle / RADIAN] },
    { name: "skewX", values: [high === 0 ? 0 : Math.atan(lean / high) / RADIAN] },
    { name: "scale", values: [wide, high] },
  ];
}

/** `translateX` and `translate` go from one to the other, as in a browser. */
function readTransform(text: string): Step[] {
  return [...text.matchAll(/(\w+)\(([^)]*)\)/g)].map(([, name = "", inside = ""]) => {
    const [x = 0, y] = inside.split(",").map(parseFloat);
    if (name === "translateX") return { name: "translate", values: [x, 0] };
    if (name === "translateY") return { name: "translate", values: [0, x] };
    if (name === "scaleX") return { name: "scale", values: [x, 1] };
    if (name === "scaleY") return { name: "scale", values: [1, x] };
    if (name === "scale") return { name, values: [x, y ?? x] };
    if (name === "translate") return { name, values: [x, y ?? 0] };
    return { name, values: [x] };
  });
}

const still = ({ name, values }: Step): Step => ({ name, values: values.map(() => (name === "scale" ? 1 : 0)) });

function betweenTransforms(from: Step[], to: Step[], t: number): Matrix {
  const [few, many] = from.length < to.length ? [from, to] : [to, from];
  // One may say less than the other, which goes on: what it leaves out is at rest.
  const isAlike = few.every(({ name }, i) => name === many[i]!.name);
  const whole = (steps: Step[]) => (isAlike ? many.map((step, i) => steps[i] ?? still(step)) : plain(matrixOf(steps)));
  const [a, b] = [whole(from), whole(to)];
  return matrixOf(a.map(({ name, values }, i) => ({ name, values: values.map((value, k) => value + (b[i]!.values[k]! - value) * t) })));
}

/** A curve of a style sheet: `x` is the time. */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const on = (p: number, q: number, s: number) => 3 * p * s * (1 - s) ** 2 + 3 * q * s ** 2 * (1 - s) + s ** 3;
  return (t: number) => {
    if (t <= 0 || t >= 1) return t <= 0 ? 0 : 1;
    let [low, high] = [0, 1];
    for (let i = 0; i < 24; i++) {
      const middle = (low + high) / 2;
      if (on(x1, x2, middle) < t) low = middle;
      else high = middle;
    }
    return on(y1, y2, (low + high) / 2);
  };
}

const EASES: Record<string, (t: number) => number> = {
  linear: (t) => t,
  ease: bezier(0.25, 0.1, 0.25, 1),
  "ease-in": bezier(0.42, 0, 1, 1),
  "ease-out": bezier(0, 0, 0.58, 1),
  "ease-in-out": bezier(0.42, 0, 0.58, 1),
  "step-end": () => 0,
};

function easeOf(text: string): (t: number) => number {
  const inside = /^cubic-bezier\((.*)\)$/.exec(text)?.[1];
  const [x1 = 0, y1 = 0, x2 = 1, y2 = 1] = inside?.split(",").map(Number) ?? [];
  return inside ? bezier(x1, y1, x2, y2) : (EASES[text] ?? EASES["ease-in-out"]!);
}

function readFrames(frames: string): Stop[] {
  const stops = new Map<number, Stop>();
  for (const [, places = "", body = ""] of frames.matchAll(/([\d.%,\s]+)\{([^}]*)\}/g))
    for (const place of places.split(",")) {
      const at = parseFloat(place) / 100;
      // Written twice, a moment has all that is said of it.
      const stop: Stop = stops.get(at) ?? { at, ease: EASES["ease-in-out"]!, numbers: {} };
      stops.set(at, stop);
      for (const line of body.split(";")) {
        const [property = "", value = ""] = line.split(/:(.*)/).map((part) => part.trim());
        if (property === "transform") stop.transform = readTransform(value);
        else if (property === "animation-timing-function") stop.ease = easeOf(value);
        else if (property) stop.numbers[property] = parseFloat(value);
      }
    }
  return [...stops.values()].sort((a, b) => a.at - b.at);
}

/** The two moments that say something of a property around `at`, and how far it is between them. */
function around(stops: Stop[], at: number): [Stop, Stop, number] {
  const next = stops.findIndex((stop) => stop.at > at);
  if (next === 0) return [stops[0]!, stops[0]!, 0];
  if (next < 0) return [stops.at(-1)!, stops.at(-1)!, 0];
  const [from, to] = [stops[next - 1]!, stops[next]!];
  return [from, to, from.ease((at - from.at) / (to.at - from.at))];
}

const short = (n: number) => +n.toFixed(4);
const matrix = (values: Matrix) => `matrix(${values.map(short).join(" ")})`;
const pointOf = (origin: string | undefined): [number, number] => {
  const [x = 0, y = 0] = origin?.split(" ").map(parseFloat) ?? [];
  return [x, y];
};
/** Turned around a point, which stays where it is. */
const from = ([x, y]: [number, number], m: Matrix) => times(times([1, 0, 0, 1, x, y], m), [1, 0, 0, 1, -x, -y]);

/** What an element has at each moment, as attributes. */
function acting({ frames, origin }: { frames: string; origin?: string }): (at: number) => Record<string, string> {
  const stops = readFrames(frames);
  const moved = stops.filter(({ transform }) => transform);
  const names = [...new Set(stops.flatMap(({ numbers }) => Object.keys(numbers)))];
  const saying = names.map((name) => [name, stops.filter(({ numbers }) => name in numbers)] as const);
  const point = pointOf(origin);
  return (at) => {
    const attributes: Record<string, string> = {};
    if (moved.length > 0) {
      const [a, b, t] = around(moved, at);
      attributes.transform = matrix(from(point, betweenTransforms(a.transform!, b.transform!, t)));
    }
    for (const [name, list] of saying) {
      const [a, b, t] = around(list, at);
      attributes[name] = String(short(a.numbers[name]! + (b.numbers[name]! - a.numbers[name]!) * t));
    }
    return attributes;
  };
}

const NUMBER = /-?\d*\.?\d+(?:e-?\d+)?/g;
/** An outline, or a list of lengths, that goes from one to the next: the same words, with other numbers. */
function changing(values: string[]): (at: number) => string {
  const read = values.map((value) => (value.match(NUMBER) ?? []).map(Number));
  const words = values[0]!.split(NUMBER);
  return (at) => {
    const place = at * (values.length - 1);
    const [before, after] = [Math.floor(place), Math.min(values.length - 1, Math.ceil(place))];
    const [a, b] = [read[before]!, read[after]!];
    // Not the same shape: nothing between the two.
    if (a.length !== b.length || a.length !== words.length - 1) return values[Math.round(place)]!;
    // Two numbers may touch, as in "4-3": the second would lose its sign.
    return words.map((word, i) => (i < a.length ? `${word || (i > 0 ? " " : "")}${short(a[i]! + (b[i]! - a[i]!) * (place - before))}` : word)).join("");
  };
}

const write = (tag: string, attributes: Record<string, string>, end: string) =>
  `<${tag} ${Object.entries(attributes).map(([name, value]) => `${name}="${value}"`).join(" ")}${end}`;

/** Where a style puts an element at rest: an attribute says the same everywhere. */
function plainStyle({ style, ...attributes }: Record<string, string>): Record<string, string> {
  if (style === undefined) return attributes;
  const said = Object.fromEntries(style.split(";").filter(Boolean).map((line) => line.split(/:(.*)/).slice(0, 2).map((part) => part.trim()))) as Record<string, string>;
  const { transform, "transform-origin": origin, ...rest } = said;
  return { ...attributes, ...rest, ...(transform ? { transform: matrix(from(pointOf(origin), matrixOf(readTransform(transform)))) } : {}) };
}

/** Pixels side by side. Phones soften every edge, `crispEdges` or not, and the ground would show between two of them: each goes a little over the next. */
const joined = (drawing: string) => drawing.replace(/<path fill="(#\w+)" d="(?=M-?\d+ -?\d+h\d+v1h)/g, '<path fill="$1" stroke="$1" stroke-width=".12" d="');

/** The drawing at any moment of its scene, from 0 to 1. Without a scene, at rest. */
export function staged(original: string, scene: Scene = {}): (at: number) => string {
  const drawing = joined(original);
  const pieces: (string | ((at: number) => string))[] = [];
  let read = 0;
  // Only the elements that a scene names, or that a style moves.
  for (const found of drawing.matchAll(/<(\w+)((?:\s+[\w:-]+="[^"]*")+)\s*(\/?>)/g)) {
    const [whole, tag = "", inside = "", end = ""] = found;
    const attributes = Object.fromEntries([...inside.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, name = "", value = ""]) => [name, value]));
    const named = attributes.class !== undefined ? scene[attributes.class] : undefined;
    const shaped = attributes.id !== undefined ? scene[attributes.id] : undefined;
    const isLink = tag === "use" && "href" in attributes;
    if (!(named && "frames" in named) && !(shaped && "values" in shaped) && !attributes.style && !isLink) continue;
    pieces.push(drawing.slice(read, found.index));
    read = found.index + whole.length;
    const rest = plainStyle(attributes);
    // The older way to write it, which phones know.
    if (isLink) [rest["xlink:href"], rest["xmlns:xlink"]] = [attributes.href!, "http://www.w3.org/1999/xlink"];
    const act = named && "frames" in named ? acting(named) : undefined;
    const change = shaped && "values" in shaped ? changing(shaped.values) : undefined;
    if (!act && !change) pieces.push(write(tag, rest, end));
    else pieces.push((at) => write(tag, { ...rest, ...act?.(at), ...(change && shaped && "values" in shaped ? { [shaped.attribute]: change(at) } : {}) }, end));
  }
  pieces.push(drawing.slice(read));
  return (at) => pieces.map((piece) => (typeof piece === "string" ? piece : piece(at))).join("");
}

/** How a whole trophy is held at a moment of its motion. */
export interface Pose {
  /** How far from its place, as a part of its size. */
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  /** In degrees; `flip` turns it as a card. */
  rotate: number;
  flip: number;
  opacity: number;
  /** 1 as it is, more for more light. */
  light: number;
}
export const AT_REST: Pose = { x: 0, y: 0, scaleX: 1, scaleY: 1, rotate: 0, flip: 0, opacity: 1, light: 1 };

function poseOf({ translate = "", scale = "", rotate = "", transform = "", filter = "", opacity = 1 }: Frame): Pose {
  const [x = 0, y = 0] = translate.split(" ").map((part) => (parseFloat(part) || 0) / 100);
  const [scaleX, scaleY] = scale ? scale.split(" ").map(Number) : [];
  const inside = (text: string, name: string, none: number) => Number(new RegExp(`${name}\\((-?[\\d.]+)`).exec(text)?.[1] ?? none);
  return { x, y, scaleX: scaleX ?? 1, scaleY: scaleY ?? scaleX ?? 1, rotate: parseFloat(rotate) || 0, flip: inside(transform, "rotateY", 0), opacity, light: inside(filter, "brightness", 1) };
}

/** The motion of a whole trophy at any moment, from 0 to 1, for what cannot play it as a browser does. Nothing when only its scene moves. */
export function posed({ frames, easing = "ease-in-out" }: Motion): { at: (part: number) => Pose; origin: [number, number] } | undefined {
  const steps = frames.map((frame, i) => ({ at: frame.offset ?? i / (frames.length - 1), ease: easeOf(frame.easing ?? easing), pose: poseOf(frame) }));
  const names = Object.keys(AT_REST) as (keyof Pose)[];
  if (steps.every(({ pose }) => names.every((name) => pose[name] === AT_REST[name]))) return undefined;
  const [left = "50%", top = "50%"] = frames[0]!.transformOrigin?.split(" ") ?? [];
  return {
    origin: [parseFloat(left) / 100, parseFloat(top) / 100],
    at: (part) => {
      const next = steps.findIndex(({ at }) => at > part);
      if (next <= 0) return AT_REST;
      const [from, to] = [steps[next - 1]!, steps[next]!];
      const t = from.ease((part - from.at) / (to.at - from.at));
      return Object.fromEntries(names.map((name) => [name, from.pose[name] + (to.pose[name] - from.pose[name]) * t])) as unknown as Pose;
    },
  };
}
