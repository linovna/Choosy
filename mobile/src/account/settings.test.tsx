import { api, session } from "@choosy/shared/api";
import { speak, useLanguage } from "@choosy/shared/i18n";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import * as Notifications from "expo-notifications";
import * as native from "react-native";
import Settings from "@/app/settings";
import Account from "@/app/settings/account";
import { inApp } from "@/test/in-app";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ canGoBack: () => true, back: jest.fn(), push: mockPush }), useLocalSearchParams: () => ({}) }));
jest.mock("@/design/menu", () => ({ Menu: require("@/test/no-native").OpenMenu }));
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
  await userEvent.press(await screen.findByRole("menuitem", { name: "Français" }));
  await waitFor(() => expect(screen.getByLabelText("Langue, Français")).toBeOnTheScreen());
  expect(native.Settings.set).toHaveBeenCalledWith({ AppleLanguages: ["fr", "en-US"] });
  expect(screen.getByRole("button", { name: "J’en ai déjà un" })).toBeOnTheScreen();
  expect(screen.queryByLabelText(/^Qui voit ma page/)).toBeNull();
});

test("a line that comes later leaves the others as they are: a press on them is not lost", async () => {
  let answer: (permission: object) => void = () => undefined;
  jest.mocked(Notifications.getPermissionsAsync).mockReturnValueOnce(new Promise((done) => (answer = done)) as never);
  await show({ is_guest: true });
  const french = await screen.findByRole("menuitem", { name: "Français" });
  expect(screen.queryByLabelText("Notifications, Off")).toBeNull();
  await act(async () => answer({ granted: false, canAskAgain: true }));
  expect(await screen.findByLabelText("Notifications, Off")).toBeOnTheScreen();
  await userEvent.press(french);
  expect(await screen.findByLabelText("Langue, Français")).toBeOnTheScreen();
});

test("someone with an account finds their settings in French", async () => {
  speak("fr");
  jest.spyOn(api, "blocked").mockResolvedValue([{ user_id: 2, username: "Hugo" }] as never);
  await show({ is_guest: false });
  expect(await screen.findByLabelText("Qui voit ma page, Amis")).toBeOnTheScreen();
  expect(await screen.findByRole("button", { name: "Débloquer Hugo" })).toBeOnTheScreen();
});

test("the way to the admin pages is only there for who runs Choosy", async () => {
  const seen = await show({ is_guest: false, is_admin: false });
  expect(await screen.findByRole("switch", { name: "Suggest me to other people" })).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Admin" })).toBeNull();
  await seen.unmount();
  await show({ is_guest: false, is_admin: true });
  await userEvent.press(await screen.findByRole("button", { name: "Admin" }));
  expect(mockPush).toHaveBeenCalledWith("/admin");
});

test("nobody sees my page: it says what that does, and I am no longer suggested", async () => {
  const save = jest.spyOn(api, "updateMe").mockImplementation((change) => Promise.resolve({ user_id: 1, username: "Ana", email: "ana@example.com", is_guest: false, is_suggested: true, ...change } as never));
  await show({ is_guest: false });
  expect(await screen.findByRole("switch", { name: "Suggest me to other people" })).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("menuitem", { name: "Nobody" }));
  await waitFor(() => expect(screen.getByText(/^Even your friends only see/)).toBeOnTheScreen());
  expect(save.mock.calls[0]![0]).toEqual({ visibility: "private" });
  expect(screen.queryByRole("switch", { name: "Suggest me to other people" })).toBeNull();
});

test("my account shows what it holds, and is where it is deleted", async () => {
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, username: "Ana", email: "ana@example.com", is_guest: false, has_password: false, instagram: "ana.music" } as never);
  await inApp(<Account />);
  expect(await screen.findByRole("button", { name: "Name, Ana" })).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Password, None: you sign in with Apple" })).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Instagram, ana.music" })).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "TikTok, Add" }));
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/settings/network", params: { key: "tiktok" } });
  await userEvent.press(screen.getByRole("button", { name: "Delete my account" }));
  expect(mockPush).toHaveBeenCalledWith("/settings/delete");
});

test("a closed page opens for a day, says until when, and closes sooner", async () => {
  const me = { user_id: 1, username: "Ana", email: "x1@privaterelay.appleid.com", is_guest: false, visibility: "private", is_suggested: true };
  const save = jest.spyOn(api, "updateMe").mockImplementation(async ({ open_hours }) => ({ ...me, open_until: open_hours ? new Date(Date.now() + open_hours * 3_600_000).toISOString() : null }) as never);
  await show(me);
  // An address that Apple made up says nothing to anyone.
  expect(await screen.findByText("Address hidden by Apple")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "Open it to everyone for 24 hours" }));
  expect(await screen.findByText(/^Open to everyone until tomorrow, /)).toBeOnTheScreen();
  expect(save).toHaveBeenLastCalledWith({ open_hours: 24 });
  await userEvent.press(screen.getByRole("button", { name: "Close my page now" }));
  expect(await screen.findByRole("button", { name: "Open it to everyone for 24 hours" })).toBeOnTheScreen();
  expect(save).toHaveBeenLastCalledWith({ open_hours: 0 });
});
