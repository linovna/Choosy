import type { AudioStatus } from "expo-audio";

let tell: (status: Partial<AudioStatus>) => void;
const mockAudio = { replace: jest.fn(), play: jest.fn(), pause: jest.fn(), remove: jest.fn(), seekTo: jest.fn(async () => undefined), setPlaybackRate: jest.fn(), addListener: (_: string, listener: typeof tell) => (tell = listener) };
jest.mock("expo-audio", () => ({ createAudioPlayer: () => mockAudio, setAudioModeAsync: jest.fn(async () => undefined) }));
jest.mock("@choosy/shared/previews", () => ({ freshPreview: jest.fn(async () => "https://p.test/fresh.mp3") }));

const { player, releaseSound } = require("@/device/player") as typeof import("@/device/player");
const HEARD = { playing: true, currentTime: 0, duration: 30 };

afterAll(() => player.stop());
beforeEach(() => {
  player.stop();
  jest.clearAllMocks();
});

test("a preview is heard, advances, then reaches its end", async () => {
  const ended = jest.fn();
  player.onEnded(ended);
  const started = player.play(1, "https://p.test/1.mp3");
  expect(player.getState().status).toBe("loading");
  tell(HEARD);
  await started;
  expect(player.getPlayingTrackId()).toBe(1);
  tell({ ...HEARD, currentTime: 15 });
  expect(player.getState().progress).toBe(0.5);
  tell({ didJustFinish: true });
  expect(ended).toHaveBeenCalledWith(1);
  // Heard again, it starts from the beginning.
  player.toggle(1);
  expect(mockAudio.seekTo).toHaveBeenCalledWith(0);
});

test("a link that is refused is replaced by a fresh one", async () => {
  const started = player.play(1, "https://p.test/old.mp3");
  tell({ error: "403" });
  await new Promise(setImmediate);
  expect(mockAudio.replace).toHaveBeenLastCalledWith({ uri: "https://p.test/fresh.mp3" });
  tell(HEARD);
  await started;
  expect(player.getState().status).toBe("playing");
});

test("paused while it loads, it stays silent", async () => {
  const started = player.play(1, "https://p.test/1.mp3");
  player.toggle(1);
  await started;
  expect(mockAudio.pause).toHaveBeenCalled();
  expect(player.getState().status).toBe("paused");
});

test("a call pauses it, and it shows", async () => {
  const started = player.play(1, "https://p.test/1.mp3");
  tell(HEARD);
  await started;
  tell({ playing: false, isBuffering: true });
  expect(player.getState().status).toBe("playing");
  tell({ playing: false, isBuffering: false });
  expect(player.getState().status).toBe("paused");
});

test("once one leaves, the sound goes back to what was playing", () => {
  void player.play(1, "https://p.test/1.mp3");
  releaseSound();
  expect(mockAudio.remove).toHaveBeenCalled();
  expect(player.getState().status).toBe("idle");
});

test("the speed stays from one preview to the next", () => {
  player.setFast(true);
  void player.play(2, "https://p.test/2.mp3");
  expect(mockAudio.setPlaybackRate).toHaveBeenLastCalledWith(2, "high");
  player.setFast(false);
});
