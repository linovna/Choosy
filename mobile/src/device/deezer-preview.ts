/** Nobody waits long for a preview: a duel works without sound. */
const TIMEOUT_MS = 2500;

interface Answer {
  id?: number;
  preview?: unknown;
  isrc?: unknown;
}

async function ask(track: string): Promise<Answer> {
  const patience = new AbortController();
  const timer = setTimeout(() => patience.abort(), TIMEOUT_MS);
  try {
    const answer = await fetch(`https://api.deezer.com/track/${track}`, { signal: patience.signal });
    return (await answer.json()) as Answer;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The preview of a track, asked to Deezer by the phone, for when the server has none: Deezer leaves out those that it does not
 * offer in the country of whoever asks (ADR-003). An album put online again has new tracks, and the former ones, still in the
 * playlists, have no preview any more: that of the same recording, which its ISRC names, is the same sound. Empty when Deezer has
 * none, null when it did not say.
 */
export async function previewFromDeezer(trackId: number): Promise<string | null> {
  try {
    const { id, preview, isrc } = await ask(String(trackId));
    if (id && !preview) {
      if (typeof isrc !== "string" || !isrc) return "";
      const same = await ask(`isrc:${encodeURIComponent(isrc)}`);
      return same.isrc === isrc && same.preview ? checked(same.preview) : "";
    }
    return checked(preview);
  } catch {
    return null;
  }
}

const checked = (preview: unknown) => (typeof preview === "string" && /^https:\/\/[\w.-]+\.dzcdn\.net\//.test(preview) ? preview : null);
