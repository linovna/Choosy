import { PreviewPlayer } from "@/lib/player";
import { preferences } from "@/lib/preferences";

function setup() {
  const audio = new Audio();
  const freshUrl = vi.fn(async (id: number) => `https://p.test/${id}.mp3?fresh`);
  const player = new PreviewPlayer(audio, freshUrl);
  const play = vi.spyOn(audio, "play").mockImplementation(async () => {
    audio.dispatchEvent(new Event("playing"));
  });
  return { audio, player, play, freshUrl };
}

test("starting a preview replaces the one being played", async () => {
  const { audio, player } = setup();
  await player.play(1, "https://p.test/1.mp3");
  await player.play(2, "https://p.test/2.mp3");
  expect(player.getState()).toMatchObject({ trackId: 2, status: "playing" });
  expect(audio.src).toBe("https://p.test/2.mp3");
});

test("a slow lookup does not start a preview that was abandoned", async () => {
  const { player, play, freshUrl } = setup();
  let resolve!: (url: string) => void;
  freshUrl.mockReturnValue(new Promise((r) => (resolve = r)));
  const slow = player.play(1);
  player.stop();
  resolve("https://p.test/1.mp3");
  await slow;
  expect(play).not.toHaveBeenCalled();
  expect(player.getState().status).toBe("idle");
});

test("toggle pauses then resumes", async () => {
  const { player } = setup();
  await player.play(1, "https://p.test/1.mp3");
  player.toggle(1, "https://p.test/1.mp3");
  expect(player.getState().status).toBe("paused");
  player.toggle(1, "https://p.test/1.mp3");
  expect(player.getState().status).toBe("playing");
});

test("autoplay refused by the browser is not reported as a broken preview", async () => {
  const { player, play } = setup();
  play.mockRejectedValue(new DOMException("blocked", "NotAllowedError"));
  await player.play(1, "https://p.test/1.mp3");
  expect(player.getState().status).toBe("paused");
});

test("a missing preview is an error", async () => {
  const { player, freshUrl } = setup();
  freshUrl.mockRejectedValue(new Error("404"));
  await player.play(1);
  expect(player.getState().status).toBe("error");
});

const expired = () => new DOMException("expired", "NotSupportedError");

test("an expired link is replaced by a fresh one", async () => {
  const { audio, player, play, freshUrl } = setup();
  play.mockRejectedValueOnce(expired());
  await player.play(1, "https://p.test/1.mp3?old");
  expect(audio.src).toBe("https://p.test/1.mp3?fresh");
  expect(player.getState()).toMatchObject({ trackId: 1, status: "playing" });
  expect(freshUrl).toHaveBeenCalledTimes(1);
});

test("a preview paused until its link expired resumes with a fresh one", async () => {
  const { audio, player, play } = setup();
  await player.play(1, "https://p.test/1.mp3?old");
  player.toggle(1);
  play.mockRejectedValueOnce(expired());
  player.toggle(1);
  await vi.waitFor(() => expect(player.getState().status).toBe("playing"));
  expect(audio.src).toBe("https://p.test/1.mp3?fresh");
});

test("a fresh link that fails too is an error, not a loop", async () => {
  const { player, play, freshUrl } = setup();
  play.mockRejectedValue(expired());
  await player.play(1, "https://p.test/1.mp3?old");
  expect(player.getState().status).toBe("error");
  expect(freshUrl).toHaveBeenCalledTimes(1);
});

test("a track counts as playing only while it is heard", async () => {
  const { audio, player } = setup();
  expect(player.getPlayingTrackId()).toBeNull();
  await player.play(1, "https://p.test/1.mp3");
  expect(player.getPlayingTrackId()).toBe(1);
  player.toggle(1, "https://p.test/1.mp3");
  expect(player.getPlayingTrackId()).toBeNull();
  player.toggle(1, "https://p.test/1.mp3");
  audio.dispatchEvent(new Event("ended"));
  expect(player.getPlayingTrackId()).toBeNull();
});

test("a preview that reaches its end tells its listeners, a paused or stopped one does not", async () => {
  const { audio, player } = setup();
  const ended = vi.fn();
  const unsubscribe = player.onEnded(ended);

  await player.play(1, "https://p.test/1.mp3");
  player.toggle(1, "https://p.test/1.mp3");
  expect(ended).not.toHaveBeenCalled();

  player.toggle(1, "https://p.test/1.mp3");
  audio.dispatchEvent(new Event("ended"));
  expect(ended).toHaveBeenCalledExactlyOnceWith(1);
  expect(player.getState()).toMatchObject({ trackId: 1, status: "paused", progress: 0 });

  player.stop();
  audio.dispatchEvent(new Event("ended"));
  expect(ended).toHaveBeenCalledOnce();

  unsubscribe();
  await player.play(2, "https://p.test/2.mp3");
  audio.dispatchEvent(new Event("ended"));
  expect(ended).toHaveBeenCalledOnce();
});

test("the speed stays for the next preview, even after a stop, until it is turned off", async () => {
  const { audio, player } = setup();
  await player.play(1, "https://p.test/1.mp3");
  player.setFast(true);
  player.stop();
  await player.play(2, "https://p.test/2.mp3");
  // A browser goes back to the default rate with each source; jsdom does not.
  expect(audio).toMatchObject({ playbackRate: 3, defaultPlaybackRate: 3 });
  expect(player.getState()).toMatchObject({ trackId: 2, fast: true });
  player.setFast(false);
  expect(audio).toMatchObject({ playbackRate: 1, defaultPlaybackRate: 1 });
});

test("a touch screen plays at full volume, whatever was set before: only its buttons change it", () => {
  const { matchMedia } = window;
  window.matchMedia = (query) => ({ ...matchMedia(query), matches: query === "(pointer: coarse)" });
  try {
    preferences.set({ volume: 0 });
    const { audio } = setup();
    expect(audio.volume).toBe(1);
    preferences.set({ volume: 0.3 });
    expect(audio.volume).toBe(1);
  } finally {
    window.matchMedia = matchMedia;
  }
});

test("the volume and autoplay are kept: for the next preview, and after a reload", async () => {
  const { audio, player } = setup();
  await player.play(1, "https://p.test/1.mp3");
  preferences.set({ volume: 0.3, autoplay: false });
  await player.play(2, "https://p.test/2.mp3");
  expect(audio.volume).toBe(0.3);

  vi.resetModules();
  const reloaded = await import("@/lib/preferences");
  expect(reloaded.preferences).not.toBe(preferences);
  expect(reloaded.preferences.get()).toMatchObject({ volume: 0.3, autoplay: false });
  const next = new Audio();
  new (await import("@/lib/player")).PreviewPlayer(next);
  expect(next.volume).toBe(0.3);
});
