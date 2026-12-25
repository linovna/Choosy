import { enlarged, thumbnail } from "@choosy/shared/cover-size";
import { Skia, type SkImage } from "@shopify/react-native-skia";
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { pictureAt } from "@/device/site";

/** Those of the duels on screen and of the next ones: about 4 MB each. */
const MOST = 10;
const kept = new Map<string, SkImage>();
const coming = new Map<string, Promise<SkImage | null>>();

/** A cover ready to be drawn by Skia at once. The file is the one that every other picture of the app uses. */
export function coverImage(url: string): Promise<SkImage | null> {
  const known = kept.get(url);
  if (known) {
    // The last one used is the last one to go.
    kept.delete(url);
    kept.set(url, known);
    return Promise.resolve(known);
  }
  let image = coming.get(url);
  if (!image) coming.set(url, (image = load(url).finally(() => coming.delete(url))));
  return image;
}

async function read(address: string): Promise<SkImage | null> {
  await Image.prefetch(address, "disk");
  const path = await Image.getCachePathAsync(address);
  if (!path) return null;
  // Decoded now, not while the card moves.
  return Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(`file://${path}`))?.makeNonTextureImage() ?? null;
}

async function load(url: string): Promise<SkImage | null> {
  const image = await read(pictureAt(enlarged(url)));
  if (image) kept.set(url, image);
  for (const oldest of kept.keys()) {
    if (kept.size <= MOST) break;
    kept.delete(oldest);
  }
  return image;
}

export function useCoverImage(url: string | null): SkImage | null {
  const [image, setImage] = useState<{ url: string; image: SkImage | null } | null>(null);
  useEffect(() => {
    if (!url) return;
    let isHere = true;
    // The small one is on nearly every page, so on the phone already: better than nothing for the time that the large one takes.
    if (!kept.has(url))
      read(pictureAt(thumbnail(url) ?? url))
        .then((small) => isHere && setImage((now) => (now?.url === url && now.image ? now : { url, image: small })))
        .catch(() => undefined);
    coverImage(url)
      .then((large) => isHere && large && setImage({ url, image: large }))
      .catch(() => undefined);
    return () => void (isHere = false);
  }, [url]);
  if (!url) return null;
  return kept.get(url) ?? (image?.url === url ? image.image : null);
}
