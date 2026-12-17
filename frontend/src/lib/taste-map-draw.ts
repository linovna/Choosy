import type { Frame } from "@/lib/taste-map";
import type { Camera } from "@/lib/taste-map-camera";
import { farView, square } from "@/lib/taste-map-cloud";
import { dotsShown, type Square } from "@/lib/taste-squares";
import { blur, cellOf, COLOURS, EDGE, GRID, outline, terrain, toCell, type Loop } from "@/lib/taste-terrain";

/** Draws the part of the map that a camera sees. Everything slow is done once, so that each picture only copies images and follows ready lines. */
export type Draw = (camera: Camera, squares: Square[]) => void;

/** Where the lines of equal height are, 1 being the busiest place. */
const LEVELS = [0.03, 0.1, 0.22, 0.38, 0.57, 0.78];
/** The cloud gives way to the relief between these two zooms. */
const [FAR, NEAR] = [1.15, 2.6];
const SHADES = 5;

/** Those who look the same, at x, y, x, y… in pixels of the whole map. */
interface Dots {
  picture: HTMLCanvasElement;
  at: Float32Array;
}

export function prepare(canvas: HTMLCanvasElement, crowd: number[], { place, scale }: Frame, width: number, height: number): Draw | null {
  const pen = canvas.getContext("2d");
  if (!pen || crowd.length === 0) return null;
  // Beyond 2, nobody sees the difference, and there are twice as many pixels to fill.
  const sharpness = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * sharpness);
  canvas.height = Math.round(height * sharpness);
  const tokens = getComputedStyle(canvas);
  const colours = Array.from({ length: COLOURS }, (_, i) => tokens.getPropertyValue(`--color-region-${i + 1}`));
  const light = tokens.getPropertyValue("--color-foreground");

  const { ground, lines, paint, steps, cloud, dust } = pictures(crowd, colours, pen);
  // From the cells of the ground to the pixels of the whole map.
  const cell = (scale * 2 * EDGE) / GRID;
  const corner = { left: place({ x: 0, y: 0 }).left * width - toCell(0) * cell, top: place({ x: 0, y: 0 }).top * height + toCell(0) * cell };

  const pearls = new Map<string, HTMLCanvasElement>();
  const groupsOf = ({ people }: Square): Dots[] => {
    const groups = new Map<string, { picture: HTMLCanvasElement; at: number[]; high: number }>();
    for (const spot of people) {
      const [region, high] = [ground.region[cellOf(spot)]!, ground.height[cellOf(spot)]!];
      const shade = Math.min(SHADES - 1, Math.floor(Math.sqrt(high) * SHADES));
      const colour = ground.colours[region] ?? 0;
      const key = `${colour} ${shade}`;
      const picture = pearls.get(key) ?? pearl(colours[colour]!, light, shade / (SHADES - 1));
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

/** What does not depend on the size of the screen: it serves again in full screen, and when the window changes. */
const ready = new WeakMap<number[], ReturnType<typeof paintAll>>();
function pictures(crowd: number[], colours: string[], pen: CanvasRenderingContext2D) {
  const all = ready.get(crowd) ?? paintAll(crowd, colours, pen);
  ready.set(crowd, all);
  return all;
}

function paintAll(crowd: number[], colours: string[], pen: CanvasRenderingContext2D) {
  const ground = terrain(crowd);
  const { glow, paint } = tint(ground, colours, pen);
  const lines = LEVELS.map((level) => soft(outline(ground.height, level)));
  return { ground, lines, paint, steps: terraces(glow, paint, lines), ...farView(ground, colours, lines, paint) };
}

/** How large a dot is on the screen, for what is drawn around it. */
export const dotRadius = (scale: number, zoom: number) => Math.min(2.2, Math.max(1.3, scale / 210)) * zoom ** 0.5;

/** The colour of each place, sliding from a region to the next: as a faint light for the ground of the relief, and as a paint. */
function tint({ height, region, colours }: ReturnType<typeof terrain>, tokens: string[], pen: CanvasRenderingContext2D) {
  const [plain, brush] = square(GRID);
  const [glow, smooth] = square(4 * GRID);
  if (!brush || !smooth) return { glow, paint: "transparent" };
  const inks = tokens.map((token) => {
    brush.fillStyle = token;
    brush.fillRect(0, 0, 1, 1);
    return brush.getImageData(0, 0, 1, 1).data;
  });
  const parts = inks.map((_, c) => blur(height.map((high, i) => (colours[region[i]!] === c ? high + 0.02 : 0)), 5));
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
  const paint = pen.createPattern(plain, "repeat");
  paint?.setTransform(new DOMMatrix([1, 0, 0, 1, -0.5, -0.5]));
  return { glow, paint: paint ?? "transparent" };
}

/**
 * The ground of the relief, one step higher inside each line. Filling such large shapes for every picture is what costs the most: they are
 * an image, whose edges are hidden by the lines, always sharp.
 */
function terraces(glow: HTMLCanvasElement, paint: CanvasPattern | string, lines: Path2D[]): HTMLCanvasElement {
  const [steps, brush] = square(8 * GRID);
  if (!brush) return steps;
  brush.globalAlpha = 0.25;
  brush.drawImage(glow, 0, 0, steps.width, steps.height);
  brush.setTransform(8, 0, 0, 8, 4, 4);
  brush.globalAlpha = 0.085;
  brush.fillStyle = paint;
  for (const line of lines) brush.fill(line, "evenodd");
  return steps;
}

/** Through the middle of each side, bent at each corner: round at any zoom. */
function soft(loops: Loop[]): Path2D {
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

const PEARL = 64;
const PEARL_RADIUS = 15;

/** Someone: a bead lit from above, in a faint light of its colour. Drawn once, then copied. */
function pearl(colour: string, light: string, brightness: number): HTMLCanvasElement {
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
