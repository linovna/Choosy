import { api, ApiError, type Pair } from "./api";

/** Asks Deezer for the preview of a track from the device, for when the server has none (ADR-003). Empty when Deezer has none, null when it did not say. */
export type FindPreview = (trackId: number) => Promise<string | null>;

/** Whether a link no longer plays: those of Deezer carry their own end, 15 minutes after it gives them. */
export function isOver(url: string) {
  const end = /\bexp=(\d+)/.exec(url)?.[1];
  return end !== undefined && Number(end) * 1000 < Date.now() + 5000;
}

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

/** What Deezer said, or a track would make its duel wait each time it comes back. */
const known = new Map<number, string>();

async function findOnce(trackId: number, find: FindPreview) {
  const last = known.get(trackId);
  const url = last === undefined || isOver(last) ? await find(trackId) : last;
  if (url !== null) known.set(trackId, url);
  return url || null;
}

/** The pair, with the previews that the server does not have. */
export async function withPreviews<T extends Pair>(pair: T, find: FindPreview): Promise<T> {
  const [track_a, track_b] = await Promise.all(
    [pair.track_a, pair.track_b].map(async (side) =>
      side.track.preview_url ? side : { ...side, track: { ...side.track, preview_url: await findOnce(side.track.track_id, find) } },
    ),
  );
  return { ...pair, track_a, track_b };
}
