import { useEffect, useState } from "react";
import { thumbnail } from "@choosy/shared/cover-size";

/** The cover is read at this size: only its colours count. */
const SIZE = 24;
const HUES = 24;
/** Under this mean, a cover is in black and white. */
const COLOURLESS = 0.06;

/** The hue that counts most among these pixels, in degrees: the vivid ones weigh more than the dull. None in black and white. */
export function strongestHue(rgba: ArrayLike<number>): number | undefined {
  const weights = Array.from({ length: HUES }, () => 0);
  for (let i = 0; i < rgba.length; i += 4) {
    const [r, g, b] = [rgba[i]! / 255, rgba[i + 1]! / 255, rgba[i + 2]! / 255];
    const high = Math.max(r, g, b);
    const chroma = high - Math.min(r, g, b);
    if (chroma === 0) continue;
    const sixth = high === r ? ((g - b) / chroma + 6) % 6 : high === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
    weights[Math.floor((sixth / 6) * HUES) % HUES]! += chroma * chroma;
  }
  if (weights.reduce((sum, weight) => sum + weight, 0) / (rgba.length / 4) < COLOURLESS ** 2) return undefined;
  // With its neighbours: a colour is rarely on one side of a limit.
  const around = weights.map((weight, i) => weight + (weights[(i + 1) % HUES]! + weights[(i + HUES - 1) % HUES]!) / 2);
  return (around.indexOf(Math.max(...around)) + 0.5) * (360 / HUES);
}

const hues = new Map<string, Promise<number | undefined>>();
const read = new Map<string, number | undefined>();
async function readHue(url: string) {
  try {
    const image = new Image();
    // Without it, the browser does not let the page read the pixels of another site's image.
    image.crossOrigin = "anonymous";
    image.src = thumbnail(url)!;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx?.drawImage(image, 0, 0, SIZE, SIZE);
    return ctx ? strongestHue(ctx.getImageData(0, 0, SIZE, SIZE).data) : undefined;
  } catch {
    // An image that cannot be loaded or read.
    return undefined;
  }
}

/** The hue of a cover once it is read, for what is drawn in its colour. */
export function useCoverTint(url: string | null | undefined): number | undefined {
  const [, setReady] = useState<string>();
  useEffect(() => {
    if (!url || read.has(url)) return;
    let here = true;
    let hue = hues.get(url);
    if (!hue) hues.set(url, (hue = readHue(url)));
    void hue.then((value) => {
      read.set(url, value);
      if (here) setReady(url);
    });
    return () => void (here = false);
  }, [url]);
  return url ? read.get(url) : undefined;
}
