import { act, render, screen } from "@testing-library/react-native";
import type { SharedValue } from "react-native-reanimated";
import { ListeningEyes, LONG } from "@/duel/listening-eyes";

jest.mock("@choosy/shared/queries", () => ({ useMe: () => ({ data: undefined }) }));
jest.mock("@/device/player", () => ({ useMeasured: jest.fn() }));
jest.mock("@/duel/picture", () => ({ cornerOf: () => 30 }));
jest.mock("@/device/feel", () => ({ feel: { touch: jest.fn() } }));
jest.mock("@/mascot/eyes", () => {
  const { Text } = jest.requireActual<typeof import("react-native")>("react-native");
  return { Eyes: () => <Text>eyes</Text> };
});
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const over = { value: 66, get: () => 66 } as SharedValue<number>;
const shown = (heard: 0 | 1 | null, isChosen = false) => <ListeningEyes heard={heard} isChosen={isChosen} won={isChosen ? 0 : null} size={370} over={over} pokes={0} />;
const after = (ms: number) => act(async () => jest.advanceTimersByTime(ms));
const seen = () => screen.queryByText("eyes", { includeHiddenElements: true });

test("the eyes only come for a song that is listened to for long, and leave with the answer", async () => {
  const { rerender } = await render(shown(0));
  await after(LONG - 100);
  expect(seen()).toBeNull();
  // The other song is another listening.
  await rerender(shown(1));
  await after(LONG - 100);
  expect(seen()).toBeNull();
  await after(200);
  expect(seen()).not.toBeNull();
  await rerender(shown(1, true));
  await after(1000);
  expect(seen()).toBeNull();
});
