/** What the drawings of the trophies share: their colours, and a few shapes. They are written as SVG, 96 units wide. */
import type { RecordName } from "../api";

/** Of each metal, from the darkest to the brightest. */
export const RAMPS: Record<RecordName, Ramp> = {
  gold: ["#6b3600", "#b96a08", "#f2b93b", "#ffe07a", "#fffbe0"],
  platinum: ["#343c4d", "#6f7b90", "#a7b4c4", "#dde5ee", "#ffffff"],
  diamond: ["#113f86", "#2488dc", "#4fc9f5", "#b4f0ff", "#ffffff"],
};
export type Ramp = readonly [string, string, string, string, string];

/** Those of the app: its page, its purple and the shades around it. */
export const INK = "#0f0d13";
export const NIGHT = "#24113f";
export const PLUM = "#5a1aa6";
export const PURPLE = "#a238ff";
export const LILAC = "#c78bff";

/** `seed`: the ranking, for a skin that gives each its own. `tint`: the hue of the cover, in degrees, for one that takes it. */
export type Draw = (metal: Ramp, tier: 0 | 1 | 2, seed: number, tint?: number) => string;
type Point = readonly [number, number];

export const TURN = 2 * Math.PI;
export const CENTRE = 48;
const round = (n: number) => Math.round(n * 10) / 10;

