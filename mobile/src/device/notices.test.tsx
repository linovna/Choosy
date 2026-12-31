import "@/device/connect";
import { api, session } from "@choosy/shared/api";
import { speak } from "@choosy/shared/i18n";
import { act, waitFor } from "@testing-library/react-native";
import * as Notifications from "expo-notifications";
import { AppState } from "react-native";
import { dailyQuery, playlistsQuery } from "@choosy/shared/queries";
import { screenAt } from "@/device/addresses";
import { Notices } from "@/device/notices";
import { noticeSwitches } from "@/device/own-notices";
import { queries } from "@/device/queries";
import { signOut } from "@/device/sign-out";
import { inApp } from "@/test/in-app";

jest.mock("@/device/player", () => ({ player: { stop: jest.fn() } }));
const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush, canDismiss: () => false }) }));

beforeEach(() => {
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, is_guest: false } as never);
  jest.spyOn(api, "rememberDevice").mockReset().mockResolvedValue(null);
  jest.spyOn(api, "forgetDevice").mockReset().mockResolvedValue(null);
  session.set("someone");
});

test("the server learns where this phone is once the system said yes, and forgets it before signing out", async () => {
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ granted: true, canAskAgain: true } as never);
  await inApp(<Notices />);
  await waitFor(() => expect(api.rememberDevice).toHaveBeenCalledWith({ token: "a".repeat(64), is_test: expect.any(Boolean), utc_offset: expect.any(Number), language: "en" }));
  await act(async () => speak("fr"));
  expect(api.rememberDevice).toHaveBeenLastCalledWith(expect.objectContaining({ language: "fr" }));
  await act(async () => speak("en"));
  await act(async () => signOut());
  expect(api.forgetDevice).toHaveBeenCalledWith("a".repeat(64));
});

test("a notice opens what it talks about", async () => {
  jest.mocked(Notifications.useLastNotificationResponse).mockReturnValue({ notification: { request: { content: { data: { path: "/i/abc12345/everyone?person=26" } } } } } as never);
  await inApp(<Notices />);
  await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/reveal/abc12345?person=26"));
});

test("a friend who ranked the same album leads to their ranking next to mine", () => {
  expect(screenAt("/playlists/7?with=3")).toBe("/ranking/7?with=3");
});

describe("the number on the icon", () => {
  const waits = (received: number) => jest.spyOn(api, "friends").mockResolvedValue({ friends: [], received: Array.from({ length: received }, (_, i) => ({ user_id: i })), sent: [] } as never);
  beforeEach(() => {
    jest.mocked(Notifications.useLastNotificationResponse).mockReturnValue(null);
    jest.mocked(Notifications.setBadgeCountAsync).mockClear();
    jest.spyOn(api, "inviteNews").mockResolvedValue([{ people: [{}, {}] }] as never);
    jest.spyOn(api, "asks").mockResolvedValue({ received: [{}], sent: [] } as never);
    jest.spyOn(api, "groupInvites").mockResolvedValue([]);
    noticeSwitches.set({ friends: true });
  });
  afterEach(() => queries.clear());

  test("it adds up what waits, and goes with the switch of the friends", async () => {
    waits(1);
    await inApp(<Notices />);
    await waitFor(() => expect(Notifications.setBadgeCountAsync).toHaveBeenCalledWith(4));
    // Never something else before it is known.
    expect(Notifications.setBadgeCountAsync).toHaveBeenCalledTimes(1);
    await act(async () => noticeSwitches.set({ friends: false }));
    expect(Notifications.setBadgeCountAsync).toHaveBeenLastCalledWith(0);
  });
});

describe("what my own music says", () => {
  const near = { playlist_id: 7, deezer_id: 1, kind: "album", title: "AM", artist: "Arctic Monkeys", role: "owner", nb_tracks: 10, nb_comparisons: 20, nb_rounds: 4, record_progress: 0.9 };
  // The number on the icon listens too, again each time it changes.
  const listeners = new Set<(state: string) => void>();
  const go = async (state: "background" | "active") => {
    Object.defineProperty(AppState, "currentState", { value: state, configurable: true });
    await act(async () => listeners.forEach((listener) => listener(state)));
  };
  beforeEach(() => {
    jest.mocked(Notifications.useLastNotificationResponse).mockReturnValue(null);
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ granted: true, canAskAgain: true } as never);
    jest.mocked(Notifications.scheduleNotificationAsync).mockClear();
    jest.mocked(Notifications.cancelAllScheduledNotificationsAsync).mockClear();
    jest.spyOn(AppState, "addEventListener").mockImplementation((_, listener) => {
      listeners.add(listener as never);
      return { remove: () => listeners.delete(listener as never) } as never;
    });
    queries.setQueryData(playlistsQuery.queryKey, [near] as never);
    noticeSwitches.set({ friends: true, music: true, day: true });
  });
  afterEach(() => queries.clear());

  test("it is planned as the app is left, and cancelled when it comes back", async () => {
    await inApp(<Notices />);
    await go("background");
    await waitFor(() => expect(Notifications.scheduleNotificationAsync).toHaveBeenCalled());
    const { content, trigger } = jest.mocked(Notifications.scheduleNotificationAsync).mock.calls[0]![0] as { content: object; trigger: { hour: number } };
    expect(content).toMatchObject({ title: "4 duels to gold", data: { path: "/playlists/7/duel" } });
    expect(trigger).toMatchObject({ type: "calendar" });
    expect(trigger.hour).toBeGreaterThanOrEqual(9);
    expect(trigger.hour).toBeLessThan(21);
    jest.mocked(Notifications.cancelAllScheduledNotificationsAsync).mockClear();
    await go("active");
    await waitFor(() => expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled());
  });

  test("the goal of the day has a switch of its own", async () => {
    queries.setQueryData(dailyQuery().queryKey, { day: "", goal: 10, duels: 10, streak: 3, longest: 3, has_rest: true, week: [] });
    await inApp(<Notices />);
    await act(async () => noticeSwitches.set({ music: false }));
    await go("background");
    await waitFor(() => expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1));
    expect(jest.mocked(Notifications.scheduleNotificationAsync).mock.calls[0]![0].content.data).toMatchObject({ path: "/daily" });
    await go("active");
    jest.mocked(Notifications.scheduleNotificationAsync).mockClear();
    await act(async () => noticeSwitches.set({ day: false }));
    await go("background");
    await act(async () => undefined);
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  test("its switch silences it, that of the friends tells the server", async () => {
    await inApp(<Notices />);
    await waitFor(() => expect(api.rememberDevice).toHaveBeenCalled());
    await act(async () => noticeSwitches.set({ friends: false, music: false, day: false }));
    expect(api.forgetDevice).toHaveBeenCalledWith("a".repeat(64));
    await go("background");
    await act(async () => undefined);
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});
