/** Sharp up to 80 pixels wide on the densest screens. Deezer gives this size itself: the album lists already have it. */
const THUMBNAIL = 250;

/**
 * The address of a cover for a small place: the server gives those of the tracks in 500 × 500, about 1 MB each once in
 * memory. An image that is not on Deezer, or is already small, stays as it is.
 */
export function thumbnail(url: string | null): string | null {
  return (
    url?.replace(/^(https:\/\/[\w.-]+\.dzcdn\.net\/images\/.+\/)(\d+)x\2(?=[-.])/, (whole, path: string, size: string) =>
      Number(size) > THUMBNAIL ? `${path}${THUMBNAIL}x${THUMBNAIL}` : whole,
    ) ?? null
  );
}
