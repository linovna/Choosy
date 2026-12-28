/** The browser as what draws the stories: `shared/src/story.ts`. */
import { HEIGHT, paintChallenge, paintStory, WIDTH, type Drawable, type Pen, type Story, type StoryTools } from "@choosy/shared/story";
import { trophyUrl } from "@choosy/shared/trophies/skins";

const FONTS = { display: "'Bricolage Grotesque Variable', sans-serif", plain: "'Geist Variable', sans-serif" };

const tools: StoryTools = {
  font: (letters, size, weight = 600) => `${letters === "display" ? 800 : weight} ${size}px ${FONTS[letters]}`,
  // Not every browser can: they are then as usual.
  spaced: (pen, pixels) => void ((pen as CanvasRenderingContext2D).letterSpacing = `${pixels}px`),
  path: (outline) => new Path2D(outline),
  picture,
  trophy: (skin, record, ranking) => picture(trophyUrl(skin, record, ranking) ?? null),
  // `filter: blur` does not exist in Safari: growing a tiny image does it.
  blurred: (image) => {
    let blurred = image as CanvasImageSource;
    for (const side of [64, 12, 6, 24, 96]) {
      const [step, small] = sheetOf(side, side);
      small.imageSmoothingQuality = "high";
      small.drawImage(blurred, 0, 0, side, side);
      blurred = step;
    }
    return blurred;
  },
  grain: (pen, side, grey) => {
    const [tile, pixels] = sheetOf(side, side);
    const noise = pixels.createImageData(side, side);
    for (let i = 0; i < noise.data.length; i += 4) {
      const v = grey(i / 4);
      noise.data.set([v, v, v, 255], i);
    }
    pixels.putImageData(noise, 0, 0);
    return (pen as CanvasRenderingContext2D).createPattern(tile, "repeat")!;
  },
};

function sheetOf(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [width, height];
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("No canvas");
  return [canvas, pen];
}

/** Deezer lets any page draw its covers. */
function picture(src: string | null): Promise<Drawable | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

async function draw(height: number, paint: (pen: Pen) => Promise<void>) {
  const [canvas, pen] = sheetOf(WIDTH, height);
  pen.imageSmoothingQuality = "high";
  // A font is only there once something uses it.
  await Promise.all((["display", "plain"] as const).map((letters) => document.fonts.load(tools.font(letters, 48))));
  await paint(pen as Pen);
  const file = await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No image"))), "image/png")); // not shown
  return { canvas, file };
}

/** The picture sent with a challenge after a record. */
export const drawChallenge = async (won: Parameters<typeof paintChallenge>[2]): Promise<Blob> => (await draw(WIDTH, (pen) => paintChallenge(pen, tools, won))).file;

export interface DrawnStory {
  file: Blob;
  /** To show it: the image itself, so that nothing has to be freed. */
  address: string;
}

/** `host`: the address of the site, to type for those who only see the image. */
export async function drawStory(story: Story, host: string): Promise<DrawnStory> {
  const { canvas, file } = await draw(HEIGHT, (pen) => paintStory(pen, tools, story, host));
  return { file, address: canvas.toDataURL("image/jpeg", 0.9) };
}
