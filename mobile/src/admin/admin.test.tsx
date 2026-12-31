import { api, session, type AdminOverview, type Feedback, type ReportedPerson } from "@choosy/shared/api";
import { fireEvent, screen, userEvent, waitFor } from "@testing-library/react-native";
import { Alert, Text } from "react-native";
import Admin from "@/app/admin";
import Featured from "@/app/admin/featured/[kind]";
import Messages from "@/app/admin/feedback";
import Figure from "@/app/admin/figure/[name]";
import Growth from "@/app/admin/growth";
import Music from "@/app/admin/music";
import Replace from "@/app/admin/replace";
import Reports from "@/app/admin/reports";
import System from "@/app/admin/system";
import Visits from "@/app/admin/visits";
import { inApp } from "@/test/in-app";

const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: object = {};
jest.mock("expo-router", () => {
  const { Text: Said } = jest.requireActual<{ Text: typeof Text }>("react-native");
  return { useRouter: () => ({ push: mockPush, back: mockBack, canGoBack: () => true }), useLocalSearchParams: () => mockParams, useIsFocused: () => true, Redirect: ({ href }: { href: string }) => <Said>to {href}</Said> };
});
jest.mock("@/design/menu", () => ({ Menu: require("@/test/no-native").OpenMenu }));
jest.mock("@/device/player", () => ({ player: { stop: jest.fn() } }));

const person = (user_id: number, username: string) => ({ user_id, code: `${username}code`, username, avatar_design: null, record_skin: null });
const days = [
  { day: "2026-12-24", value: 12 },
  { day: "2026-12-25", value: 7 },
];
const overview: AdminOverview = { active: { now: 120, before: 100 }, accounts: { now: 8, before: 0 }, duels: { now: 1500, before: 2000 }, came_back: { now: 0.5, before: 0.4 }, nb_accounts: 340, days: [] };
const reported: ReportedPerson = { person: person(2, "hugo"), is_active: true, reports: [{ reporter: person(3, "ana"), reason: "other", details: "Rude name", created_at: "2026-12-24T10:00:00Z" }] };
const message = { feedback_id: 9, kind: "idea", words: "A dark theme", app: "1.0.2, iPhone 15", author: null, created_at: "2026-12-24T10:00:00Z" } as Feedback;
const album = (day: string, title: string, is_planned = false) => ({ day, title, is_planned, deezer_id: 1, album_id: 1, album: title, artist: "Known", cover_url: null });
/** Answers the question that the system asks, by its last button. */
const agree = () => jest.spyOn(Alert, "alert").mockImplementation((_title, _detail, buttons) => buttons?.at(-1)?.onPress?.());

let asks: jest.SpyInstance;
beforeEach(() => {
  session.set("a-token");
  mockPush.mockReset();
  mockBack.mockReset();
  mockParams = {};
  asks = jest.spyOn(Alert, "alert").mockReset().mockImplementation(() => undefined);
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, username: "lea", is_admin: true } as never);
  jest.spyOn(api, "adminOverview").mockReset().mockResolvedValue(overview);
  jest.spyOn(api, "adminReports").mockResolvedValue([reported]);
  jest.spyOn(api, "adminFeedback").mockResolvedValue([message]);
});

test("someone else is sent home, and nothing is asked for them", async () => {
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, username: "lea", is_admin: false } as never);
  await inApp(<Admin />);
  await waitFor(() => expect(screen.getByText("to /")).toBeOnTheScreen());
  expect(api.adminOverview).not.toHaveBeenCalled();
});

test("what waits, then the figures and how they moved", async () => {
  await inApp(<Admin />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Reported people, 1" })).toBeOnTheScreen());
  await waitFor(() => expect(screen.getByText("+20%, 100 before")).toBeOnTheScreen());
  expect(screen.getByText("−25%, 2K before")).toBeOnTheScreen();
  expect(screen.getByText("+10 points, 40% before")).toBeOnTheScreen();
  expect(screen.getByText("0 before")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: /^Duels/ }));
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/admin/figure/[name]", params: { name: "duels" } });
  await userEvent.press(screen.getByText("7 days"));
  await waitFor(() => expect(api.adminOverview).toHaveBeenLastCalledWith(7));
  await userEvent.press(screen.getByText("30 days"));
});

