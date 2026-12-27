/** Nobody waits long for a preview: a duel works without sound. */
const TIMEOUT_MS = 2500;

/**
 * The preview of a track, asked to Deezer by the browser, for when the server has none: Deezer leaves out those that it
 * does not offer in the country of whoever asks (ADR-003). Empty when Deezer has none, null when it did not say.
 *
 * Deezer only answers a page with a script. It runs in a frame without an origin, which cannot read the session nor touch the
 * page, and all that comes out of it is checked to be the address of a sound at Deezer.
 */
export function previewFromDeezer(trackId: number): Promise<string | null> {
  const frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-scripts");
  frame.referrerPolicy = "no-referrer";
  frame.hidden = true;
  frame.srcdoc =
    `<script>function answer(track) { parent.postMessage(track && track.id ? track.preview || "" : null, "*") }</script>` +
    `<script src="https://api.deezer.com/track/${Number(trackId)}?output=jsonp&amp;callback=answer" onerror="answer()"></script>`;
  return new Promise((resolve) => {
    const finish = (url: string | null) => {
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      frame.remove();
      resolve(url);
    };
    const onMessage = ({ source, data }: MessageEvent<unknown>) => {
      if (source === frame.contentWindow) finish(data === "" || isPreview(data) ? data : null);
    };
    const timer = setTimeout(() => finish(null), TIMEOUT_MS);
    window.addEventListener("message", onMessage);
    document.body.append(frame);
  });
}

function isPreview(data: unknown): data is string {
  if (typeof data !== "string" || !URL.canParse(data)) return false;
  const { protocol, hostname } = new URL(data);
  return protocol === "https:" && hostname.endsWith(".dzcdn.net");
}
