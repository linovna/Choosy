export { paintOf } from "@/lib/taste-map-cloud";
import { farView, paintOf, square, toLab, toRgb, type Canvas } from "@/lib/taste-map-cloud";
import { blur, GRID, outline, terrain, type Loop, type Terrain } from "@choosy/shared/taste-terrain";

/**
 * What the map is drawn from, whatever the size of the screen. It takes a second on a phone: `inBackground` does it beside the
 * page, so nothing here may need a document.
 */

/** Where the lines of equal height are, 1 being the busiest place. */
const LEVELS = [0.03, 0.1, 0.22, 0.38, 0.57, 0.78];

/** Red, green, blue. */
export type Ink = [number, number, number];

export interface Pictures {
  ground: Terrain;
  /** The colour of each region, as CSS writes it. */
  inks: string[];
  outlines: Loop[][];
  /** The colour of each cell, for `paintOf`. */
  plain: CanvasImageSource;
  steps: CanvasImageSource;
  cloud: CanvasImageSource;
  dust: CanvasImageSource;
}

/** `tokens`: the wheel that the regions take their colours from, as CSS writes them. */
export function paintAll(crowd: number[], tokens: string[]): Pictures {
  const ground = terrain(crowd);
  const { height, region, colours } = ground;
  const inks = around(tokens.map(inkOf), colours.length);
  /** How much of each colour there is in each cell: they slide from a region to the next. */
  const parts = inks.map((_, ink) => blur(height.map((high, i) => (colours[region[i]!] === ink ? high + 0.02 : 0)), 5));
  const { glow, plain } = tint(ground, inks, parts);
  const outlines = LEVELS.map((level) => outline(height, level));
  const lines = outlines.map(pathOf);
  const { cloud, dust } = farView(ground, inks, parts, lines, plain);
  return { ground, inks: colours.map((c) => `rgb(${inks[c]!.join(" ")})`), outlines, plain: picture(plain), steps: picture(terraces(glow, plain, lines)), cloud: picture(cloud), dust: picture(dust) };
}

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

/** Beside the page, a canvas stays where it is: only its picture can be sent. */
const picture = (canvas: Canvas) => ("transferToImageBitmap" in canvas ? canvas.transferToImageBitmap() : canvas);

function inkOf(token: string): Ink {
  const [, brush] = square(1);
  if (!brush) return [0, 0, 0];
  brush.fillStyle = token;
  brush.fillRect(0, 0, 1, 1);
  const [red, green, blue] = brush.getImageData(0, 0, 1, 1).data;
  return [red!, green!, blue!];
}

/** The colour of each place, sliding from a region to the next: as a faint light for the ground of the relief, and as a paint. */
function tint({ height }: Terrain, inks: Ink[], parts: Float32Array[]) {
  const [plain, brush] = square(GRID);
  const [glow, smooth] = square(4 * GRID);
  if (!brush || !smooth) return { glow, plain };
  const picture = brush.createImageData(GRID, GRID);
  const fill = (alpha: (high: number) => number) => {
    for (let i = 0; i < GRID * GRID; i++) {
      const all = parts.reduce((sum, part) => sum + part[i]!, 0);
      for (let channel = 0; channel < 3; channel++)
        picture.data[4 * i + channel] = all > 0 ? inks.reduce((sum, ink, c) => sum + ink[channel]! * parts[c]![i]!, 0) / all : inks[0]![channel]!;
      picture.data[4 * i + 3] = 255 * alpha(height[i]!);
    }
    brush.putImageData(picture, 0, 0);
  };
  fill((high) => 0.5 * high ** 0.75);
  smooth.imageSmoothingQuality = "high";
  smooth.drawImage(plain, 0, 0, glow.width, glow.height);
  fill(() => 1);
  return { glow, plain };
}

/**
 * The ground of the relief, one step higher inside each line. Filling such large shapes for every picture is what costs the most: they are
 * an image, whose edges are hidden by the lines, always sharp.
 */
function terraces(glow: Canvas, plain: Canvas, lines: Path2D[]): Canvas {
  const [steps, brush] = square(8 * GRID);
  if (!brush) return steps;
  brush.globalAlpha = 0.25;
  brush.drawImage(glow, 0, 0, steps.width, steps.height);
  brush.setTransform(8, 0, 0, 8, 4, 4);
  brush.globalAlpha = 0.085;
  brush.fillStyle = paintOf(plain, brush);
  for (const line of lines) brush.fill(line, "evenodd");
  return steps;
}

/** Through the middle of each side, bent at each corner: round at any zoom. */
export function pathOf(loops: Loop[]): Path2D {
  const path = new Path2D();
  for (const loop of loops) {
    const middle = (i: number) => {
      const [a, b] = [loop[i % loop.length]!, loop[(i + 1) % loop.length]!];
      return [(a.x + b.x) / 2, (a.y + b.y) / 2] as const;
    };
    path.moveTo(...middle(0));
    for (let i = 1; i <= loop.length; i++) path.quadraticCurveTo(loop[i % loop.length]!.x, loop[i % loop.length]!.y, ...middle(i));
    path.closePath();
  }
  return path;
}
