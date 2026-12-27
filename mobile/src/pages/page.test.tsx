import { act, screen, waitFor } from "@testing-library/react-native";
import { useState } from "react";
import * as Reanimated from "react-native-reanimated";
import { Words } from "@/design/words";
import { Page } from "@/pages/page";
import { inApp } from "@/test/in-app";

jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));
jest.mock("@/pages/pager", () => ({ useIsCurrent: () => true }));

type Moved = (event: { contentOffset: { y: number }; contentSize: { height: number }; layoutMeasurement: { height: number } }) => void;

test("a page pulled far enough is refreshed when it is let go, and says so meanwhile", async () => {
  // The library does nothing in a test, and forgets its values at each render: here, what the finger does is told by hand.
  jest.spyOn(Reanimated, "useSharedValue").mockImplementation(((first: unknown) => {
    const [kept] = useState(() => ({ value: first, get: () => kept.value, set: (to: unknown) => void (kept.value = to) }));
    return kept;
  }) as never);
  let finger = {} as { onScroll: Moved; onBeginDrag: () => void; onEndDrag: () => void };
  jest.spyOn(Reanimated, "useAnimatedScrollHandler").mockImplementation(((handlers: typeof finger) => void (finger = handlers)) as never);
  const pull = (y: number) =>
    act(async () => {
      finger.onBeginDrag();
      finger.onScroll({ contentOffset: { y }, contentSize: { height: 2000 }, layoutMeasurement: { height: 800 } });
      finger.onEndDrag();
    });
  let arrive: () => void = () => undefined;
  const refresh = jest.fn(() => new Promise<void>((resolve) => (arrive = resolve)));
  await inApp(
    <Page title="Music" onRefresh={refresh}>
      <Words>What it shows</Words>
    </Page>,
  );

  await pull(-40);
  expect(refresh).not.toHaveBeenCalled();
  expect(screen.queryByLabelText("Updating")).toBeNull();

  await pull(-80);
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText("Updating")).toBeOnTheScreen();
  await act(async () => arrive());
  await waitFor(() => expect(screen.queryByLabelText("Updating")).toBeNull());
});
