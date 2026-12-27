import { api, session, type GroupPage } from "@choosy/shared/api";
import { FRENCH } from "@choosy/shared/fr/french";
import { speak } from "@choosy/shared/i18n";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { Alert, Share } from "react-native";
import JoinGroup from "@/app/g/[code]";
import NewGroup from "@/app/group/new";
import Groups from "@/app/groups";
import Group from "@/app/group/[code]/index";
import GroupRanking from "@/app/group/[code]/[kind]/[id]";
import { queries } from "@/device/queries";
import { inApp } from "@/test/in-app";

jest.mock("@/design/menu", () => ({ Menu: require("@/test/no-native").OpenMenu }));
jest.mock("@/records/record", () => ({ Record: () => null }));
jest.mock("@/ranking/over-time", () => ({ FIVE: [], OverTime: () => null }));
jest.mock("@/ranking/track-by-track", () => ({ TrackByTrack: () => null }));
jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));
jest.mock("@/people/tint", () => ({ useTint: () => "#123456", useColours: () => ["#123456"] }));
jest.mock("@/device/player", () => ({ player: { toggle: jest.fn(), stop: jest.fn() }, usePlayingTrackId: () => null, usePreviewStatus: () => "idle", useSound: jest.fn() }));
jest.mock("@/device/feel", () => ({ feel: { touch: jest.fn() } }));
const mockRouter = { canGoBack: () => true, back: jest.fn(), push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => mockParams, Redirect: () => null }));

const person = (user_id: number, username: string) => ({ user_id, username, code: username.toLowerCase(), avatar_url: null, avatar_design: null, record_skin: null });
const ALICE = person(1, "Alice");
const member = (user_id: number, username: string, more = {}) => ({ ...person(user_id, username), is_manager: false, is_guest: false, ...more });
const ALBUM = { kind: "album", deezer_id: 70, title: "An album", artist: "Someone", picture_med: null, picture_big: null };
const GROUP = {
  code: "g", name: "Flatmates", is_open: true, is_full: false, role: "manager", music: null, nb_people: 3, people: [ALICE],
  members: [member(1, "Alice", { is_manager: true }), member(2, "Bob"), member(3, "Guest", { is_guest: true })],
  rankings: [{ ...ALBUM, nb_people: 2 }],
} as unknown as GroupPage;
const yes = async (alert: jest.SpyInstance, answer: string) => act(async () => alert.mock.calls.at(-1)![2]!.find(({ text }: { text: string }) => text === answer)!.onPress!());

beforeEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
  mockParams = { code: "g" };
  session.set("a-token");
  jest.spyOn(api, "me").mockResolvedValue({ ...ALICE, is_guest: false } as never);
  jest.spyOn(api, "playlists").mockResolvedValue([]);
  jest.spyOn(api, "groups").mockResolvedValue([]);
  jest.spyOn(api, "groupsAbout").mockResolvedValue([]);
  jest.spyOn(api, "friendRankings").mockResolvedValue([]);
  jest.spyOn(api, "together").mockResolvedValue({ people: [], tracks: [] } as never);
  jest.spyOn(api, "album").mockRejectedValue(new Error("Nobody ranked it"));
});
afterEach(() => {
  speak("en");
  queries.clear();
});

test("a manager invites, removes someone and ends it", async () => {
  jest.spyOn(api, "group").mockResolvedValue(GROUP);
  const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction", activityType: undefined });
  const remove = jest.spyOn(api, "removeMember").mockResolvedValue({ ...GROUP, nb_people: 2, members: GROUP.members.filter(({ user_id }) => user_id !== 2) });
  const end = jest.spyOn(api, "endGroup").mockResolvedValue(null);
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  await inApp(<Group />);
  await userEvent.press(await screen.findByRole("button", { name: "Invite with a link" }));
  expect(share).toHaveBeenCalledWith({ message: expect.stringContaining("/g/g") });
  await userEvent.press(screen.getByRole("button", { name: "An album, by 2 members" }));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/group/[code]/[kind]/[id]", params: { code: "g", kind: "album", id: 70 } });
  await userEvent.press(screen.getAllByRole("menuitem", { name: "Remove" })[0]!);
  expect(remove).not.toHaveBeenCalled();
  await yes(alert, "Remove");
  await waitFor(() => expect(screen.queryByText("Bob")).toBeNull());
  expect(remove).toHaveBeenCalledWith("g", 2);
  await userEvent.press(screen.getByRole("menuitem", { name: "Delete" }));
  await yes(alert, "Delete");
  await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  expect(end).toHaveBeenCalledWith("g");
});

