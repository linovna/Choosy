/** How far apart two colours must look, in OKLab: less, and a small sign seems to have a single one. */
export const LEAST = 0.16;
/** Of one colour alone: a darker one next to it, each turned a little its own way, in OKLab and in degrees. */
const DARKER = 0.15;
const TURNED = 22;
/** What the lighter of the two must have, or the darker one would be black. */
const LIT = 0.46;
/** How bright a colour may be under a white sign, out of 255. */
const MOST = 135;

type Three = [number, number, number];

const partsOf = (colour: string) => (colour.startsWith("#") ? [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16)) : colour.match(/\d+/g)!.slice(0, 3).map(Number)) as Three;
export const brightnessOf = (colour: string) => {
  const [red, green, blue] = partsOf(colour);
  return 0.3 * red + 0.59 * green + 0.11 * blue;
};

/** The same colour, dark enough for a white sign to stand out from it. */
function under(colour: string): string {
  const kept = Math.min(1, MOST / Math.max(1, brightnessOf(colour)));
  return `rgb(${partsOf(colour).map((value) => Math.round(value * kept)).join(", ")})`; // not shown
}

/** Halfway from one to the other. */
export function between(one: string, other: string): string {
  const [a, b] = [partsOf(one), partsOf(other)];
  return `rgb(${a.map((value, i) => Math.round((value + b[i]!) / 2)).join(", ")})`; // not shown
}

/** In OKLab, where the same distance looks the same whatever the colours. */
function toLab(colour: string): Three {
  const [r, g, b] = partsOf(colour).map((value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4)) as Three;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

function fromLab([light, a, b]: Three): string {
  const l = (light + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (light - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (light - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const parts = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return `rgb(${parts.map((value) => Math.round(255 * Math.max(0, Math.min(1, value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055)))).join(", ")})`; // not shown
}

export const apart = (one: string, other: string) => {
  const [a, b] = [toLab(one), toLab(other)];
  return Math.hypot(...a.map((value, i) => value - b[i]!));
};

/** Lighter or darker, and with its hue turned by some degrees. */
function near(colour: string, light: number, degrees: number): string {
  const [, a, b] = toLab(colour);
  const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  return fromLab([light, a * cos - b * sin, a * sin + b * cos]);
}

/**
 * The colours that a white sign has behind it: the ground, then the lights on it. They are those of the people, unless there is one person
 * or they all look the same: then two that are close to theirs, far enough from each other to be seen.
 */
export function lightsOf(colours: string[]): string[] {
  const [ground, ...lights] = colours.map(under);
  if (!ground) return [];
  if (lights.some((light) => apart(ground, light) >= LEAST)) return [ground, ...lights];
  const light = Math.max(LIT, toLab(ground)[0]);
  return [near(ground, light - DARKER, TURNED), under(near(ground, light, -TURNED))];
}
