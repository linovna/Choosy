import { CELLS, crowding } from "@/lib/taste-map";
import type { Camera } from "@/lib/taste-map-camera";

const SHADES = 12;

/** Draws the part of the map that a camera sees. Everything slow is done once, so that each picture only copies images. */
export type Draw = (camera: Camera) => void;

export function prepare(canvas: HTMLCanvasElement, points: { left: number; top: number }[], width: number, height: number): Draw | null {
  const pen = canvas.getContext("2d");
  if (!pen) return null;
  // Beyond 2, nobody sees the difference, and there are twice as many pixels to fill.
  const sharpness = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * sharpness);
  canvas.height = Math.round(height * sharpness);
  const tokens = getComputedStyle(canvas);
  const [purple, light] = [tokens.getPropertyValue("--color-primary"), tokens.getPropertyValue("--color-foreground")];
  const crowd = crowding(points);
  const glow = glowOf(crowd.grid, purple);
  const dots = Array.from({ length: SHADES }, (_, shade) => {
    const part = shade / (SHADES - 1);
    const there = points.filter((point) => Math.round(crowd.at(point) * (SHADES - 1)) === shade);
    return {
      picture: dotOf(`color-mix(in oklab, ${light} ${Math.round(10 + 85 * part)}%, ${purple})`, 0.6 + 0.4 * part),
      at: Float32Array.from(there.flatMap(({ left, top }) => [left * width, top * height])),
    };
  });
  const base = width < 640 ? 1.1 : 1.5;

  return ({ zoom, x, y }) => {
    pen.setTransform(sharpness, 0, 0, sharpness, 0, 0);
    pen.clearRect(0, 0, width, height);
    // Closer, the dots say it themselves.
    pen.globalAlpha = 1 / zoom ** 0.4;
    pen.drawImage(glow, x, y, width * zoom, height * zoom);
    pen.globalAlpha = 1;
    const radius = base * zoom ** 0.45;
    const side = (radius * DOT) / DOT_RADIUS;
    for (const { picture, at } of dots)
      for (let i = 0; i < at.length; i += 2) {
        const left = at[i]! * zoom + x - side / 2;
        const top = at[i + 1]! * zoom + y - side / 2;
        if (left > -side && top > -side && left < width && top < height) pen.drawImage(picture, left, top, side, side);
      }
  };
}

/** Where people gather, a light: a small picture of the crowd, as purple as it is dense, enlarged until it is smooth. */
function glowOf(grid: Float32Array, purple: string): HTMLCanvasElement {
  const small = document.createElement("canvas");
  small.width = small.height = CELLS;
  const large = document.createElement("canvas");
  large.width = large.height = 4 * CELLS;
  const [brush, smooth] = [small.getContext("2d"), large.getContext("2d")];
  if (!brush || !smooth) return large;
  brush.fillStyle = purple;
  brush.fillRect(0, 0, CELLS, CELLS);
  const picture = brush.getImageData(0, 0, CELLS, CELLS);
  grid.forEach((n, i) => (picture.data[4 * i + 3] = 150 * n ** 1.2));
  brush.putImageData(picture, 0, 0);
  smooth.imageSmoothingQuality = "high";
  smooth.drawImage(small, 0, 0, large.width, large.height);
  return large;
}

const DOT = 32;
const DOT_RADIUS = 14;

function dotOf(colour: string, alpha: number): HTMLCanvasElement {
  const picture = document.createElement("canvas");
  picture.width = picture.height = DOT;
  const brush = picture.getContext("2d");
  if (!brush) return picture;
  brush.globalAlpha = alpha;
  brush.fillStyle = colour;
  brush.arc(DOT / 2, DOT / 2, DOT_RADIUS, 0, 2 * Math.PI);
  brush.fill();
  return picture;
}
