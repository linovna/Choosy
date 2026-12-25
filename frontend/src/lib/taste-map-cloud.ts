import type { Ink } from "@/lib/taste-map-pictures";
import { GRID, type Terrain } from "@choosy/shared/taste-terrain";

/**
 * The crowd seen from far away, as two images: a cloud, deeper where people are many and duller where two regions mix, and a dust of the same
 * density on it. Both are cut along the edge of the crowd, where the drawing then puts a line that is always sharp.
 */

/** In pixels for a cell: a cloud has no detail to keep, its edge has some, a grain has the most. */
const [SOFT, EDGED, SHARP] = [3, 8, 12];
/** In the busiest cell. */
const GRAINS = 15;

type Colour = [number, number, number];

export function farView({ height }: Terrain, inks: Ink[], parts: Float32Array[], lines: Path2D[], plain: Canvas) {
  const [soft, brush] = square(SOFT * GRID);
  const [cloud, wide] = square(EDGED * GRID);
  const [dust, fine] = square(SHARP * GRID);
  if (!brush || !wide || !fine) return { cloud, dust };
  const { light, green, blue } = colours(inks.map(toLab), parts);
  // Always the same grains, for the map not to change at each visit.
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const picture = brush.createImageData(soft.width, soft.width);
  for (let i = 0; i < soft.width ** 2; i++) {
    const [x, y] = [((i % soft.width) + 0.5) / SOFT - 0.5, (Math.floor(i / soft.width) + 0.5) / SOFT - 0.5];
    const high = between(height, x, y);
    if (high < 0.01) continue;
    // A little noise hides the steps between the few dark shades that a screen has.
    const noise = random() - 0.5;
    const glow = 0.75 * ease(1.1 * high - 0.15);
    const colour = lit(between(light, x, y), between(green, x, y), between(blue, x, y), glow);
    for (let channel = 0; channel < 3; channel++) picture.data[4 * i + channel] = colour[channel]! + noise;
    picture.data[4 * i + 3] = 255 * (0.16 + 0.68 * high ** 0.9) + noise;
  }
  brush.putImageData(picture, 0, 0);
  wide.imageSmoothingQuality = "high";
  wide.drawImage(soft, 0, 0, cloud.width, cloud.height);

  height.forEach((high, cell) => {
    const grains = Math.floor(GRAINS * high ** 0.85 + random());
    if (grains === 0) return;
    fine.fillStyle = `rgb(${lit(light[cell]!, green[cell]!, blue[cell]!, 1 + 0.4 * high).join(" ")})`;
    for (let i = 0; i < grains; i++) {
      fine.globalAlpha = 0.1 + 0.5 * random();
      fine.fillRect(((cell % GRID) + random()) * SHARP, (Math.floor(cell / GRID) + random()) * SHARP, 2.2, 2.2);
    }
  });

  for (const [pen, cell] of [[wide, EDGED], [fine, SHARP]] as const) {
    pen.globalAlpha = 1;
    pen.setTransform(cell, 0, 0, cell, cell / 2, cell / 2);
    pen.globalCompositeOperation = "destination-in";
    pen.fill(lines[0]!, "evenodd");
  }
  // A small step inside each line, as on the relief.
  wide.globalCompositeOperation = "source-atop";
  wide.fillStyle = paintOf(plain, wide);
  wide.globalAlpha = 0.07;
  for (const line of lines.slice(1)) wide.fill(line, "evenodd");
  return { cloud, dust };
}

/** The colour of each cell in OKLab, where a lighter violet does not turn pink: how light, how green or red, how blue or yellow. */
function colours(inks: Colour[], parts: Float32Array[]) {
  const [light, green, blue] = [0, 1, 2].map(() => new Float32Array(GRID * GRID)) as [Float32Array, Float32Array, Float32Array];
  for (let cell = 0; cell < GRID * GRID; cell++) {
    const all = parts.reduce((sum, part) => sum + part[cell]!, 0);
    if (all === 0) continue;
    const isOneRegion = ease((Math.max(...parts.map((part) => part[cell]!)) / all - 0.45) / 0.5);
    inks.forEach((ink, i) => {
      const share = parts[i]![cell]! / all;
      light[cell]! += ink[0] * share;
      green[cell]! += ink[1] * share * (0.5 + 0.5 * isOneRegion);
      blue[cell]! += ink[2] * share * (0.5 + 0.5 * isOneRegion);
    });
  }
  return { light, green, blue };
}

/** The same hue, lighter and deeper. */
const lit = (light: number, green: number, blue: number, glow: number) => toRgb([light + 0.17 * glow, green * (1 + 0.2 * glow), blue * (1 + 0.2 * glow)]);

/** The value at a place that is not the middle of a cell. */
function between(values: Float32Array, x: number, y: number): number {
  const i = Math.min(GRID - 2, Math.max(0, Math.floor(x)));
  const j = Math.min(GRID - 2, Math.max(0, Math.floor(y)));
  const a = Math.min(1, Math.max(0, x - i));
  const b = Math.min(1, Math.max(0, y - j));
  const cell = j * GRID + i;
  return (values[cell]! * (1 - a) + values[cell + 1]! * a) * (1 - b) + (values[cell + GRID]! * (1 - a) + values[cell + GRID + 1]! * a) * b;
}

function ease(value: number): number {
  const way = Math.min(1, Math.max(0, value));
  return way * way * (3 - 2 * way);
}

/** https://bottosson.github.io/posts/oklab/ */
export function toLab(rgb: Colour): Colour {
  const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as Colour;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function toRgb([light, a, b]: Colour): Colour {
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

export type Canvas = HTMLCanvasElement | OffscreenCanvas;
type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Beside the page, there is no document to take one from. */
export function square(side: number): readonly [Canvas, Pen | null] {
  if (typeof document === "undefined") {
    const canvas = new OffscreenCanvas(side, side);
    return [canvas, canvas.getContext("2d")];
  }
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  return [canvas, canvas.getContext("2d")];
}

/** The colour of each cell, to fill shapes whose unit is a cell. */
export function paintOf(plain: CanvasImageSource, pen: Pen): CanvasPattern | string {
  const paint = pen.createPattern(plain, "repeat");
  paint?.setTransform(new DOMMatrix([1, 0, 0, 1, -0.5, -0.5]));
  return paint ?? "transparent";
}
