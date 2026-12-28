import { act, renderHook } from "@testing-library/react-native";

const mockAwake = new Set<string>();
jest.mock("expo-keep-awake", () => ({ activateKeepAwakeAsync: async (tag: string) => void mockAwake.add(tag), deactivateKeepAwake: async (tag: string) => void mockAwake.delete(tag) }));

const { useAwake } = require("@/device/awake") as typeof import("@/device/awake");

const MINUTE = 60_000;
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test("the screen stays on over a duel, until nobody has touched it for ten minutes", async () => {
  const { result, unmount } = await renderHook(() => useAwake(true));
  await act(async () => jest.advanceTimersByTime(9 * MINUTE));
  expect(mockAwake.size).toBe(1);
  result.current();
  await act(async () => jest.advanceTimersByTime(9 * MINUTE));
  expect(mockAwake.size).toBe(1);
  await act(async () => jest.advanceTimersByTime(MINUTE));
  expect(mockAwake.size).toBe(0);
  // Back to it.
  result.current();
  expect(mockAwake.size).toBe(1);
  await unmount();
  expect(mockAwake.size).toBe(0);
});

test("away from the duels, the phone sleeps as usual, even touched", async () => {
  const { result, rerender } = await renderHook(({ isOn }: { isOn: boolean }) => useAwake(isOn), { initialProps: { isOn: true } });
  await rerender({ isOn: false });
  expect(mockAwake.size).toBe(0);
  result.current();
  expect(mockAwake.size).toBe(0);
});
