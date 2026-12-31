import { act, renderHook } from "@testing-library/react-native";
import { player } from "@/device/player";
import { useNextSongs } from "@/ranking/next-songs";

let mockIsFocused = true;
jest.mock("expo-router", () => ({ useIsFocused: () => mockIsFocused }));
jest.mock("@/device/player", () => {
  const { PreviewPlayer } = jest.requireActual<typeof import("@choosy/shared/player")>("@choosy/shared/player");
  let events: Parameters<import("@choosy/shared/player").Sound["tell"]>[0];
  const sound = { play: async () => events.playing(), pause: () => undefined, setFast: () => undefined, tell: (told: typeof events) => void (events = told) };
  const player = new PreviewPlayer(sound, async () => Promise.reject(new Error("None")));
  return { player: Object.assign(player, { prepare: jest.fn(), end: () => events.ended() }) };
});
const phone = player as typeof player & { prepare: jest.Mock; end: () => void };

const songs = (...ids: number[]) => ids.map((track_id) => ({ track: { track_id, preview_url: track_id > 90 ? null : `song ${track_id}` } })) as unknown as Parameters<typeof useNextSongs>[0];
const heard = () => [phone.getState().trackId, phone.getState().status];
const end = () => act(async () => phone.end());

beforeEach(() => {
  mockIsFocused = true;
  phone.stop();
});

test("the end of a song starts the next one shown, passes those that cannot be heard, and stops after the last", async () => {
  await renderHook(() => useNextSongs(songs(3, 91, 1, 2)));
  await act(async () => phone.toggle(3, "song 3"));
  expect(phone.prepare.mock.lastCall![0]).toMatchObject([{ track_id: 91 }]);
  await end();
  expect(heard()).toEqual([1, "playing"]);
  expect(phone.getStateOf(91).status).toBe("error");
  await end();
  await end();
  expect(heard()).toEqual([2, "paused"]);
});

test("the order is the one shown now, and another screen has its own sound", async () => {
  const { rerender } = await renderHook((props: { ids: number[] }) => useNextSongs(songs(...props.ids)), { initialProps: { ids: [1, 2, 3] } });
  await act(async () => phone.toggle(1, "song 1"));
  await rerender({ ids: [1, 3, 2] });
  await end();
  expect(heard()).toEqual([3, "playing"]);
  mockIsFocused = false;
  await rerender({ ids: [1, 3, 2] });
  await end();
  expect(heard()).toEqual([3, "paused"]);
});
