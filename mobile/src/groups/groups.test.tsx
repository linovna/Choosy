import { api, session, type GroupPage } from "@choosy/shared/api";
import { FRENCH } from "@choosy/shared/fr/french";
import { speak } from "@choosy/shared/i18n";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { Alert, Share } from "react-native";
import JoinGroup from "@/app/g/[code]";
import InviteToGroup from "@/app/group/[code]/invite";
import Propose from "@/app/group/[code]/propose";
import GroupRankings from "@/app/group/[code]/rankings";
import NewGroup from "@/app/group/new";
import Groups from "@/app/groups";
import Group from "@/app/group/[code]/index";
import GroupRanking from "@/app/group/[code]/[kind]/[id]";
import { queries } from "@/device/queries";
import { InvitedCard } from "@/groups/invited";
import { inApp } from "@/test/in-app";

jest.mock("@/design/menu", () => ({ Menu: require("@/test/no-native").OpenMenu }));
jest.mock("@/records/record", () => ({ Record: () => null }));
jest.mock("@/ranking/over-time", () => ({ FIVE: [], OverTime: () => null }));
jest.mock("@/ranking/track-by-track", () => ({ TrackByTrack: () => null }));
jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));
jest.mock("@/device/player", () => ({ player: { toggle: jest.fn(), stop: jest.fn(), subscribe: () => () => undefined, onEnded: () => () => undefined }, usePlayingTrackId: () => null, usePreviewStatus: () => "idle", useSound: jest.fn() }));
jest.mock("@/device/feel", () => ({ feel: { touch: jest.fn() } }));
const mockRouter = { canGoBack: () => true, back: jest.fn(), push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({ useIsFocused: () => true, useRouter: () => mockRouter, useLocalSearchParams: () => mockParams, Redirect: () => null }));

const person = (user_id: number, username: string) => ({ user_id, username, code: username.toLowerCase(), avatar_design: null, record_skin: null });
const ALICE = person(1, "Alice");
const member = (user_id: number, username: string, more = {}) => ({ ...person(user_id, username), is_manager: false, is_guest: false, ...more });
const ALBUM = { kind: "album", deezer_id: 70, title: "An album", artist: "Someone", picture_med: null, picture_big: null };
const GROUP = {
  code: "g", name: "Flatmates", is_open: true, is_full: false, role: "manager", nb_people: 3, people: [ALICE],
  members: [member(1, "Alice", { is_manager: true }), member(2, "Bob"), member(3, "Guest", { is_guest: true })],
  rankings: [{ ...ALBUM, nb_people: 2, is_ranked: true }],
  proposed: [],
  waiting: [],
} as unknown as GroupPage;
const ZOE = person(4, "Zoé");
const TOM = person(5, "Tom");
const befriend = (...friends: object[]) => {
  jest.spyOn(api, "friends").mockResolvedValue({ friends, received: [], sent: [] } as never);
  jest.spyOn(api, "friendTastes").mockResolvedValue([]);
  jest.spyOn(api, "inviteNews").mockResolvedValue([]);
};
const toMembers = async (name = "Members") => userEvent.press(await screen.findByRole("tab", { name }));
const PODIUM = { kind: "album", deezer_id: 70, tracks: ["First", "Second", "Third"].map((title, i) => ({ track_id: i, title })), people: [ALICE] };
const yes = async (alert: jest.SpyInstance, answer: string) => act(async () => alert.mock.calls.at(-1)![2]!.find(({ text }: { text: string }) => text === answer)!.onPress!());

beforeEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
  mockParams = { code: "g" };
  session.set("a-token");
  jest.spyOn(api, "me").mockResolvedValue({ ...ALICE, is_guest: false } as never);
  jest.spyOn(api, "playlists").mockResolvedValue([]);
  jest.spyOn(api, "groups").mockResolvedValue([]);
  befriend();
  jest.spyOn(api, "groupPodiums").mockResolvedValue([PODIUM] as never);
  jest.spyOn(api, "groupsAbout").mockResolvedValue([]);
  jest.spyOn(api, "friendRankings").mockResolvedValue([]);
  jest.spyOn(api, "together").mockResolvedValue({ people: [], tracks: [] } as never);
  jest.spyOn(api, "album").mockRejectedValue(new Error("Nobody ranked it"));
});
afterEach(() => {
  speak("en");
  queries.clear();
});

