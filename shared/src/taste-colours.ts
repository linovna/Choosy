import { blur, GRID, type Terrain } from "./taste-terrain";

/** The colours of the map of tastes, on the site and in the app: how each region gets its own, and how they slide from one to the next. */

/** Where the lines of equal height are, 1 being the busiest place. */
export const LEVELS = [0.03, 0.1, 0.22, 0.38, 0.57, 0.78];

/** Red, green, blue. */
export type Ink = [number, number, number];

/** From here, neighbours on the wheel look alike: one in two is lighter, the other deeper. */
const MANY = 9;

/** That many colours at equal distances around a wheel, between its own ones when needed. */
export function around(wheel: Ink[], count: number): Ink[] {
  const stops = wheel.map(toLab);
  return Array.from({ length: count }, (_, i) => {
    const at = (i * stops.length) / count;
    const [from, to] = [stops[Math.floor(at)]!, stops[(Math.floor(at) + 1) % stops.length]!];
    const [light, green, blue] = from.map((value, k) => value + (to[k]! - value) * (at % 1)) as Ink;
    return toRgb([light + (count < MANY ? 0 : i % 2 ? 0.06 : -0.04), green, blue]);
  });
}

/** How much of each colour there is in each cell: they slide from a region to the next. */
export const partsOf = ({ height, region, colours }: Terrain) =>
  colours.map((_, ink) => blur(height.map((high, i) => (colours[region[i]!] === ink ? high + 0.02 : 0)), 5));

/** The colour of each cell in OKLab, where a lighter violet does not turn pink: how light, how green or red, how blue or yellow. Duller where two regions mix. */
export function coloursOf(inks: Ink[], parts: Float32Array[]) {
  const labs = inks.map(toLab);
  const [light, green, blue] = [0, 1, 2].map(() => new Float32Array(GRID * GRID)) as [Float32Array, Float32Array, Float32Array];
  for (let cell = 0; cell < GRID * GRID; cell++) {
    let [all, most] = [0, 0];
    for (const part of parts) {
      all += part[cell]!;
      most = Math.max(most, part[cell]!);
    }
    if (all === 0) continue;
    const isOneRegion = ease((most / all - 0.45) / 0.5);
    labs.forEach((ink, i) => {
      const share = parts[i]![cell]! / all;
      light[cell]! += ink[0] * share;
      green[cell]! += ink[1] * share * (0.5 + 0.5 * isOneRegion);
      blue[cell]! += ink[2] * share * (0.5 + 0.5 * isOneRegion);
    });
  }
  return { light, green, blue };
}

/** The same hue, lighter and deeper. */
export const lit = (light: number, green: number, blue: number, glow: number) => toRgb([light + 0.17 * glow, green * (1 + 0.2 * glow), blue * (1 + 0.2 * glow)]);

export function ease(value: number): number {
  const way = Math.min(1, Math.max(0, value));
  return way * way * (3 - 2 * way);
}

/** https://bottosson.github.io/posts/oklab/ */
export function toLab(rgb: Ink): Ink {
  const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as Ink;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function toRgb([light, a, b]: Ink): Ink {
  const l = (light + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (light - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (light - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    toByte(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    toByte(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    toByte(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

const toByte = (linear: number) => Math.round(255 * Math.min(1, Math.max(0, linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055)));
