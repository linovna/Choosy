import type { Frame } from "@choosy/shared/taste-map";
import type { Camera } from "@choosy/shared/taste-map-camera";
import { square, type Canvas } from "@/lib/taste-map-cloud";
import { paintOf, pathOf, type Pictures } from "@/lib/taste-map-pictures";
import { dotsShown, type Square } from "@choosy/shared/taste-squares";
import { cellOf, EDGE, GRID, toCell } from "@choosy/shared/taste-terrain";

/** Draws the part of the map that a camera sees. Everything slow is done once, in `taste-map-pictures`, so that each picture only copies images and follows ready lines. */
export type Draw = (camera: Camera, squares: Square[]) => void;

/** The cloud gives way to the relief between these two zooms. */
const [FAR, NEAR] = [1.15, 2.6];
const SHADES = 5;

/** Those who look the same, at x, y, x, y… in pixels of the whole map. */
interface Dots {
  picture: Canvas;
  at: Float32Array;
}

/** As many as `--color-region-…` in index.css. */
const WHEEL = 8;

/** The wheel that the regions take their colours from, as CSS writes them. */
export function wheelOf(element: Element): string[] {
  const tokens = getComputedStyle(element);
  return Array.from({ length: WHEEL }, (_, i) => tokens.getPropertyValue(`--color-region-${i + 1}`));
}

export function prepare(canvas: HTMLCanvasElement, pictures: Pictures, { place, scale }: Frame, width: number, height: number): Draw | null {
  const pen = canvas.getContext("2d");
  if (!pen) return null;
  // Beyond 2, nobody sees the difference, and there are twice as many pixels to fill.
  const sharpness = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * sharpness);
  canvas.height = Math.round(height * sharpness);
  const light = getComputedStyle(canvas).getPropertyValue("--color-foreground");

  const { ground, inks, outlines, plain, steps, cloud, dust } = pictures;
  const lines = outlines.map(pathOf);
  const paint = paintOf(plain, pen);
  // From the cells of the ground to the pixels of the whole map.
  const cell = (scale * 2 * EDGE) / GRID;
  const corner = { left: place({ x: 0, y: 0 }).left * width - toCell(0) * cell, top: place({ x: 0, y: 0 }).top * height + toCell(0) * cell };

  const pearls = new Map<string, Canvas>();
  const groupsOf = ({ people }: Square): Dots[] => {
    const groups = new Map<string, { picture: Canvas; at: number[]; high: number }>();
    for (const spot of people) {
      const [region, high] = [ground.region[cellOf(spot)]!, ground.height[cellOf(spot)]!];
      const shade = Math.min(SHADES - 1, Math.floor(Math.sqrt(high) * SHADES));
      const key = `${region} ${shade}`;
      const picture = pearls.get(key) ?? pearl(inks[region] ?? inks[0]!, light, shade / (SHADES - 1));
      pearls.set(key, picture);
      const group = groups.get(key) ?? { picture, at: [], high };
      groups.set(key, group);
      const { left, top } = place(spot);
      group.at.push(left * width, top * height);
    }
    // The brightest on top.
    return [...groups.values()].sort((a, b) => a.high - b.high).map(({ picture, at }) => ({ picture, at: Float32Array.from(at) }));
  };
  const sorted = new WeakMap<Square, Dots[]>();
  const dotsOf = (square: Square) => {
    const dots = sorted.get(square) ?? groupsOf(square);
    sorted.set(square, dots);
    return dots;
  };

  return ({ zoom, x, y }, squares) => {
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    const way = Math.min(1, Math.max(0, (zoom - FAR) / (NEAR - FAR)));
    const relief = way * way * (3 - 2 * way);

    // The ground has its first line at the top, the map its highest y: one of them is turned over.
    const size = cell * zoom * sharpness;
    pen.setTransform(size, 0, 0, -size, (corner.left * zoom + x) * sharpness, (corner.top * zoom + y) * sharpness);
    if (relief < 1) {
      pen.globalAlpha = 1 - relief;
      pen.drawImage(cloud, -0.5, -0.5, GRID, GRID);
    }
    if (relief > 0) {
      pen.globalAlpha = relief;
      pen.drawImage(steps, -0.5, -0.5, GRID, GRID);
    }
    // Grains that stand for nobody give way to the dots, which are people.
    const dotted = dotsShown(zoom);
    if (dotted < 1) {
      pen.globalAlpha = 1 - dotted;
      pen.drawImage(dust, -0.5, -0.5, GRID, GRID);
    }
    pen.strokeStyle = paint;
    pen.lineWidth = 1.25 / (cell * zoom);
    lines.forEach((line, i) => {
      // From far away, the edge of the crowd is what counts.
      const fromFar = i === 0 ? 0.9 : 0.4;
      pen.globalAlpha = fromFar + (0.3 + 0.1 * i - fromFar) * relief;
      pen.stroke(line);
    });

    pen.setTransform(sharpness, 0, 0, sharpness, 0, 0);
    const side = (dotRadius(scale, zoom) * PEARL) / PEARL_RADIUS;
    for (const square of squares) {
      pen.globalAlpha = dotsShown(zoom, square.level);
      if (pen.globalAlpha === 0) continue;
      for (const { picture, at } of dotsOf(square))
        for (let i = 0; i < at.length; i += 2) {
          const left = at[i]! * zoom + x - side / 2;
          const top = at[i + 1]! * zoom + y - side / 2;
          if (left > -side && top > -side && left < width && top < height) pen.drawImage(picture, left, top, side, side);
        }
    }
  };
}

/** How large a dot is on the screen, for what is drawn around it. */
export const dotRadius = (scale: number, zoom: number) => Math.min(2.2, Math.max(1.3, scale / 210)) * zoom ** 0.5;

const PEARL = 64;
const PEARL_RADIUS = 15;

/** Someone: a bead lit from above, in a faint light of its colour. Drawn once, then copied. */
function pearl(colour: string, light: string, brightness: number): Canvas {
  const [picture, brush] = square(PEARL);
  if (!brush) return picture;
  const middle = PEARL / 2;
  const mix = (part: number) => `color-mix(in oklab, ${light} ${Math.round(part)}%, ${colour})`;
  const halo = brush.createRadialGradient(middle, middle, PEARL_RADIUS * 0.8, middle, middle, middle);
  halo.addColorStop(0, `color-mix(in oklab, ${mix(20)} ${Math.round(28 + 22 * brightness)}%, transparent)`);
  halo.addColorStop(1, "transparent");
  brush.fillStyle = halo;
  brush.fillRect(0, 0, PEARL, PEARL);
  const body = brush.createRadialGradient(middle - 4, middle - 5, 1, middle, middle, PEARL_RADIUS);
  body.addColorStop(0, mix(82 + 16 * brightness));
  body.addColorStop(0.55, mix(38 + 26 * brightness));
  body.addColorStop(1, mix(12 + 20 * brightness));
  brush.fillStyle = body;
  brush.beginPath();
  brush.arc(middle, middle, PEARL_RADIUS, 0, 2 * Math.PI);
  brush.fill();
  return picture;
}