test("its page shows a few rankings, and leads to all of them", async () => {
  jest.spyOn(api, "group").mockResolvedValue({ ...GROUP, rankings: [1, 2, 3, 4, 5, 70].map((id) => ({ ...GROUP.rankings[0]!, deezer_id: id, title: `Album ${id}` })) });
  const { unmount } = await inApp(<Group />);
  expect(await screen.findByText("Album 5")).toBeOnTheScreen();
  expect(screen.queryByText("Album 70")).toBeNull();
  await userEvent.press(screen.getByRole("button", { name: "Rankings, See all 6" }));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/group/[code]/rankings", params: { code: "g" } });
  await unmount();
  await inApp(<GroupRankings />);
  expect(await screen.findByText("Album 70")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "Show as a list" }));
  expect(await screen.findByRole("button", { name: "Album 70, 1. First, 2 members" })).toBeOnTheScreen();
});

test("a manager invites, removes someone and ends it", async () => {
  jest.spyOn(api, "group").mockResolvedValue(GROUP);
  const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction", activityType: undefined });
  const remove = jest.spyOn(api, "removeMember").mockResolvedValue({ ...GROUP, nb_people: 2, members: GROUP.members.filter(({ user_id }) => user_id !== 2) });
  const end = jest.spyOn(api, "endGroup").mockResolvedValue(null);
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  await inApp(<Group />);
  expect(await screen.findByRole("button", { name: /^Propose an album/ })).toBeOnTheScreen();
  await userEvent.press(await screen.findByRole("button", { name: "An album, 1. First, 2. Second, 3. Third, 2 members" }));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/group/[code]/[kind]/[id]", params: { code: "g", kind: "album", id: 70 } });
  expect(screen.queryByRole("button", { name: "Invite" })).toBeNull();
  await toMembers();
  // Without a friend to choose, it is the link at once.
  await userEvent.press(await screen.findByRole("button", { name: "Invite a friend" }));
  expect(share).toHaveBeenCalledWith({ url: expect.stringContaining("/g/g") }, expect.anything());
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
  await toMembers();
  expect(await screen.findByText("You, manager")).toBeOnTheScreen();
  expect(screen.queryByRole("menuitem", { name: "Stop managing" })).toBeNull();
  // Not for a guest: only Bob has an account.
  await userEvent.press(screen.getByRole("menuitem", { name: "Make manager" }));
  await waitFor(() => expect(screen.getByRole("menuitem", { name: "Stop managing" })).toBeOnTheScreen());
  expect(name).toHaveBeenCalledWith("g", 2, true);
});

test("anyone looks at an open group, and joins it", async () => {
  jest.spyOn(api, "group").mockResolvedValue({ ...GROUP, role: null });
  const join = jest.spyOn(api, "joinGroup").mockResolvedValue({ ...GROUP, role: "member" });
  await inApp(<Group />);
  await userEvent.press(await screen.findByRole("button", { name: "Join" }));
  await toMembers();
  await waitFor(() => expect(screen.getByRole("button", { name: "Invite a friend" })).toBeOnTheScreen());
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
  jest.spyOn(api, "groups").mockResolvedValue(Array.from({ length: 9 }, (_, i) => ({ ...GROUP, code: `g${i}`, name: `Group ${i}`, covers: [], to_rank: [] })));
  await inApp(<Groups />);
  await userEvent.press(await screen.findByRole("button", { name: /^Group 8/ }));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/group/[code]", params: { code: "g8" } });
});

test("without a friend, a group starts with its name", async () => {
  mockParams = {};
  const create = jest.spyOn(api, "createGroup").mockResolvedValue(GROUP);
  await inApp(<NewGroup />);
  expect(await screen.findByRole("button", { name: "Create the group" })).toBeDisabled();
  await userEvent.type(screen.getByLabelText("Name of the group"), "Flatmates");
  await userEvent.press(screen.getByRole("button", { name: "Create the group" }));
  await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/group/[code]", params: { code: "g" } }));
  expect(create).toHaveBeenCalledWith({ name: "Flatmates", is_open: true, playlist_id: undefined, invite: [] });
});

