import { act, fireEvent, screen, userEvent, waitFor } from "@testing-library/react-native";
import { api } from "@choosy/shared/api";
import kept from "expo-sqlite/kv-store";
import { inApp } from "@/test/in-app";
import { player } from "@/device/player";
import { Practice } from "@/first/practice";

jest.mock("@/duel/picture", () => ({ CardPicture: () => null, cornerOf: () => 30 }));
jest.mock("@/duel/covers", () => ({ coverImage: async () => null, useCoverImage: () => null }));
jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));
jest.mock("@/device/player", () => {
  const listeners = new Set<() => void>();
  let trackId: number | null = null;
  return {
    player: {
      setFast: jest.fn(), stop: jest.fn(), play: jest.fn(), prepare: jest.fn(), onEnded: () => () => undefined, getPlayingTrackId: () => null,
      getState: () => ({ trackId, status: trackId === null ? "idle" : "playing" }),
      subscribe: (listener: () => void) => (listeners.add(listener), () => void listeners.delete(listener)),
      toggle: jest.fn((id: number) => ((trackId = id), listeners.forEach((listener) => listener()))),
    },
    usePreviewStatus: () => "idle",
    usePlayingTrackId: () => null,
    useMeasured: jest.fn(),
    useSound: jest.fn(),
  };
});
jest.mock("@/device/deezer-preview", () => ({ previewFromDeezer: async () => null }));
jest.mock("@/device/feel", () => ({ feel: { touch: jest.fn(), choice: jest.fn(), win: jest.fn() } }));
jest.mock("expo-router", () => ({ useRouter: () => ({}), useIsFocused: () => true }));
jest.mock("expo-router/react-navigation", () => ({ useNavigationState: () => false }));

const doTo = (title: RegExp, actionName: string) => fireEvent(screen.getByRole("button", { name: title }), "accessibilityAction", { nativeEvent: { actionName } });

test("each step of the practice ends once it is done, and nothing is sent", async () => {
  const sent = jest.spyOn(api, "submitResult");
  const done = jest.fn();
  const user = userEvent.setup();
  await inApp(<Practice last="Done" onDone={done} />);
  expect(screen.getByText("Touch a cover to hear it")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Equal" })).toBeNull();
  await doTo(/^Billie Jean/, "activate");
  expect(player.toggle).toHaveBeenCalled();
  expect(await screen.findByText("Swipe towards the one you prefer")).toBeOnTheScreen();
  await doTo(/^Billie Jean/, "choose");
  expect(await screen.findByText("Much better? Swipe further")).toBeOnTheScreen();
  // The first results stay, time to see which side won.
  await waitFor(() => expect(screen.getByRole("button", { name: /^Levitating/ })).toBeOnTheScreen(), { timeout: 4000 });
  // Not far enough: the step stays, with another duel.
  await doTo(/^Levitating/, "choose");
  expect(screen.getByText("Much better? Swipe further")).toBeOnTheScreen();
  await waitFor(() => expect(screen.getByRole("button", { name: /^Papaoutai/ })).toBeOnTheScreen(), { timeout: 4000 });
  await doTo(/^Papaoutai/, "strong");
  expect(await screen.findByText("Can’t decide?")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  await waitFor(() => expect(screen.getByRole("button", { name: "Equal" })).toBeEnabled(), { timeout: 4000 });
  await user.press(screen.getByRole("button", { name: "Equal" }));
  await user.press(await screen.findByRole("button", { name: "Undo" }));
  expect(await screen.findByText("To leave, pull the screen down")).toBeOnTheScreen();
  await user.press(screen.getByRole("button", { name: "Back" }));
  expect(done).toHaveBeenCalledTimes(1);
  expect(sent).not.toHaveBeenCalled();
  // Not to be explained again in the duels that count.
  expect(kept.getItemSync("strong-told")).toBe("3");
  expect(kept.getItemSync("hesitations")).toBe("3");
  await act(async () => undefined);
});

test("the practice can be passed at once", async () => {
  const done = jest.fn();
  await inApp(<Practice last="Done" onDone={done} />);
  await userEvent.press(screen.getByRole("button", { name: "Skip the practice" }));
  expect(done).toHaveBeenCalledTimes(1);
  await act(async () => undefined);
});
