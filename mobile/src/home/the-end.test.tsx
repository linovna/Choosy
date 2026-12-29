import { MOODS } from "@choosy/shared/mascot";
import { act, screen, waitFor } from "@testing-library/react-native";
import { useState } from "react";
import { AppState } from "react-native";
import * as Reanimated from "react-native-reanimated";
import { moodsInTurn, TheEnd } from "@/home/the-end";
import type { PageEnd } from "@/pages/page";
import { inApp } from "@/test/in-app";

jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));
jest.mock("@/pages/pager", () => ({ useIsShown: () => true }));

test("touching the eyes shows every mood before one comes back, and never the same twice in a row", () => {
  const next = moodsInTurn();
  const played = Array.from({ length: 200 }, next);
  expect(new Set(played.slice(0, MOODS.length)).size).toBe(MOODS.length);
  played.forEach((mood, i) => expect(mood).not.toBe(played[i - 1]));
});

test("the eyes come up as one pulls beyond the end, then go back under when left alone or when the app closes", async () => {
  let close: (state: "background") => void = () => undefined;
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, heard) => {
    close = heard as typeof close;
    return { remove: () => undefined } as never;
  });
  // The library does nothing in a test, and forgets its values at each render: here, what the finger does is told by hand.
  jest.spyOn(Reanimated, "useSharedValue").mockImplementation(((first: unknown) => {
    const [kept] = useState(() => ({ value: first, get: () => kept.value, set: (to: unknown) => void (kept.value = to) }));
    return kept;
  }) as never);
  let before: unknown = null;
  let tell: () => void = () => undefined;
  jest.spyOn(Reanimated, "useAnimatedReaction").mockImplementation((read, react) => {
    tell = () => {
      const now = read();
      react(now as never, before as never);
      before = now;
    };
  });
  const page = { isSeen: true, beyond: { value: 0 }, isHeld: { value: false, get: () => page.isHeld.value }, toEnd: jest.fn() };
  await inApp(<TheEnd {...(page as never as PageEnd)} />);
  const said = () => screen.queryByText("That’s all for now");
  const pull = async () => {
    for (const [isHeld, beyond] of [[true, 0], [true, 80], [false, 80], [false, 0]] as const) {
      page.isHeld.value = isHeld;
      page.beyond.value = beyond;
      await act(async () => tell());
    }
  };
  expect(said()).toBeNull();
  await pull();
  await waitFor(() => expect(said()).toBeOnTheScreen());
  await act(async () => close("background"));
  expect(said()).toBeNull();
  jest.useFakeTimers();
  await pull();
  await waitFor(() => expect(said()).toBeOnTheScreen());
  await act(async () => jest.advanceTimersByTimeAsync(7000));
  expect(said()).toBeOnTheScreen();
  await act(async () => jest.advanceTimersByTimeAsync(1500));
  expect(said()).toBeNull();
  jest.useRealTimers();
});