test("a group starts with its people, then its name", async () => {
  mockParams = {};
  befriend(ZOE, TOM);
  const create = jest.spyOn(api, "createGroup").mockResolvedValue(GROUP);
  await inApp(<NewGroup />);
  await userEvent.press(await screen.findByRole("checkbox", { name: "Zoé" }));
  await userEvent.press(screen.getByRole("checkbox", { name: "Tom" }));
  await userEvent.press(screen.getByRole("button", { name: "Continue" }));
  await userEvent.type(screen.getByLabelText("Name of the group"), "Flatmates");
  await userEvent.press(screen.getByRole("button", { name: "Create and invite Zoé and Tom" }));
  expect(create).toHaveBeenCalledWith(expect.objectContaining({ name: "Flatmates", invite: [4, 5] }));
});

test("friends who are not in the group are invited, and taken back", async () => {
  befriend(person(2, "Bob"), ZOE, TOM);
  jest.spyOn(api, "group").mockResolvedValue({ ...GROUP, waiting: [{ ...TOM, is_declined: false }] });
  const invite = jest.spyOn(api, "inviteToGroup").mockResolvedValue({ ...GROUP, waiting: [{ ...TOM, is_declined: true }, { ...ZOE, is_declined: false }] });
  await inApp(<InviteToGroup />);
  expect(await screen.findByRole("checkbox", { name: "Tom, Invited" })).toBeDisabled();
  expect(screen.queryByRole("checkbox", { name: "Bob" })).toBeNull();
  await userEvent.press(screen.getByRole("checkbox", { name: "Zoé" }));
  await userEvent.press(screen.getByRole("button", { name: "Invite Zoé" }));
  expect(invite).toHaveBeenCalledWith("g", [4]);
  expect(await screen.findByRole("checkbox", { name: "Zoé, Invited" })).toBeDisabled();
  expect(screen.getByRole("checkbox", { name: "Tom, Declined" })).toBeDisabled();
  await act(async () => queries.clear());
  const back = jest.spyOn(api, "takeBackGroupInvite").mockResolvedValue(GROUP);
  await inApp(<Group />);
  await toMembers();
  await userEvent.press(await screen.findByRole("button", { name: "Take back the invitation of Tom" }));
  expect(back).toHaveBeenCalledWith("g", 5);
});

test("what is proposed is ranked in one touch, and the group is offered more", async () => {
  const mine = { playlist_id: 7, title: "Mine", kind: "album", deezer_id: 71, role: "owner", artist: "Someone", picture_med: null, nb_rounds: 0, placement_progress: 1, nb_comparisons: 9 };
  jest.spyOn(api, "playlists").mockResolvedValue([mine, { ...mine, playlist_id: 8, title: "An album", deezer_id: 70, nb_comparisons: 0 }] as never);
  jest.spyOn(api, "group").mockResolvedValue({ ...GROUP, rankings: [], proposed: [{ ...ALBUM, by: person(2, "Bob"), nb_people: 0, is_ranked: false, can_remove: true }] as never });
  await inApp(<Group />);
  expect(await screen.findByText("Proposed by Bob")).toBeOnTheScreen();
  await userEvent.press(await screen.findByRole("button", { name: "Rank An album" }));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/duel/[id]", params: { id: 8 } });
  await userEvent.press(screen.getByRole("button", { name: "Rank together, Propose an album" }));
  const propose = jest.spyOn(api, "proposeToGroup").mockResolvedValue(GROUP);
  await inApp(<Propose />);
  expect(screen.queryByRole("button", { name: "An album" })).toBeNull();
  await userEvent.press(await screen.findByRole("button", { name: "Mine" }));
  expect(propose).toHaveBeenCalledWith("g", { playlist_id: 7 });
});

