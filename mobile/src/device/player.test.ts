import { renderHook } from "@testing-library/react-native";
import type { AudioStatus } from "expo-audio";

let tell: (status: Partial<AudioStatus>) => void;
const mockAudio = { volume: 1, replace: jest.fn(), play: jest.fn(), pause: jest.fn(), remove: jest.fn(), seekTo: jest.fn(async () => undefined), setPlaybackRate: jest.fn(), addListener: (_: string, listener: typeof tell) => (tell = listener) };
jest.mock("expo-audio", () => ({ createAudioPlayer: () => mockAudio, setAudioModeAsync: jest.fn(async () => undefined), preload: jest.fn(async () => undefined), clearPreloadedSource: jest.fn(async () => undefined) }));
jest.mock("@choosy/shared/previews", () => ({ freshPreview: jest.fn(async () => "https://p.test/fresh.mp3") }));

const { player, useSound } = require("@/device/player") as typeof import("@/device/player");
const { setAudioModeAsync, preload, clearPreloadedSource } = jest.requireMock<Record<string, jest.Mock>>("expo-audio");
const later = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** What was asked to play reaches the phone. */
const asked = () => later(200);
const HEARD = { playing: true, currentTime: 0, duration: 30 };

afterAll(() => player.stop());
beforeEach(async () => {
  player.stop();
  await asked();
  jest.clearAllMocks();
});

test("a preview is heard, advances, then reaches its end", async () => {
  const ended = jest.fn();
  player.onEnded(ended);
  const started = player.play(1, "https://p.test/1.mp3");
  await asked();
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
  await asked();
  expect(mockAudio.seekTo).toHaveBeenCalledWith(0);
});

test("a link that is refused is replaced by a fresh one", async () => {
  const started = player.play(1, "https://p.test/old.mp3");
  await asked();
  tell({ error: "403" });
  await new Promise(setImmediate);
  expect(mockAudio.replace).toHaveBeenLastCalledWith({ uri: "https://p.test/fresh.mp3" });
  tell(HEARD);
  await started;
  expect(player.getState().status).toBe("playing");
});

test("paused while it loads, it stays silent", async () => {
  const started = player.play(1, "https://p.test/1.mp3");
  await asked();
  player.toggle(1);
  await started;
  expect(mockAudio.pause).toHaveBeenCalled();
  expect(player.getState().status).toBe("paused");
});

test("a call pauses it, and it shows", async () => {
  const started = player.play(1, "https://p.test/1.mp3");
  await asked();
  tell(HEARD);
  await started;
  tell({ playing: false, isBuffering: true });
  expect(player.getState().status).toBe("playing");
  tell({ playing: false, isBuffering: false });
  expect(player.getState().status).toBe("paused");
});

test("once one leaves, the sound goes back to what was playing, unless another screen has it", async () => {
  const under = await renderHook(() => useSound());
  const over = await renderHook(() => useSound());
  const started = player.play(1, "https://p.test/1.mp3");
  await asked();
  tell(HEARD);
  await started;
  await under.unmount();
  expect(player.getPlayingTrackId()).toBe(1);
  await over.unmount();
  expect(player.getState().status).toBe("idle");
  await asked();
  expect(mockAudio.remove).toHaveBeenCalled();
});

test("what starts by itself is silent on a silent phone, what a finger asks for is heard", async () => {
  const one = await renderHook(() => useSound());
  player.toggle(2, "https://p.test/2.mp3");
  await asked();
  expect(setAudioModeAsync).toHaveBeenLastCalledWith(expect.objectContaining({ playsInSilentMode: true }));
  await one.unmount();
  const another = await renderHook(() => useSound());
  void player.play(1, "https://p.test/1.mp3");
  await asked();
  expect(setAudioModeAsync).toHaveBeenLastCalledWith(expect.objectContaining({ playsInSilentMode: false }));
  await another.unmount();
});

test("a song goes silent before the next one starts", async () => {
  const first = player.play(1, "https://p.test/1.mp3");
  await asked();
  tell(HEARD);
  await first;
  await later(300);
  mockAudio.replace.mockClear();
  void player.play(2, "https://p.test/2.mp3");
  await later(30);
  expect(mockAudio.replace).not.toHaveBeenCalled();
  await asked();
  expect(mockAudio.pause).toHaveBeenCalled();
  expect(mockAudio.volume).toBe(0);
  expect(mockAudio.replace).toHaveBeenCalledWith({ uri: "https://p.test/2.mp3" });
});

test("what was stopped does not come back by itself", async () => {
  const started = player.play(1, "https://p.test/1.mp3");
  await asked();
  tell(HEARD);
  await started;
  player.toggle(1);
  await asked();
  mockAudio.pause.mockClear();
  // The system goes on with what it had paused.
  tell(HEARD);
  expect(mockAudio.pause).toHaveBeenCalled();
  expect(player.getState().status).toBe("paused");
});

test("one song is loaded ahead at a time", () => {
  player.prepare("https://p.test/3.mp3");
  player.prepare("https://p.test/4.mp3");
  expect(preload).toHaveBeenCalledTimes(2);
  expect(clearPreloadedSource).toHaveBeenCalledWith({ uri: "https://p.test/3.mp3" });
});

test("the speed stays from one preview to the next", async () => {
  player.setFast(true);
  void player.play(2, "https://p.test/2.mp3");
  await asked();
  expect(mockAudio.setPlaybackRate).toHaveBeenLastCalledWith(2, "high");
  player.setFast(false);
});
