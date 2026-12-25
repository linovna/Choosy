import { coloursOf, ease, lit, type Ink } from "@choosy/shared/taste-colours";
import { GRID, type Terrain } from "@choosy/shared/taste-terrain";

/**
 * The crowd seen from far away, as two images: a cloud, deeper where people are many and duller where two regions mix, and a dust of the same
 * density on it. Both are cut along the edge of the crowd, where the drawing then puts a line that is always sharp.
 */

/** In pixels for a cell: a cloud has no detail to keep, its edge has some, a grain has the most. */
const [SOFT, EDGED, SHARP] = [3, 8, 12];
/** In the busiest cell. */
const GRAINS = 15;

export function farView({ height }: Terrain, inks: Ink[], parts: Float32Array[], lines: Path2D[], plain: Canvas) {
  const [soft, brush] = square(SOFT * GRID);
  const [cloud, wide] = square(EDGED * GRID);
  const [dust, fine] = square(SHARP * GRID);
  if (!brush || !wide || !fine) return { cloud, dust };
  const { light, green, blue } = coloursOf(inks, parts);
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

/** The value at a place that is not the middle of a cell. */
function between(values: Float32Array, x: number, y: number): number {
  const i = Math.min(GRID - 2, Math.max(0, Math.floor(x)));
  const j = Math.min(GRID - 2, Math.max(0, Math.floor(y)));
  const a = Math.min(1, Math.max(0, x - i));
  const b = Math.min(1, Math.max(0, y - j));
  const cell = j * GRID + i;
  return (values[cell]! * (1 - a) + values[cell + 1]! * a) * (1 - b) + (values[cell + GRID]! * (1 - a) + values[cell + GRID + 1]! * a) * b;
}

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
