import { around, coloursOf, LEVELS, lit, partsOf, type Ink } from "@choosy/shared/taste-colours";
import { GRID, outline, terrain, type Loop, type Terrain } from "@choosy/shared/taste-terrain";
import { AlphaType, ColorType, Skia, type SkImage, type SkPath } from "@shopify/react-native-skia";

/** The wheel that the regions take their colours from: `--color-region-*` on the site. */
const WHEEL: Ink[] = [[128, 72, 209], [175, 80, 164], [199, 67, 109], [201, 103, 54], [191, 143, 52], [89, 152, 83], [27, 168, 181], [65, 122, 204]];

/** What the map is drawn from, whatever the size of the screen: one point for each cell of the ground, which the graphics card spreads. */
export interface Ground {
  terrain: Terrain;
  /** The colour of each region. */
  inks: string[];
  /** How crowded each cell is. */
  height: SkImage;
  /** The colour of each cell, and the same when it is lit. */
  plain: SkImage;
  bright: SkImage;
  /** The lines of equal height, in cells, the edge of the crowd first. */
  lines: SkPath[];
}

const drawn = new WeakMap<number[], Ground>();

/** Done once for a map. */
export function groundOf(crowd: number[]): Ground {
  const known = drawn.get(crowd);
  if (known) return known;
  const land = terrain(crowd);
  const inks = around(WHEEL, land.colours.length);
  const { light, green, blue } = coloursOf(inks, partsOf(land));
  const lineOf = (level: number) => pathOf(outline(land.height, level));
  const ground: Ground = {
    terrain: land,
    inks: land.colours.map((c) => `rgb(${inks[c]!.join(", ")})`),
    height: picture((cell) => {
      const high = Math.round(255 * land.height[cell]!);
      return [high, high, high];
    }),
    plain: picture((cell) => lit(light[cell]!, green[cell]!, blue[cell]!, 0)),
    bright: picture((cell) => lit(light[cell]!, green[cell]!, blue[cell]!, 1)),
    lines: LEVELS.map(lineOf),
  };
  drawn.set(crowd, ground);
  return ground;
}

function picture(colourOf: (cell: number) => Ink): SkImage {
  const pixels = new Uint8Array(4 * GRID * GRID);
  for (let cell = 0; cell < GRID * GRID; cell++) {
    const [red, green, blue] = colourOf(cell);
    pixels[4 * cell] = red;
    pixels[4 * cell + 1] = green;
    pixels[4 * cell + 2] = blue;
    pixels[4 * cell + 3] = 255;
  }
  return Skia.Image.MakeImage({ width: GRID, height: GRID, alphaType: AlphaType.Opaque, colorType: ColorType.RGBA_8888 }, Skia.Data.fromBytes(pixels), 4 * GRID)!;
}

/** Through the middle of each side, bent at each corner: round at any zoom. */
function pathOf(loops: Loop[]): SkPath {
  const path = Skia.PathBuilder.Make();
  for (const loop of loops) {
    const middle = (i: number) => {
      const [a, b] = [loop[i % loop.length]!, loop[(i + 1) % loop.length]!];
      return [(a.x + b.x) / 2, (a.y + b.y) / 2] as const;
    };
    path.moveTo(...middle(0));
    for (let i = 1; i <= loop.length; i++) path.quadTo(loop[i % loop.length]!.x, loop[i % loop.length]!.y, ...middle(i));
    path.close();
  }
  return path.build();
}
