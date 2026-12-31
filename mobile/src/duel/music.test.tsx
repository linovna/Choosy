import type { Answerable, LineDuel } from "@choosy/shared/duel-line";
import type { PlayerState } from "@choosy/shared/player";
import { act, renderHook } from "@testing-library/react-native";
import { AccessibilityInfo, AppState } from "react-native";
import { player } from "@/device/player";
import { useMusic, useMusicAhead } from "@/duel/music";

jest.mock("@/device/player", () => {
  const { PreviewPlayer } = jest.requireActual<typeof import("@choosy/shared/player")>("@choosy/shared/player");
  let events: Parameters<import("@choosy/shared/player").Sound["tell"]>[0];
  const sound = {
    play: async (url?: string) => {
      if (url === "broken") throw new Error("403");
      events.playing();
    },
    pause: () => undefined,
    setFast: () => undefined,
    tell: (told: typeof events) => void (events = told),
  };
  const player = new PreviewPlayer(sound, async () => {
    throw new Error("None");
  });
  return { player: Object.assign(player, { prepare: jest.fn(), end: () => events.ended() }) };
});
const phone = player as typeof player & { prepare: jest.Mock; end: () => void };

const song = (track_id: number, preview_url: string | null = `song ${track_id}`) => ({ track: { track_id, preview_url } });
const duel = (id: number, starts: 0 | 1 = 0, a = song(2 * id + 1), b = song(2 * id + 2)) => ({ id, starts, isAudible: true, isPause: false, track_a: a, track_b: b }) as unknown as LineDuel;

/** A line that only shows what it is told. */
function lineOf(first: Partial<ReturnType<Answerable["get"]>>) {
  let state = { duel: undefined, behind: undefined, outcome: null, isPaused: false, ...first } as ReturnType<Answerable["get"]>;
  const listeners = new Set<() => void>();
  const line = { get: () => state, subscribe: (listener: () => void) => (listeners.add(listener), () => void listeners.delete(listener)) } as unknown as Answerable;
  const show = (next: Partial<typeof state>) =>
    act(async () => {
      state = { ...state, ...next };
      listeners.forEach((listener) => listener());
    });
  return { line, show };
}
const heard = (): [number | null, PlayerState["status"]] => [phone.getState().trackId, phone.getState().status];
async function listenTo(line: Answerable, isOn = true) {
  const it = await renderHook((props: { isOn: boolean }) => useMusic(line, props.isOn), { initialProps: { isOn } });
  await act(async () => undefined);
  return it;
}

beforeAll(() => void Object.assign(AppState, { currentState: "active" }));
beforeEach(async () => {
  jest.spyOn(AccessibilityInfo, "isScreenReaderEnabled").mockResolvedValue(false);
  phone.prepare.mockClear();
  // A song heard: whatever the last test left, silence is not wished for any more.
  const { line } = lineOf({ duel: duel(100) });
  const { unmount } = await listenTo(line);
  await act(async () => void phone.play(1, "any"));
  await unmount();
});

test("each duel starts with the song drawn for it, and the next one is loaded meanwhile", async () => {
  const { line, show } = lineOf({ duel: duel(0, 1), behind: duel(1) });
  const { unmount } = await listenTo(line);
  expect(heard()).toEqual([2, "playing"]);
  // And the other song of this duel, which a finger may want at once.
  expect(phone.prepare.mock.lastCall![0].map((song: { track_id: number }) => song.track_id)).toEqual([1, 3, 2]);
  await show({ duel: duel(1), behind: undefined });
  expect(heard()).toEqual([3, "playing"]);
  await unmount();
  expect(heard()).toEqual([null, "idle"]);
});

test("the duel after a pause has its song ahead like any other", async () => {
  const { line } = lineOf({ duel: duel(0), behind: { ...duel(1), isPause: true } });
  await listenTo(line);
  expect(phone.prepare.mock.lastCall![0].map((song: { track_id: number }) => song.track_id)).toEqual([2, 3, 1]);
});

test("a song that ends leaves the place to the other one, back and forth", async () => {
  const { line } = lineOf({ duel: duel(0) });
  await listenTo(line);
  await act(async () => phone.end());
  expect(heard()).toEqual([2, "playing"]);
  await act(async () => phone.end());
  expect(heard()).toEqual([1, "playing"]);
});

test("a song that cannot be heard leaves the place to the other one", async () => {
  const { line, show } = lineOf({ duel: duel(0, 0, song(1, null)) });
  await listenTo(line);
  expect(heard()).toEqual([2, "playing"]);
  await show({ duel: duel(1, 0, song(3, "broken")) });
  expect(heard()).toEqual([4, "playing"]);
});

test("a song that ends plays again when the other one cannot be heard", async () => {
  const { line } = lineOf({ duel: duel(0, 0, song(1), song(2, "broken")) });
  await listenTo(line);
  await act(async () => phone.end());
  expect(heard()).toEqual([1, "playing"]);
  // The card still says it of the other one.
  expect(phone.getStateOf(2).status).toBe("error");
});

test("a duel shown on Home has its two songs ahead, then the one that starts the next", async () => {
  jest.useFakeTimers();
  phone.prepare.mockClear();
  const { line } = lineOf({ duel: duel(0, 1), behind: duel(1) });
  await renderHook(() => useMusicAhead(line, true));
  await act(async () => jest.advanceTimersByTime(2000));
  jest.useRealTimers();
  expect(phone.prepare.mock.lastCall![0].map((song: { track_id: number }) => song.track_id)).toEqual([2, 1, 3]);
});

test("stopped by a finger, the next duels stay silent until a cover is touched", async () => {
  const { line, show } = lineOf({ duel: duel(0) });
  await listenTo(line);
  await act(async () => phone.toggle(1));
  await act(async () => phone.stop());
  phone.prepare.mockClear();
  await show({ duel: duel(1), behind: duel(2) });
  expect(heard()).toEqual([null, "idle"]);
  expect(phone.prepare).not.toHaveBeenCalled();
  await act(async () => phone.toggle(3, "song 3"));
  await show({ duel: duel(2) });
  expect(heard()).toEqual([5, "playing"]);
});

test("nothing starts by itself over the voice that reads the screen, at a pause, nor away from the duels", async () => {
  jest.mocked(AccessibilityInfo.isScreenReaderEnabled).mockResolvedValue(true);
  await listenTo(lineOf({ duel: duel(0) }).line);
  expect(heard()).toEqual([null, "idle"]);
  jest.mocked(AccessibilityInfo.isScreenReaderEnabled).mockResolvedValue(false);
  await listenTo(lineOf({ duel: duel(0), isPaused: true }).line);
  await listenTo(lineOf({ duel: duel(0) }).line, false);
  expect(heard()).toEqual([null, "idle"]);
});
