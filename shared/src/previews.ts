import { api, ApiError, type Pair } from "./api";

/** Asks Deezer for the preview of a track from the device, for when the server has none (ADR-003). Null without one. */
export type FindPreview = (trackId: number) => Promise<string | null>;

/** A link that plays now, from the server if it can. */
export async function freshPreview(trackId: number, find: FindPreview): Promise<string> {
  try {
    return (await api.trackPreview(trackId)).preview_url;
  } catch (error) {
    const url = error instanceof ApiError && error.status === 404 ? await find(trackId) : null;
    if (url) return url;
    throw error;
  }
}

/** The pair, with the previews that the server does not have. */
export async function withPreviews<T extends Pair>(pair: T, find: FindPreview): Promise<T> {
  const [track_a, track_b] = await Promise.all(
    [pair.track_a, pair.track_b].map(async (side) =>
      side.track.preview_url ? side : { ...side, track: { ...side.track, preview_url: await find(side.track.track_id) } },
    ),
  );
  return { ...pair, track_a, track_b };
}