test("a finger along the days reads each of them", async () => {
  mockParams = { name: "duels" };
  jest.spyOn(api, "adminEvolution").mockResolvedValue(days);
  await inApp(<Figure />);
  const plot = await screen.findByLabelText("Day by day");
  expect(screen.getByText("Today, so far")).toBeOnTheScreen();
  await fireEvent(plot, "layout", { nativeEvent: { layout: { width: 200 } } });
  await fireEvent(plot, "responderMove", { nativeEvent: { locationX: 30 } });
  expect(screen.getByText("12")).toBeOnTheScreen();
  await fireEvent(plot, "responderMove", { nativeEvent: { locationX: 900 } });
  expect(screen.getByText("7")).toBeOnTheScreen();
});

test("suspending and closing the reports ask first, restoring does not", async () => {
  const suspend = jest.spyOn(api, "suspend").mockResolvedValue(null);
  const dismiss = jest.spyOn(api, "dismissReports").mockResolvedValue(null);
  const restore = jest.spyOn(api, "restore").mockResolvedValue(null);
  jest.spyOn(api, "adminReports").mockResolvedValue([reported, { person: person(4, "max"), is_active: false, reports: [] }]);
  await inApp(<Reports />);
  await userEvent.press(await screen.findByRole("button", { name: "Suspend hugo" }));
  await userEvent.press(screen.getByRole("button", { name: "Close the reports on hugo" }));
  expect(asks).toHaveBeenCalledTimes(2);
  expect(suspend).not.toHaveBeenCalled();
  expect(dismiss).not.toHaveBeenCalled();
  agree();
  await userEvent.press(screen.getByRole("button", { name: "Suspend hugo" }));
  await waitFor(() => expect(suspend).toHaveBeenCalledWith("hugocode"));
  await userEvent.press(await screen.findByRole("button", { name: "Restore max" }));
  await waitFor(() => expect(restore).toHaveBeenCalledWith("maxcode"));
});

test("a message is erased once one is sure", async () => {
  const close = jest.spyOn(api, "closeFeedback").mockResolvedValue(null);
  await inApp(<Messages />);
  await waitFor(() => expect(screen.getByText("A dark theme")).toBeOnTheScreen());
  await userEvent.press(screen.getByRole("button", { name: "Close the message of a guest" }));
  expect(close).not.toHaveBeenCalled();
  agree();
  await userEvent.press(screen.getByRole("button", { name: "Close the message of a guest" }));
  await waitFor(() => expect(close).toHaveBeenCalledWith(9));
  await userEvent.press(screen.getByText("Problems"));
  expect(screen.queryByText("A dark theme")).toBeNull();
});

test("what is on Home now asks before it changes, what comes next does not", async () => {
  mockParams = { kind: "album" };
  jest.spyOn(api, "adminFeatured").mockResolvedValue([album("2026-12-28", "Now"), album("2027-01-04", "Next"), album("2027-01-11", "Later", true)]);
  const draw = jest.spyOn(api, "drawFeatured").mockResolvedValue(null);
  const leave = jest.spyOn(api, "leaveFeatured").mockResolvedValue(null);
  await inApp(<Featured />);
  await waitFor(() => expect(screen.getAllByRole("menuitem", { name: "Reroll" })).toHaveLength(2));
  await userEvent.press(screen.getAllByRole("menuitem", { name: "Reroll" })[0]!);
  expect(asks).toHaveBeenCalledTimes(1);
  expect(draw).not.toHaveBeenCalled();
  await userEvent.press(screen.getAllByRole("menuitem", { name: "Reroll" })[1]!);
  await waitFor(() => expect(draw).toHaveBeenCalledWith("album", "2027-01-04"));
  await userEvent.press(screen.getByRole("menuitem", { name: "Let Choosy choose" }));
  await waitFor(() => expect(leave).toHaveBeenCalledWith("album", "2027-01-11"));
  await userEvent.press(screen.getAllByRole("menuitem", { name: "Replace" })[1]!);
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/admin/replace", params: { kind: "album", day: "2027-01-04", when: expect.any(String), shown: undefined } });
});

