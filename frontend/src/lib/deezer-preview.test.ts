import { contender } from "@/test/render";
import { freshPreview, withPreviews } from "@choosy/shared/previews";
import { previewFromDeezer } from "@/lib/deezer-preview";

const URL_OF_A_SOUND = "https://cdnt-preview.dzcdn.net/api/1/1/a.mp3?hdnea=exp=9999999999";
const frames = () => [...document.querySelectorAll("iframe")];
const say = (data: unknown, source: Window | null | undefined = frames()[0]?.contentWindow) =>
  window.dispatchEvent(new MessageEvent("message", { data, source }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("the script of Deezer runs apart from the page and its session", async () => {
  const preview = previewFromDeezer(7);
  expect(frames()[0]?.getAttribute("sandbox")).toBe("allow-scripts");
  expect(frames()[0]?.srcdoc).toContain("https://api.deezer.com/track/7?");
  say(URL_OF_A_SOUND);
  expect(await preview).toBe(URL_OF_A_SOUND);
  expect(frames()).toEqual([]);
});

test.each(["javascript:alert(1)", "https://dzcdn.net.evil.test/a.mp3", "http://cdnt-preview.dzcdn.net/a.mp3", { preview: URL_OF_A_SOUND }, null])(
  "only the address of a sound at Deezer is accepted: %j",
  async (data) => {
    const preview = previewFromDeezer(7);
    say(data);
    expect(await preview).toBeNull();
  },
);

test("another window is not listened to, and nobody waits for ever", async () => {
  vi.useFakeTimers();
  const preview = previewFromDeezer(7);
  say(URL_OF_A_SOUND, window);
  await vi.advanceTimersByTimeAsync(5000);
  expect(await preview).toBeNull();
  expect(frames()).toEqual([]);
});

test("in a duel, Deezer is asked for the missing preview only", async () => {
  const [a, b] = [contender(1), contender(2)];
  const pair = withPreviews({ track_a: a, track_b: { ...b, track: { ...b.track, preview_url: null } } }, previewFromDeezer);
  expect(frames()).toHaveLength(1);
  say(URL_OF_A_SOUND);
  const { track_a, track_b } = await pair;
  expect(track_a).toBe(a);
  expect(track_b.track.preview_url).toBe(URL_OF_A_SOUND);

  // The same track in another duel does not wait for Deezer again.
  const again = withPreviews({ track_a: { ...b, track: { ...b.track, preview_url: null } }, track_b: contender(3) }, previewFromDeezer);
  expect(frames()).toEqual([]);
  expect((await again).track_a.track.preview_url).toBe(URL_OF_A_SOUND);
});

test("a track without any preview is asked for once, unless Deezer did not say", async () => {
  const silent = { ...contender(8), track: { ...contender(8).track, preview_url: null } };
  const load = (answer: unknown) => {
    const pair = withPreviews({ track_a: silent, track_b: contender(9) }, previewFromDeezer);
    const asked = frames().length;
    if (asked) say(answer);
    return pair.then(({ track_a }) => [asked, track_a.track.preview_url]);
  };
  expect(await load(null)).toEqual([1, null]);
  expect(await load("")).toEqual([1, null]);
  expect(await load("")).toEqual([0, null]);
});

test.each([
  [404, 1],
  [500, 0],
])("when the server answers %i, the browser asks %i time", async (status, asked) => {
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ detail: "No preview" }), { status }));
  const preview = freshPreview(7, previewFromDeezer).catch(() => "none");
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(frames()).toHaveLength(asked);
  if (asked) say(URL_OF_A_SOUND);
  expect(await preview).toBe(asked ? URL_OF_A_SOUND : "none");
});
