import { api, session } from "@choosy/shared/api";
import { speak, useLanguage } from "@choosy/shared/i18n";
import { screen, userEvent, waitFor } from "@testing-library/react-native";
import * as native from "react-native";
import Settings from "@/app/settings";
import { inApp } from "@/test/in-app";

jest.mock("expo-router", () => ({ useRouter: () => ({ canGoBack: () => true, back: jest.fn(), push: jest.fn() }), useLocalSearchParams: () => ({}) }));
jest.mock("@/device/player", () => ({ player: { stop: jest.fn() } }));

beforeEach(() => {
  session.set("a-token");
  jest.spyOn(native.Settings, "get").mockReturnValue(["en-US"]);
  jest.spyOn(native.Settings, "set").mockImplementation(() => undefined);
  jest.spyOn(api, "playlists").mockResolvedValue([]);
});
afterEach(() => speak("en"));

/** Drawn again in another language, as the root of the app does. */
function Spoken() {
  return <Settings key={useLanguage()} />;
}
const show = (me: object) => {
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, username: "Ana", email: "ana@example.com", visibility: "friends", is_suggested: true, ...me } as never);
  return inApp(<Spoken />);
};

test("a guest chooses the language, and the screen says it at once", async () => {
  await show({ is_guest: true });
  await userEvent.press(await screen.findByRole("tab", { name: "Français" }));
  await waitFor(() => expect(screen.getByRole("header", { name: "Langue" })).toBeOnTheScreen());
  expect(native.Settings.set).toHaveBeenCalledWith({ AppleLanguages: ["fr", "en-US"] });
  expect(screen.getByRole("tab", { name: "Français" })).toBeSelected();
  expect(screen.getByRole("button", { name: "J’en ai déjà un" })).toBeOnTheScreen();
});

test("someone with an account finds their settings in French", async () => {
  speak("fr");
  jest.spyOn(api, "blocked").mockResolvedValue([{ user_id: 2, username: "Hugo" }] as never);
  await show({ is_guest: false });
  expect(await screen.findByRole("header", { name: "Qui voit ma page" })).toBeOnTheScreen();
  expect(await screen.findByRole("button", { name: "Débloquer Hugo" })).toBeOnTheScreen();
  expect(screen.getByText("Supprimer mon compte")).toBeOnTheScreen();
});
