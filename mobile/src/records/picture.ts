import type { RecordName } from "@choosy/shared/api";
import { staged } from "@choosy/shared/trophies/moment";
import { skinNamed, svgOf, trophyDrawing, type SkinName } from "@choosy/shared/trophies/skins";
import { Skia, TileMode, vec, type SkCanvas, type SkImage } from "@shopify/react-native-skia";
import { PixelRatio } from "react-native";
import { colors } from "@/design/theme";

/** The light that turns with the record of the first skin: colours, and where they are around it, from 0 to 1. As `record-*` on the site. */
const around = (metal: string, light: string): [string, number][] => [[metal, 0], [light, 0.12], [metal, 0.25], [metal, 0.5], [light, 0.62], [metal, 0.75], [metal, 1]];
const [ICE, SHADE, FROST] = ["#8fd3f2", "#79c5ea", "#f4fcff"];
const LIGHTS: Record<RecordName, { label: string; sweep: [string, number][] }> = {
  gold: { label: "#ffecc9", sweep: around("#f2b93b", "#ffecc9") },
  platinum: { label: "#e4e8ed", sweep: around("#a7b1bf", "#e4e8ed") },
  diamond: {
    label: FROST,
    sweep: [
      [ICE, 0], ["#d3deff", 0.07], ["#ffffff", 0.115], ["#ffffff", 0.125], ["#d6f6ee", 0.17], [ICE, 0.24], [SHADE, 0.3], [ICE, 0.36], [FROST, 0.4], [ICE, 0.44], [ICE, 0.5],
      ["#e0d8ff", 0.57], ["#ffffff", 0.615], ["#ffffff", 0.625], ["#cdf3f5", 0.67], [ICE, 0.74], [SHADE, 0.8], [ICE, 0.86], [FROST, 0.9], [ICE, 0.94], [ICE, 1],
    ],
  },
};

function paintRecord(canvas: SkCanvas, record: RecordName, size: number) {
  const middle = size / 2;
  const { label, sweep } = LIGHTS[record];
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  // From 20 degrees after the top, as on the site; Skia counts from the right.
  const turn = Skia.Matrix().translate(middle, middle).rotate((-70 * Math.PI) / 180).translate(-middle, -middle);
  paint.setShader(Skia.Shader.MakeSweepGradient(middle, middle, sweep.map(([colour]) => Skia.Color(colour)), sweep.map(([, at]) => at), TileMode.Clamp, turn));
  canvas.drawCircle(middle, middle, middle, paint);
  // Its grooves, as many whatever its size.
  const step = middle / 22;
  const dark = "rgba(0, 0, 0, 0.16)";
  paint.setShader(Skia.Shader.MakeRadialGradient(vec(middle, middle), step, ["transparent", "transparent", dark, dark].map((colour) => Skia.Color(colour)), [0, 0.6, 0.8, 1], TileMode.Repeat));
  canvas.drawCircle(middle, middle, middle, paint);
  paint.setShader(null);
  paint.setColor(Skia.Color(label));
  canvas.drawCircle(middle, middle, middle * 0.36, paint);
  paint.setColor(Skia.Color(colors.page));
  canvas.drawCircle(middle, middle, middle * 0.135, paint);
}

/** Puts a whole picture in SVG on a canvas. */
export function paintSvg(canvas: SkCanvas, svg: string, size: number) {
  const drawing = Skia.SVG.MakeFromString(svg);
  if (drawing) canvas.drawSvg(drawing, size, size);
}

/** A skin that each ranking draws its own way would otherwise keep as many pictures as there are rankings. */
const MOST = 200;
const kept = new Map<string, SkImage>();

export interface RecordOf {
  record: RecordName;
  skin: SkinName;
  /** Which ranking earned it: some skins draw each one differently. */
  ranking?: number;
  /** The hue of its cover, for a skin that takes it. */
  tint?: number;
}

/** A record as an image, drawn once for each size, whatever the number of places that show it. `size`: in points. */
export function recordImage(of: RecordOf, size: number): SkImage | null {
  const { record, skin } = of;
  // Most skins are the same for every ranking: three pictures then do for a whole list.
  const { unique, tinted } = skinNamed(skin);
  const [ranking, tint] = [unique ? (of.ranking ?? 0) : 0, tinted ? of.tint : undefined];
  const pixels = Math.ceil(size * PixelRatio.get());
  const key = [skin, record, ranking, tint, pixels].join();
  const known = kept.get(key);
  if (known) return known;
  const surface = Skia.Surface.MakeOffscreen(pixels, pixels);
  if (!surface) return null;
  const drawing = trophyDrawing(skin, record, ranking, tint);
  if (drawing) paintSvg(surface.getCanvas(), svgOf(staged(drawing)(0)), pixels);
  else paintRecord(surface.getCanvas(), record, pixels);
  surface.flush();
  // Out of the graphics card: an image that belongs to one surface cannot be shown in another.
  const image = surface.makeImageSnapshot().makeNonTextureImage();
  if (image) kept.set(key, image);
  for (const [oldest, gone] of kept) {
    if (kept.size <= MOST) break;
    kept.delete(oldest);
    addresses.delete(gone);
  }
  return image;
}

const addresses = new Map<SkImage, string>();
/** The same for an ordinary image: a list of records does not need a canvas for each. */
export function recordAddress(of: RecordOf, size: number): string | undefined {
  const image = recordImage(of, size);
  if (!image) return undefined;
  let address = addresses.get(image);
  if (!address) addresses.set(image, (address = `data:image/png;base64,${image.encodeToBase64()}`));
  return address;
}