export const polar = (radius: number, angle: number, cx = CENTRE, cy = CENTRE): Point => [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
export const times = <T>(n: number, make: (i: number) => T) => Array.from({ length: n }, (_, i) => make(i));
export const repeat = (n: number, make: (i: number) => string) => times(n, make).join("");
export const line = (points: readonly Point[]) => `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join("L")}`;
export const polygon = (points: readonly Point[], fill: string, more = "") => `<path d="${line(points)}Z" fill="${fill}" ${more}/>`;
export const circle = (cx: number, cy: number, r: number, fill: string, more = "") =>
  `<circle cx="${round(cx)}" cy="${round(cy)}" r="${round(r)}" fill="${fill}" ${more}/>`;
export const ring = (r: number, stroke: string, width: number, more = "") =>
  `<circle cx="48" cy="48" r="${round(r)}" fill="none" stroke="${stroke}" stroke-width="${width}" ${more}/>`;

export const outlineOf = (rx: number, ry = rx) => Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
/** Dashes given as if the outline of an oval were `whole` long: phones do not read `pathLength`. */
export const dashes = (parts: string, whole: number, rx: number, ry = rx) =>
  `stroke-dasharray="${parts.split(" ").map((part) => +((Number(part) * outlineOf(rx, ry)) / whole).toFixed(3)).join(" ")}"`;

/** A closed curve through a radius given for each angle. */
export const blob = (radius: (angle: number) => number, steps = 90, cx = CENTRE, cy = CENTRE) =>
  `${line(times(steps, (i) => polar(radius((i / steps) * TURN), (i / steps) * TURN, cx, cy)))}Z`;

/** A colour by its hue in degrees, its saturation and its lightness in percent: phones do not read `hsl()` in a drawing. */
export function hsl(hue: number, saturation: number, lightness: number) {
  const light = lightness / 100;
  const reach = (saturation / 100) * Math.min(light, 1 - light);
  const channel = (n: number) => {
    const k = (n + (((hue % 360) + 360) % 360) / 30) % 12;
    return Math.round(255 * (light - reach * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

const stops = (colours: readonly (string | readonly [string, number])[]) =>
  colours.map((c, i) => (typeof c === "string" ? [c, i / (colours.length - 1)] as const : c)).map(([c, at]) => {
    // Phones do not read the opacity inside a colour: `#rrggbbaa` is written apart.
    const seen = c.length === 9 ? ` stop-opacity="${round(parseInt(c.slice(7), 16) / 255)}"` : "";
    return `<stop offset="${round(at * 100)}%" stop-color="${c.slice(0, 7)}"${seen}/>`;
  }).join("");
/** From the top left to the bottom right, where the light of every trophy goes. */
export const linear = (id: string, colours: Parameters<typeof stops>[0], [x, y]: Point = [1, 1]) =>
  `<linearGradient id="${id}" x2="${x}" y2="${y}">${stops(colours)}</linearGradient>`;
export const radial = (id: string, colours: Parameters<typeof stops>[0], [x, y]: Point = [0.35, 0.3], r = 0.75) =>
  `<radialGradient id="${id}" cx="${x}" cy="${y}" r="${r}">${stops(colours)}</radialGradient>`;

export const star = (cx: number, cy: number, r: number, fill: string, points = 5, inner = 0.45) =>
  polygon(times(points * 2, (i) => polar(i % 2 ? r * inner : r, (i / points) * Math.PI - Math.PI / 2, cx, cy)), fill);
/** A glint, with four thin points. */
export const sparkle = (cx: number, cy: number, r: number, fill = "#fff") =>
  `<path d="M${cx} ${cy - r}Q${cx} ${cy} ${cx + r} ${cy}Q${cx} ${cy} ${cx} ${cy + r}Q${cx} ${cy} ${cx - r} ${cy}Q${cx} ${cy} ${cx} ${cy - r}Z" fill="${fill}"/>`;
/** The same for the same point: a texture that does not change. */
export const grain = (a: number, b = 0) => Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1;

/** An eye of the mascot, or one in metal: docs/brand/mascot.md. */
export function eye(cx: number, cy: number, r: number, { fill = PURPLE, gaze = [0.36, -0.12] as Point, wink = false } = {}) {
  if (wink) return `<path d="M${cx - r * 0.8} ${cy + r * 0.2}Q${cx} ${cy - r * 0.75} ${cx + r * 0.8} ${cy + r * 0.2}" fill="none" stroke="${fill}" stroke-width="${round(r * 0.36)}" stroke-linecap="round"/>`;
  const [x, y] = [cx + gaze[0] * r, cy + gaze[1] * r];
  return circle(cx, cy, r, fill) + part("pupil", circle(x, y, r * 0.4, INK) + circle(x - r * 0.12, y - r * 0.13, r * 0.14, "#fff"));
}
export const note = (fill: string, more = "") =>
  `<g fill="${fill}" ${more}><path d="M39 31L65 25V60H59.5V37L44.5 40.5V65H39Z"/><ellipse cx="37" cy="65" rx="8" ry="6" transform="rotate(-18 37 65)"/><ellipse cx="57.5" cy="60" rx="8" ry="6" transform="rotate(-18 57.5 60)"/></g>`;

export const defs = (...content: string[]) => `<defs>${content.join("")}</defs>`;
export const path = (d: string, fill: string, more = "") => `<path d="${d}" fill="${fill}" ${more}/>`;
export const stroke = (d: string, colour: string, width: number, more = "") => path(d, "none", `stroke="${colour}" stroke-width="${width}" ${more}`);
export const group = (more: string, content: string) => `<g ${more}>${content}</g>`;
/** A piece of a drawing that its scene moves, by this name. */
export const part = (name: string, content: string) => group(`class="${name}"`, content);
/** Only seen while the scene plays. */
export const hidden = (name: string, content: string) => group(`class="${name}" opacity="0"`, content);
/** The same path, each point moved. Only for absolute coordinates, in M, L, C, S and Z. */
export const bent = (d: string, move: (x: number, y: number) => Point) =>
  d.replace(/(-?[\d.]+)[ ,](-?[\d.]+)/g, (_, x: string, y: string) => move(+x, +y).map(round).join(" "));
/** Without `feDropShadow`, which phones do not draw. */
export const shadow = (id: string, dy = 2, blur = 2, opacity = 0.45) =>
  `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur in="SourceAlpha" stdDeviation="${blur}"/><feOffset dy="${dy}"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${opacity} 0" result="s"/><feMerge><feMergeNode in="s"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
