import { act, renderHook } from "@testing-library/react-native";
import { AppState } from "react-native";
import { FORGOTTEN_AFTER, useForget } from "@/pages/forget";

let mockCurrent = true;
jest.mock("@/pages/pager", () => ({ useIsCurrent: () => mockCurrent }));

test("what was typed is forgotten after a long time on another page or out of the app, not before", async () => {
  jest.useFakeTimers();
  let change: (state: "active" | "background") => void = () => undefined;
  jest.spyOn(AppState, "addEventListener").mockImplementation(((_: string, told: typeof change) => {
    change = told;
    return { remove: jest.fn() };
  }) as never);
  const forget = jest.fn();
  const { rerender } = await renderHook(() => useForget(forget));
  const goTo = async (isCurrent: boolean) => {
    mockCurrent = isCurrent;
    await rerender(undefined);
  };
  const wait = (ms: number) => jest.setSystemTime(Date.now() + ms);

  await goTo(false);
  wait(FORGOTTEN_AFTER - 1000);
  await goTo(true);
  expect(forget).not.toHaveBeenCalled();

  await goTo(false);
  wait(FORGOTTEN_AFTER + 1000);
  await goTo(true);
  expect(forget).toHaveBeenCalledTimes(1);

  await act(async () => change("background"));
  wait(FORGOTTEN_AFTER + 1000);
  await act(async () => change("active"));
  expect(forget).toHaveBeenCalledTimes(2);
  jest.useRealTimers();
});
