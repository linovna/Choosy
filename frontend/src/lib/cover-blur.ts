import { thumbnail } from "@/lib/cover-size";

/** A cover blurred for the `Halo` behind the pages, as an image that can be painted on a canvas too. */

/** The cover is blurred at this size, then enlarged by halves: most of the blur comes from there. */
const SMALL = 16;
const LARGE = 128;
/** Averages each pixel with its neighbours, in both directions. */
function soften(rgba: ArrayLike<number>, size: number) {
  const out = new Uint8ClampedArray(rgba.length);
  const edge = (i: number) => Math.min(size - 1, Math.max(0, i));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      for (let channel = 0; channel < 4; channel++) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            sum += rgba[(edge(y + dy) * size + edge(x + dx)) * 4 + channel]! * (2 - Math.abs(dx)) * (2 - Math.abs(dy));
          }
        }
        out[(y * size + x) * 4 + channel] = sum / 16;
      }
    }
  }
  return out;
}

function square(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  return canvas;
}

function blur(image: HTMLImageElement) {
  // By halves: reduced at once, only a few pixels of the cover would count.
  let canvas = square(LARGE);
  canvas.getContext("2d")?.drawImage(image, 0, 0, LARGE, LARGE);
  const resize = (size: number) => {
    const next = square(size);
    next.getContext("2d")?.drawImage(canvas, 0, 0, size, size);
    canvas = next;
  };
  for (let size = LARGE / 2; size >= SMALL; size /= 2) resize(size);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { data } = ctx.getImageData(0, 0, SMALL, SMALL);
  ctx.putImageData(new ImageData(soften(soften(data, SMALL), SMALL), SMALL, SMALL), 0, 0);
  for (let size = SMALL * 2; size <= LARGE; size *= 2) resize(size);
  return canvas;
}

/** 64 kB each: those of the last pairs, for an undo too. Those not seen for the longest go first. */
const KEPT = 100;
const known = new Map<string, { canvas: HTMLCanvasElement; url: string }>();

/** A cover already blurred by `blurCover`; a square. */
export const blurredCover = (url: string | null | undefined) => (url ? known.get(url)?.canvas : undefined);

/** The same, as the address of an image. */
export const blurredCoverUrl = (url: string | null | undefined) => (url ? known.get(url)?.url : undefined);

/** Loads a cover and keeps it blurred. Never fails. */
export async function blurCover(url: string | null) {
  if (!url) return;
  const before = known.get(url);
  if (before) {
    // Last again: the pair on screen is never let go.
    known.delete(url);
    known.set(url, before);
    return;
  }
  try {
    const image = new Image();
    // Without it, the browser does not let the page read the pixels of another site's image.
    image.crossOrigin = "anonymous";
    // Only its colours are kept: a small one is as good, and is read four times faster.
    image.src = thumbnail(url)!;
    await image.decode();
    const blurred = blur(image);
    if (blurred) known.set(url, { canvas: blurred, url: blurred.toDataURL() });
    if (known.size > KEPT) known.delete(known.keys().next().value!);
  } catch {
    // An image that cannot be loaded or read.
  }
}
