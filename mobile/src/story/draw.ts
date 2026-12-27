import type { RecordName } from "@choosy/shared/api";
import { HEIGHT, paintChallenge, paintStory, WIDTH, type Pen, type Story, type StoryTools } from "@choosy/shared/story";
import { BricolageGrotesque_700Bold } from "@expo-google-fonts/bricolage-grotesque/700Bold";
import { AlphaType, ColorType, ImageFormat, Skia, TileMode, type SkImage, type SkTypefaceFontProvider } from "@shopify/react-native-skia";
import { Directory, File, Paths } from "expo-file-system";
import { Image } from "react-native";
import { SITE } from "@/device/site";
import { coverImage } from "@/duel/covers";
import { recordImage } from "@/records/picture";
import { fontAs, Repeated, SkiaPen } from "@/story/pen";

/** The letters of the titles come with the app, the others are those of the phone. */
const TITLES = "Titles"; // not shown
const SYSTEM = [".AppleSystemUIFont", "System"]; // not shown

let fonts: Promise<SkTypefaceFontProvider> | undefined;
const loadFonts = (): Promise<SkTypefaceFontProvider> =>
  (fonts ??= (async () => {
    const provider = Skia.TypefaceFontProvider.Make();
    const file = await Skia.Data.fromURI(Image.resolveAssetSource(BricolageGrotesque_700Bold as number)!.uri);
    const typeface = Skia.Typeface.MakeFreeTypeFaceFromData(file);
    if (typeface) provider.registerFont(typeface, TITLES);
    return provider;
  })());

/** Out of focus, as the light of a cover behind a page. Twice: a dark cover has so few tones that the first blur alone leaves patches. */
const blurred = (image: SkImage) => blur(blur(image, 96, 11), 540, 40);

function blur(image: SkImage, side: number, radius: number): SkImage {
  const surface = Skia.Surface.MakeOffscreen(side, side);
  if (!surface) return image;
  const paint = Skia.Paint();
  paint.setDither(true);
  paint.setImageFilter(Skia.ImageFilter.MakeBlur(radius, radius, TileMode.Clamp, null));
  surface.getCanvas().drawImageRect(image, Skia.XYWHRect(0, 0, image.width(), image.height()), Skia.XYWHRect(0, 0, side, side), paint);
  surface.flush();
  return surface.makeImageSnapshot();
}

function grain(side: number, grey: (i: number) => number): object {
  const points = new Uint8Array(side * side * 4);
  for (let i = 0; i < side * side; i++) points.fill(grey(i), i * 4, i * 4 + 3).fill(255, i * 4 + 3, i * 4 + 4);
  const image = Skia.Image.MakeImage({ width: side, height: side, alphaType: AlphaType.Opaque, colorType: ColorType.RGBA_8888 }, Skia.Data.fromBytes(points), side * 4);
  if (!image) throw new Error("No image");
  return new Repeated(image);
}

const tools: StoryTools = {
  font: (letters, size, weight = 600) => fontAs({ families: letters === "display" ? [TITLES, ...SYSTEM] : SYSTEM, size, weight: letters === "display" ? 700 : weight }),
  spaced: (pen, pixels) => void ((pen as SkiaPen).letterSpacing = pixels),
  path: (outline) => Skia.Path.MakeFromSVGString(outline) ?? Skia.Path.Make(),
  picture: (address) => (address ? coverImage(address).catch(() => null) : Promise.resolve(null)),
  trophy: (skin, record, ranking) => Promise.resolve(recordImage({ skin, record, ranking }, 180)),
  blurred: (picture) => blurred(picture as SkImage),
  grain: (_, side, grey) => grain(side, grey),
};

let count = 0;
/** Draws an image and gives the address of its file, which the share menu of the system takes. */
async function draw(height: number, paint: (pen: Pen) => Promise<void>): Promise<string> {
  const provider = await loadFonts();
  const surface = Skia.Surface.MakeOffscreen(WIDTH, height);
  if (!surface) throw new Error("No image");
  await paint(new SkiaPen(surface.getCanvas(), provider));
  surface.flush();
  // The name shows in the menu. A folder of its own each time: a picture kept under the same address would be the one before.
  const folder = new Directory(Paths.cache, "stories", String(++count));
  folder.create({ intermediates: true, idempotent: true });
  const file = new File(folder, "Choosy.jpg"); // not shown
  file.create({ overwrite: true });
  file.write(surface.makeImageSnapshot().encodeToBytes(ImageFormat.JPEG, 93));
  return file.uri;
}

/** The address of the site, to type for those who only see the image. */
const HOST = SITE.replace(/^https?:\/\//, "");

export const drawStory = (story: Story) => draw(HEIGHT, (pen) => paintStory(pen, tools, story, HOST));

export const drawChallenge = (won: { record: RecordName; skin: string | null; ranking: number; title: string; cover: string | null }) =>
  draw(WIDTH, (pen) => paintChallenge(pen, tools, won));