test("a manager names another one, and only then may stop", async () => {
  jest.spyOn(api, "group").mockResolvedValue(GROUP);
  const name = jest.spyOn(api, "setManager").mockResolvedValue({ ...GROUP, members: GROUP.members.map((m) => ({ ...m, is_manager: !m.is_guest })) });
  await inApp(<Group />);
  expect(await screen.findByText("You, manager")).toBeOnTheScreen();
  expect(screen.queryByRole("menuitem", { name: "Stop managing" })).toBeNull();
  // Not for a guest: only Bob has an account.
  await userEvent.press(screen.getByRole("menuitem", { name: "Make manager" }));
  await waitFor(() => expect(screen.getByRole("menuitem", { name: "Stop managing" })).toBeOnTheScreen());
  expect(name).toHaveBeenCalledWith("g", 2, true);
});

test("anyone looks at an open group, and joins it", async () => {
  jest.spyOn(api, "group").mockResolvedValueOnce({ ...GROUP, role: null }).mockResolvedValue({ ...GROUP, role: "member" });
  const join = jest.spyOn(api, "joinGroup").mockResolvedValue({ playlist_id: null } as never);
  await inApp(<Group />);
  await userEvent.press(await screen.findByRole("button", { name: "Join" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Invite with a link" })).toBeOnTheScreen());
  expect(join).toHaveBeenCalledWith("g");
  expect(screen.getByRole("menuitem", { name: "Leave" })).toBeOnTheScreen();
  expect(screen.queryByRole("menuitem", { name: "Delete" })).toBeNull();
  expect(screen.queryByRole("menuitem", { name: "Remove" })).toBeNull();
});

test("a guest left alone leaves, and deletes nothing", async () => {
  jest.spyOn(api, "me").mockResolvedValue({ ...ALICE, is_guest: true } as never);
  jest.spyOn(api, "group").mockResolvedValue({ ...GROUP, role: "member", nb_people: 1, members: [member(1, "Guest", { is_guest: true })] });
  await inApp(<Group />);
  expect(await screen.findByRole("menuitem", { name: "Leave" })).toBeOnTheScreen();
  expect(screen.queryByRole("menuitem", { name: "Delete" })).toBeNull();
});

test("all my groups have their page", async () => {
  jest.spyOn(api, "groups").mockResolvedValue(Array.from({ length: 9 }, (_, i) => ({ ...GROUP, code: `g${i}`, name: `Group ${i}` })));
  await inApp(<Groups />);
  await userEvent.press(await screen.findByRole("button", { name: /^Group 8/ }));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/group/[code]", params: { code: "g8" } });
});

test("a group starts with a name", async () => {
  mockParams = {};
  const create = jest.spyOn(api, "createGroup").mockResolvedValue(GROUP);
  await inApp(<NewGroup />);
  expect(screen.getByRole("button", { name: "Create the group" })).toBeDisabled();
  await userEvent.type(screen.getByLabelText("Name"), "Flatmates");
  await userEvent.press(screen.getByRole("button", { name: "Create the group" }));
  await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/group/[code]", params: { code: "g" } }));
  expect(create).toHaveBeenCalledWith({ name: "Flatmates", is_open: true });
});

test("someone without an account joins from the link, and starts with its music", async () => {
  session.clear();
  jest.spyOn(api, "groupPreview").mockResolvedValue({ ...GROUP, music: ALBUM } as never);
  jest.spyOn(api, "joinGroupAsGuest").mockResolvedValue({ playlist_id: 7, access_token: "guest" });
  await inApp(<JoinGroup />);
  expect(await screen.findByText("Rank An album with Flatmates")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "Start" }));
  await waitFor(() => expect(session.get()).toBe("guest"));
  expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: "/duel/[id]", params: { id: 7 } });
});

test("the ranking of a group opens for someone who is not in it", async () => {
  mockParams = { code: "g", kind: "album", id: "70" };
  jest.spyOn(api, "group").mockResolvedValue({ ...GROUP, role: null });
  const track = (track_id: number) => ({ track: { track_id, title: `Song ${track_id}`, artist: "Someone", preview_url: null, cover_url: null }, position: track_id, elo_rating: 1000, matches_played: 4, one_in: null, tie_group: null });
  jest.spyOn(api, "groupRanking").mockResolvedValue({ people: [ALICE], nb_people: 3, tracks: [track(2), track(1)] } as never);
  await inApp(<GroupRanking />);
  await waitFor(() => expect(screen.getByRole("button", { name: /^1\. Song 2/ })).toBeOnTheScreen());
  expect(screen.getByRole("button", { name: "Rank it too" })).toBeOnTheScreen();
});

test("in French, a group counts its members and says what leaving means", async () => {
  speak("fr", FRENCH);
  jest.spyOn(api, "group").mockResolvedValue({ ...GROUP, name: "Amis", nb_people: 4 });
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  await inApp(<Group />);
  expect(await screen.findByText("4 membres")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "An album, par 2 membres" })).toBeOnTheScreen();
  expect(screen.getByText("Toi, responsable")).toBeOnTheScreen();
  expect(screen.getByText("Et 1 autre")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("menuitem", { name: "Quitter" }));
  expect(alert.mock.calls[0]!.slice(0, 2)).toEqual(["Quitter Amis\u202f?", expect.stringMatching(/Le plus ancien membre deviendra responsable\.$/)]);
});