test("another one is searched, then planned", async () => {
  mockParams = { kind: "track", day: "2027-01-04", when: "Jan 4" };
  jest.spyOn(api, "searchFeatured").mockResolvedValue([{ ...album("", "Found"), deezer_id: 55 }]);
  const plan = jest.spyOn(api, "planFeatured").mockResolvedValue(null);
  await inApp(<Replace />);
  await userEvent.type(await screen.findByLabelText("Search a song on Deezer"), "fou");
  await userEvent.press(await screen.findByText("Found"));
  await waitFor(() => expect(plan).toHaveBeenCalledWith("track", "2027-01-04", 55));
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
});

test("the other pages show what the server counts", async () => {
  const figure = { now: 4, before: 2 };
  jest.spyOn(api, "adminGrowth").mockResolvedValue({ guests: 40, guests_playing: 20, guests_joining: 4, direct_accounts: 2, links_sent: 5, links_opened: 10, links_answered: 3, links_joining: 1, friendships: 6, cohorts: [{ week: "2026-11-30", people: 10, active: [5, 2] }] });
  const growth = await inApp(<Growth />);
  await waitFor(() => expect(screen.getByText("50% of them")).toBeOnTheScreen());
  expect(screen.getByLabelText(/10 accounts: 50%, 20%$/)).toBeOnTheScreen();
  await growth.unmount();

  jest.spyOn(api, "adminMusic").mockResolvedValue({ nb_albums: figure, nb_playlists: figure, nb_finished: figure, top: [{ album_id: 3, title: "Top", artist: "Known", cover_url: null, nb_new: 2, nb_people: 5 }] } as never);
  jest.spyOn(api, "adminDeezer").mockResolvedValue({ all: figure, days: [{ day: "2026-12-24", album: 3, playlist: 0, track: 1 }] } as never);
  const music = await inApp(<Music />);
  await waitFor(() => expect(screen.getByText("Top")).toBeOnTheScreen());
  await waitFor(() => expect(screen.getByText("Opened on Deezer")).toBeOnTheScreen());
  await music.unmount();

  jest.spyOn(api, "adminOrigins").mockResolvedValue({ people: figure, by_app: 3, by_site: 1, countries: [{ name: "FR", people: 4 }], devices: [{ name: "iPhone", people: 3, models: [{ name: "iPhone 15", people: 3 }] }] } as never);
  jest.spyOn(api, "adminVisits").mockResolvedValue({ is_connected: false, days: [], sources: [], countries: [], devices: [], pages: [] } as never);
  const visits = await inApp(<Visits />);
  await waitFor(() => expect(screen.getByText(/FR$/)).toBeOnTheScreen());
  await waitFor(() => expect(screen.getByText(/ANALYTICS_TOKEN/)).toBeOnTheScreen());
  await visits.unmount();

  jest.spyOn(api, "adminSystem").mockResolvedValue({ nb_duels: 900, nb_guests: 3, tastes_people: 12, tastes_learned_at: null, database_mb: 51.2, database_limit_mb: 512, tables: [{ name: "comparison", megabytes: 4.25 }], version: "1.0.2", commit: "abc" } as never);
  await inApp(<System />);
  await waitFor(() => expect(screen.getByText("51 MB")).toBeOnTheScreen());
  expect(screen.getByText("Version 1.0.2, abc")).toBeOnTheScreen();
});