test("a new group begins with a cover of mine, and keeps its people on their own side", async () => {
  jest.spyOn(api, "playlists").mockResolvedValue([{ playlist_id: 7, title: "Mine", kind: "album", deezer_id: 71, role: "owner", artist: "Someone", picture_med: null, nb_rounds: 0, placement_progress: 1, nb_comparisons: 9 }] as never);
  const alone = { ...GROUP, nb_people: 1, members: [GROUP.members[0]!], rankings: [], waiting: [{ ...TOM, is_declined: false }] };
  jest.spyOn(api, "group").mockResolvedValue(alone);
  const propose = jest.spyOn(api, "proposeToGroup").mockResolvedValue({ ...alone, proposed: [{ ...ALBUM, title: "Mine", deezer_id: 71, by: ALICE, nb_people: 1, is_ranked: true, can_remove: true }] } as never);
  await inApp(<Group />);
  await userEvent.press(await screen.findByRole("button", { name: "Propose Mine" }));
  expect(propose).toHaveBeenCalledWith("g", { playlist_id: 7 });
  await waitFor(() => expect(screen.getByText("Rank together")).toBeOnTheScreen());
  expect(screen.queryByText("Tom")).toBeNull();
  await toMembers();
  expect(screen.getByText("Tom")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Invite a friend" })).toBeOnTheScreen();
});

test("any album is proposed, once it is searched", async () => {
  jest.spyOn(api, "playlists").mockResolvedValue([]);
  jest.spyOn(api, "group").mockResolvedValue({ ...GROUP, rankings: [], proposed: [] } as never);
  jest.spyOn(api, "searchAlbums").mockResolvedValue([]);
  jest.spyOn(api, "searchDeezer").mockResolvedValue([{ album_id: 77, title: "Discofied", artist: "Someone", picture_med: null, picture_big: null, nb_people: 0, nb_friends: 0 }]);
  const propose = jest.spyOn(api, "proposeToGroup").mockResolvedValue(GROUP);
  await inApp(<Propose />);
  await userEvent.press(await screen.findByRole("button", { name: "Search an album" }));
  await userEvent.type(screen.getByLabelText("Search an album"), "disco");
  await userEvent.press(await screen.findByRole("button", { name: "Discofied" }, { timeout: 3000 }));
  expect(propose).toHaveBeenCalledWith("g", { album_id: 77 });
});

test("an invitation is accepted, or put away", async () => {
  const invited = { sender: ZOE, group: GROUP } as never;
  const join = jest.spyOn(api, "joinGroup").mockResolvedValue(GROUP);
  const away = jest.spyOn(api, "putGroupInviteAway").mockResolvedValue([]);
  await inApp(<InvitedCard invited={invited} />);
  await userEvent.press(screen.getByRole("button", { name: "Decline Flatmates" }));
  expect(away).toHaveBeenCalledWith("g");
  await userEvent.press(screen.getByRole("button", { name: "Join Flatmates" }));
  expect(join).toHaveBeenCalledWith("g");
  await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/group/[code]", params: { code: "g" } }));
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

test("a playlist proposed opens on its songs in order, until two of them rank it", async () => {
  mockParams = { code: "g", kind: "playlist", id: "70" };
  jest.spyOn(api, "group").mockResolvedValue({ ...GROUP, rankings: [], proposed: [{ ...ALBUM, kind: "playlist", by: null, nb_people: 1, is_ranked: false, can_remove: false }] as never });
  jest.spyOn(api, "groupRanking").mockResolvedValue({ people: [], nb_people: 0, tracks: [] });
  const inOrder = jest.spyOn(api, "songsInOrder").mockResolvedValue([2, 1].map((track_id) => ({ track_id, title: `Song ${track_id}`, artist: "Someone", album: "", duration_sec: 0, preview_url: null, cover_url: null })));
  await inApp(<GroupRanking />);
  await waitFor(() => expect(screen.getAllByRole("button", { name: /^Song/ }).map((b) => b.props.accessibilityLabel)).toEqual(["Song 2 Someone", "Song 1 Someone"]));
  expect(inOrder).toHaveBeenCalledWith(70);
  expect(screen.getByText("The songs are in the order of the playlist")).toBeOnTheScreen();
});

test("in French, a group counts its members and says what leaving means", async () => {
  speak("fr", FRENCH);
  jest.spyOn(api, "group").mockResolvedValue({ ...GROUP, name: "Amis", nb_people: 4 });
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  await inApp(<Group />);
  expect(await screen.findByText("4 membres")).toBeOnTheScreen();
  expect(await screen.findByRole("button", { name: /^An album, 1\. First.*2 membres$/ })).toBeOnTheScreen();
  await toMembers("Membres");
  expect(screen.getByText("Moi, responsable")).toBeOnTheScreen();
  expect(screen.getByText("Et 1 autre")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("menuitem", { name: "Quitter" }));
  expect(alert.mock.calls[0]!.slice(0, 2)).toEqual(["Quitter Amis\u202f?", expect.stringMatching(/Le plus ancien membre deviendra responsable\.$/)]);
});
