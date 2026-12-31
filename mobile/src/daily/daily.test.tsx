import { api, session, type Daily, type Playlist } from "@choosy/shared/api";
import { ownDay } from "@choosy/shared/daily";
import { mondayOf } from "@choosy/shared/weekly-album";
import { fireEvent, screen, userEvent, waitFor } from "@testing-library/react-native";
import * as Notifications from "expo-notifications";
import DailyGoal from "@/app/daily";
import { noticeSwitches } from "@/device/own-notices";
import { inApp } from "@/test/in-app";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush, canGoBack: () => true }), useIsFocused: () => true }));
jest.mock("@/device/player", () => ({ player: { stop: jest.fn() } }));

const WEEK = [true, true, false, true, true, true, false].map((is_reached, i) => ({ day: `2026-03-${23 + i}`, is_reached, is_forgiven: i === 2 }));
const DAILY: Daily = { day: ownDay(), goal: 10, duels: 6, streak: 5, longest: 12, has_rest: false, week: WEEK };
const album = (playlist_id: number, over: Partial<Playlist> = {}) =>
  ({ playlist_id, deezer_id: playlist_id, kind: "album", title: `Album ${playlist_id}`, artist: "Someone", role: "owner", nb_tracks: 10, nb_comparisons: 5, nb_rounds: 0, record_progress: 0.2, placement_progress: 0.2, last_duel_at: null, picture_med: null, picture_big: null, ...over }) as unknown as Playlist;

beforeEach(() => {
  session.set("a-token");
  mockPush.mockReset();
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, username: "Guest", is_guest: true } as never);
  jest.spyOn(api, "daily").mockResolvedValue(DAILY);
  jest.spyOn(api, "playlists").mockResolvedValue([album(1), album(2)]);
  jest.spyOn(api, "toRank").mockResolvedValue({ to_start: [], albums: [], mixes: [{ kind: "classic", playlist_ids: [1, 2] }] } as never);
  jest.spyOn(api, "weeks").mockResolvedValue([{ day: mondayOf(new Date()).toLocaleDateString("sv"), deezer_id: 2, title: "Weekly", artist: "Known", album_id: 2, album: "Weekly", cover_url: null }]);
});

test("where today is, what the days make, and three ways to play", async () => {
  await inApp(<DailyGoal />);
  await waitFor(() => expect(screen.getByText("6 of 10 duels today")).toBeOnTheScreen());
  expect(screen.getByText("5 days in a row")).toBeOnTheScreen();
  expect(screen.getByText("Your longest: 12 days")).toBeOnTheScreen();
  expect(screen.getByLabelText("5 days done of the last seven")).toBeOnTheScreen();
  await waitFor(() => expect(screen.getByText("Your mix")).toBeOnTheScreen());
  // The album of the week is mine already, and is not said twice.
  await waitFor(() => expect(screen.getByText("Weekly")).toBeOnTheScreen());
  expect(screen.queryByText("Album 2")).toBeNull();
  await userEvent.press(screen.getByText("Album 1"));
  expect(mockPush).toHaveBeenLastCalledWith({ pathname: "/duel/[id]", params: { id: 1 } });
  await userEvent.press(screen.getByText("Weekly"));
  expect(mockPush).toHaveBeenLastCalledWith({ pathname: "/duel/[id]", params: { id: 2 } });
});

test("the reminder asks the phone when it has not agreed yet", async () => {
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ granted: false, canAskAgain: true } as never);
  const asked = jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValue({ granted: true } as never);
  noticeSwitches.set({ day: false });
  await inApp(<DailyGoal />);
  await waitFor(() => expect(screen.getByRole("switch", { name: "Remind me" })).toBeOnTheScreen());
  await fireEvent(screen.getByRole("switch", { name: "Remind me" }), "valueChange", true);
  await waitFor(() => expect(asked).toHaveBeenCalled());
  expect(noticeSwitches.get().day).toBe(true);
});
