/** Sharp up to 80 pixels wide on the densest screens. Deezer gives this size itself: the album lists already have it. */
const THUMBNAIL = 250;
/** For a cover that takes the whole width of a phone. */
const WHOLE = 1000;

/**
 * The address of a cover for a small place: the server gives those of the tracks in 500 × 500, about 1 MB each once in
 * memory. An image that is not on Deezer, or is already small, stays as it is.
 */
export function thumbnail(url: string | null): string | null {
  return url && resized(url, (size) => Math.min(size, THUMBNAIL));
}

/** The same picture, as sharp as Deezer has it. */
export const enlarged = (url: string) => resized(url, () => WHOLE);

const resized = (url: string, to: (size: number) => number) =>
  url.replace(/^(https:\/\/[\w.-]+\.dzcdn\.net\/images\/.+\/)(\d+)x\2(?=[-.])/, (_, path: string, size: string) => `${path}${to(Number(size))}x${to(Number(size))}`);

/** The address of a cover known by its id on Deezer, for a wall that asks nothing of the server. `quality`: Deezer only serves some values. */
export const coverUrl = ({ cover, quality = 80 }: { cover: string; quality?: number }, size: number) =>
  `https://cdn-images.dzcdn.net/images/cover/${cover}/${size}x${size}-000000-${quality}-0-0.webp`;
