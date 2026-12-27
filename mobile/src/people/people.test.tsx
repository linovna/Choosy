import { api, session, type FriendTaste, type Friends, type Person, type Profile } from "@choosy/shared/api";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";
import AllFriends from "@/app/friends";
import PersonPage from "@/app/person/[code]/index";
import { queries } from "@/device/queries";
import { People } from "@/pages/people";
import { inApp } from "@/test/in-app";

jest.mock("@/design/menu", () => ({ Menu: require("@/test/no-native").OpenMenu }));
jest.mock("@/records/record", () => ({ Record: () => null }));
jest.mock("@/records/skins", () => ({ Fan: () => null, useTheirSkins: () => undefined }));
jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));
jest.mock("@/people/tint", () => ({ useTint: () => "#123456" }));
jest.mock("@/device/player", () => ({ player: { toggle: jest.fn() }, usePlayingTrackId: () => null, usePreviewStatus: () => "idle", useSound: jest.fn() }));
jest.mock("@/device/feel", () => ({ feel: { touch: jest.fn() } }));
const mockRouter = { canGoBack: () => true, back: jest.fn(), push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => ({ code: "bob" }) }));

const person = (user_id: number, username: string) => ({ user_id, username, code: username.toLowerCase(), avatar_url: null, avatar_design: null, record_skin: null }) as Person;
const [ALICE, BOB, PAOLA] = [person(1, "Alice"), person(2, "Bob"), person(3, "Paola")];
const taste = (user_id: number, compatibility: number, both_love: string) =>
  ({ user_id, compatibility, friends_since: "2026-01-01T00:00:00Z", nb_in_common: 1, records: { gold: 0, platinum: 0, diamond: 0 }, best_record: null, both_love, divides: null }) as FriendTaste;
const compared = (track_id: number, title: string, my_place: number, their_place: number) => ({ track: { track_id, title, artist: "Someone", preview_url: null, cover_url: null }, my_place, their_place });
const PROFILE = {
  user: BOB, hidden: false, relation: "friends", mutual_friends: [], favourites: [], groups: [], skins: [], socials: {}, compatibility: null,
} as unknown as Profile;

let circle: Friends;
beforeEach(() => {
  session.set("a-token");
  jest.clearAllMocks();
  circle = { friends: [BOB], received: [PAOLA], sent: [] } as unknown as Friends;
  jest.spyOn(api, "me").mockResolvedValue({ ...ALICE, is_guest: false } as never);
  jest.spyOn(api, "friends").mockImplementation(async () => circle);
  jest.spyOn(api, "friendTastes").mockResolvedValue([taste(2, 0.74, "Creep")]);
  jest.spyOn(api, "similarPeople").mockResolvedValue([]);
  jest.spyOn(api, "suggestions").mockResolvedValue([]);
  jest.spyOn(api, "inviteNews").mockResolvedValue([]);
  jest.spyOn(api, "asks").mockResolvedValue({ received: [], sent: [] });
  jest.spyOn(api, "groups").mockResolvedValue([]);
  jest.spyOn(api, "playlists").mockResolvedValue([]);
  jest.spyOn(api, "profilePlaylists").mockResolvedValue([]);
  jest.spyOn(api, "tasteMap").mockResolvedValue({ crowd: [], friends: [], landmarks: [], me: null } as never);
});
afterEach(() => queries.clear());

test("my friends say what is worth saying, and a request is answered in place", async () => {
  const accept = jest.spyOn(api, "acceptFriend").mockImplementation(async () => (circle = { friends: [BOB, PAOLA], received: [], sent: [] } as unknown as Friends) as never);
  await inApp(<People />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Bob, You both love Creep, 74% the same taste" })).toBeOnTheScreen());
  await userEvent.press(screen.getByRole("button", { name: "Accept Paola" }));
  expect(accept.mock.calls[0]![0]).toBe(3);
  await waitFor(() => expect(screen.queryByRole("button", { name: "Accept Paola" })).toBeNull());
});

test("without a friend, one thing to do", async () => {
  circle = { friends: [], received: [], sent: [] } as unknown as Friends;
  await inApp(<People />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Challenge a friend" })).toBeOnTheScreen());
  expect(screen.queryByText("My friends")).toBeNull();
});

test("all my friends in the order I choose", async () => {
  circle = { friends: [BOB, PAOLA], received: [], sent: [] } as unknown as Friends;
  jest.spyOn(api, "friendTastes").mockResolvedValue([taste(2, 0.74, "Creep"), taste(3, 0.9, "Lucky")]);
  await inApp(<AllFriends />);
  const names = () => screen.getAllByRole("button", { name: /the same taste$/ }).map((row) => String(row.props.accessibilityLabel).split(",")[0]);
  await waitFor(() => expect(names()).toEqual(["Paola", "Bob"]));
  await userEvent.press(screen.getByRole("menuitem", { name: "Most different" }));
  await waitFor(() => expect(names()).toEqual(["Bob", "Paola"]));
});

test("what divides us comes first when we hardly agree, and the others on demand", async () => {
  const compatibility = { score: 0.2, both_love: [compared(1, "Creep", 1, 1)], disagreements: [compared(2, "Airbag", 9, 1), compared(3, "Lucky", 1, 8)] };
  jest.spyOn(api, "profile").mockResolvedValue({ ...PROFILE, compatibility } as never);
  await inApp(<PersonPage />);
  await waitFor(() => expect(screen.getByText("20%")).toBeOnTheScreen());
  expect(screen.getAllByText(/^You (both love|disagree on)$/).map((title) => title.props.children)).toEqual(["You disagree on", "You both love"]);
  expect(screen.getByRole("button", { name: "Airbag, 9th for you, 1st for Bob" })).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: /^Lucky/ })).toBeNull();
  await userEvent.press(screen.getByRole("button", { name: "More songs" }));
  expect(screen.getByRole("button", { name: "Lucky, 1st for you, 8th for Bob" })).toBeOnTheScreen();
});

