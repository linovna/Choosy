/** Nobody waits long for a preview: a duel works without sound. */
const TIMEOUT_MS = 2500;

/**
 * The preview of a track, asked to Deezer by the phone, for when the server has none: Deezer leaves out those that it does not
 * offer in the country of whoever asks (ADR-003). Empty when Deezer has none, null when it did not say.
 */
export async function previewFromDeezer(trackId: number): Promise<string | null> {
  const patience = new AbortController();
  const timer = setTimeout(() => patience.abort(), TIMEOUT_MS);
  try {
    const answer = await fetch(`https://api.deezer.com/track/${trackId}`, { signal: patience.signal });
    const { id, preview } = (await answer.json()) as { id?: number; preview?: unknown };
    if (id && !preview) return "";
    return typeof preview === "string" && /^https:\/\/[\w.-]+\.dzcdn\.net\//.test(preview) ? preview : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
