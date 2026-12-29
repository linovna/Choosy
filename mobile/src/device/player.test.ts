import { renderHook } from "@testing-library/react-native";
import type { AudioStatus } from "expo-audio";

let tell: (status: Partial<AudioStatus>) => void;
const mockAudio = { volume: 1, replace: jest.fn(), play: jest.fn(), pause: jest.fn(), remove: jest.fn(), seekTo: jest.fn(async () => undefined), setPlaybackRate: jest.fn(), addListener: (name: string, listener: typeof tell) => name === "playbackStatusUpdate" && (tell = listener) };
jest.mock("expo-audio", () => ({ createAudioPlayer: () => mockAudio, setAudioModeAsync: jest.fn(async () => undefined) }));
const mockDownload = jest.fn<Promise<unknown>, [url: string, to?: unknown, options?: { signal: AbortSignal }]>(async (url) => ({ uri: `file:///${url.split("/").at(-1)}`, exists: true, delete: jest.fn() }));
jest.mock("expo-file-system", () => {
  const Directory = class { exists = false; create() {} };
  return { Directory, Paths: {}, File: class { static downloadFileAsync(...asked: Parameters<typeof mockDownload>): unknown { return mockDownload(...asked); } } };
});
jest.mock("@choosy/shared/previews", () => ({ ...jest.requireActual<object>("@choosy/shared/previews"), freshPreview: jest.fn(async () => "https://p.test/fresh.mp3") }));

const { player, useSound } = require("@/device/player") as typeof import("@/device/player");
const { setAudioModeAsync } = jest.requireMock<Record<string, jest.Mock>>("expo-audio");
/** The clock of the tests, which nobody waits for. */
const later = (ms: number) => jest.advanceTimersByTimeAsync(ms);
/** What was asked to play reaches the phone. */
const asked = () => later(200);
const HEARD = { playing: true, currentTime: 0, duration: 30 };

afterAll(() => player.stop());
beforeEach(async () => {
  jest.useFakeTimers();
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
  await later(0);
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

const song = (track_id: number, preview_url: string | null = `https://p.test/${track_id}.mp3`) => ({ track_id, preview_url });
const file = (n: number) => ({ uri: `file:///${n}.mp3`, exists: true, delete: jest.fn() });

test("a song loaded ahead is played from the phone, loaded once, and only a few are kept", async () => {
  player.prepare([song(3)]);
  await later(0);
  player.prepare([song(3)]);
  await later(0);
  void player.play(3, "https://p.test/3.mp3");
  await asked();
  expect(mockDownload).toHaveBeenCalledTimes(1);
  expect(mockAudio.replace).toHaveBeenLastCalledWith({ uri: "file:///3.mp3" });
  player.prepare([4, 5, 6, 7, 8, 9].map((n) => song(n)));
  for (let n = 0; n < 6; n++) await later(0);
  void player.play(3, "https://p.test/3.mp3");
  await asked();
  expect(mockAudio.replace).toHaveBeenLastCalledWith({ uri: "https://p.test/3.mp3" });
});

test("a song that is not there yet is played as it comes, at once, and has the whole network until it is heard", async () => {
  mockDownload.mockReturnValue(new Promise(() => undefined));
  player.prepare([song(20), song(21)]);
  await later(0);
  const { signal } = mockDownload.mock.calls[0]![2]!;
  void player.play(20, "https://p.test/20.mp3");
  await asked();
  expect(mockAudio.replace).toHaveBeenLastCalledWith({ uri: "https://p.test/20.mp3" });
  expect(signal.aborted).toBe(true);
  expect(mockDownload).toHaveBeenCalledTimes(1);
  tell(HEARD);
  await later(0);
  expect(mockDownload).toHaveBeenCalledTimes(2);
  // It runs out: the others wait again.
  tell({ playing: false, isBuffering: true });
  expect(mockDownload.mock.calls[1]![2]!.signal.aborted).toBe(true);
  mockDownload.mockImplementation(async (url: string) => file(Number(/(\d+)\.mp3/.exec(url)?.[1])));
});

test("a slow network is given time, instead of starting the song over", async () => {
  void player.play(22, "https://p.test/22.mp3");
  await later(15_000);
  expect(mockAudio.replace).toHaveBeenCalledTimes(1);
  expect(player.getState().status).toBe("loading");
});

test("a link known to be dead is not tried", async () => {
  const dead = "https://p.test/23.mp3?hdnea=exp=1000~acl=x";
  void player.play(23, dead);
  await asked();
  expect(mockAudio.replace).toHaveBeenCalledTimes(1);
  expect(mockAudio.replace).toHaveBeenCalledWith({ uri: "https://p.test/fresh.mp3" });
  player.stop();
  player.prepare([song(24, dead)]);
  await asked();
  expect(mockDownload).toHaveBeenLastCalledWith("https://p.test/fresh.mp3", expect.anything(), expect.anything());
});

test("a song that could not be loaded does not hold the next one", async () => {
  mockDownload.mockRejectedValueOnce(new Error("Gone"));
  player.prepare([song(25), song(26)]);
  await asked();
  void player.play(26, "https://p.test/26.mp3");
  await asked();
  expect(mockAudio.replace).toHaveBeenLastCalledWith({ uri: "file:///26.mp3" });
});

test("the song of the day is loaded after all the others, gives way to those that come, and stays", async () => {
  const urls = () => mockDownload.mock.calls.map(([url]) => url);
  mockDownload.mockClear();
  const loads = mockDownload.getMockImplementation()!;
  // On its way, it leaves the network to a duel.
  mockDownload.mockImplementation((url) => (url.endsWith("/40.mp3") ? new Promise(() => undefined) : loads(url)));
  player.prepareLast(song(40));
  player.prepare([song(41), song(42)]);
  for (let n = 0; n < 3; n++) await later(0);
  expect(urls()).toEqual([41, 42, 40].map((n) => `https://p.test/${n}.mp3`));
  mockDownload.mockImplementation(loads);
  player.prepare([song(43)]);
  expect(mockDownload.mock.calls[2]![2]!.signal.aborted).toBe(true);
  for (let n = 0; n < 3; n++) await later(0);
  expect(urls().slice(3)).toEqual([43, 40].map((n) => `https://p.test/${n}.mp3`));
  player.prepare([44, 45, 46, 47, 48, 49].map((n) => song(n)));
  for (let n = 0; n < 8; n++) await later(0);
  void player.play(40, "https://p.test/40.mp3");
  await asked();
  expect(mockAudio.replace).toHaveBeenLastCalledWith({ uri: "file:///40.mp3" });
});

test("the speed stays from one preview to the next", async () => {
  player.setFast(true);
  void player.play(2, "https://p.test/2.mp3");
  await asked();
  expect(mockAudio.setPlaybackRate).toHaveBeenLastCalledWith(2, "high");
  player.setFast(false);
});