test("a friend is asked for the album I ranked best among those they do not rank", async () => {
  const album = (playlist_id: number, more: object) => ({ playlist_id, deezer_id: playlist_id, kind: "album", role: "owner", title: `Album ${playlist_id}`, placement_progress: 1, nb_rounds: 5, nb_comparisons: 40, picture_med: null, ...more });
  jest.spyOn(api, "profile").mockResolvedValue(PROFILE as never);
  jest.spyOn(api, "playlists").mockResolvedValue([album(1, { nb_rounds: 20 }), album(2, {}), album(3, { nb_rounds: 9 }), album(4, { placement_progress: 0.1, nb_rounds: 0 })] as never);
  jest.spyOn(api, "profilePlaylists").mockResolvedValue([album(1, {})] as never);
  const ask = jest.spyOn(api, "askToRank").mockResolvedValue({ received: [], sent: [{ user_id: 2, playlist_id: 3 }] });
  await inApp(<PersonPage />);
  await userEvent.press(await screen.findByRole("button", { name: "Ask Bob to rank Album 3" }));
  expect(ask).toHaveBeenCalledWith(3, 2);
  expect(await screen.findByRole("button", { name: "Take back what you asked Bob" })).toBeOnTheScreen();
});

test("what a person went the furthest on is mine to rank too, friend or not", async () => {
  circle = { friends: [], received: [], sent: [] } as unknown as Friends;
  const theirs = { playlist_id: 7, deezer_id: 70, kind: "album", title: "Illmatic", placement_progress: 1, nb_rounds: 5, nb_comparisons: 40, picture_med: null };
  jest.spyOn(api, "profile").mockResolvedValue({ ...PROFILE, relation: "none" } as never);
  jest.spyOn(api, "profilePlaylists").mockImplementation(async (_, kind) => (kind === "album" ? [theirs] : []) as never);
  const bring = jest.spyOn(api, "importPlaylist").mockResolvedValue({ status: "imported", playlist: { ...theirs, playlist_id: 9 }, skipped: [] } as never);
  await inApp(<PersonPage />);
  expect(await screen.findByText("Do you hear the same thing?")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "Rank Illmatic too" }));
  expect(bring).toHaveBeenCalled();
  await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/duel/[id]", params: { id: 9 } }));
});

test("a private profile can only be asked", async () => {
  circle = { friends: [], received: [], sent: [] } as unknown as Friends;
  jest.spyOn(api, "profile").mockResolvedValue({ user: BOB, hidden: true, relation: "none" } as never);
  const add = jest.spyOn(api, "addFriend").mockResolvedValue(undefined as never);
  await inApp(<PersonPage />);
  await waitFor(() => expect(screen.getByText("Private profile")).toBeOnTheScreen());
  await userEvent.press(await screen.findByRole("button", { name: "Add Bob" }));
  expect(add.mock.calls[0]![0]).toBe("bob");
});

test("blocking someone asks first", async () => {
  jest.spyOn(api, "profile").mockResolvedValue(PROFILE as never);
  const block = jest.spyOn(api, "block").mockResolvedValue(undefined as never);
  const asked = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  await inApp(<PersonPage />);
  await userEvent.press(await screen.findByRole("menuitem", { name: "Block" }));
  expect(block).not.toHaveBeenCalled();
  await act(async () => asked.mock.calls[0]![2]!.find(({ text }) => text === "Block")!.onPress!());
  await waitFor(() => expect(block.mock.calls[0]![0]).toBe("bob"));
});

test("their groups are on their page", async () => {
  const group = { code: "g", name: "Flatmates", is_open: true, music: null, people: [BOB], nb_people: 4 };
  jest.spyOn(api, "profile").mockResolvedValue({ ...PROFILE, groups: [group] } as never);
  await inApp(<PersonPage />);
  await userEvent.press(await screen.findByRole("button", { name: /^Flatmates/ }));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/group/[code]", params: { code: "g" } });
});
