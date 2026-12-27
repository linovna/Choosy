import { api, session, type FriendActivity, type Playlist } from "@choosy/shared/api";
import { FIRST_ALBUMS } from "@choosy/shared/first-albums";
import { duelsLeft } from "@choosy/shared/ranking";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { Undoing } from "@/design/undone";
import { inApp } from "@/test/in-app";
import { came, willCome } from "@/music/coming";
import { Home } from "@/pages/home";

jest.mock("@/records/record", () => ({ Record: () => null }));
jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));
jest.mock("@/duel/deck", () => ({ Deck: () => null }));
jest.mock("@/duel/picture", () => ({ cornerOf: () => 18 }));
jest.mock("@/duel/covers", () => ({ coverImage: async () => null }));
jest.mock("@/device/player", () => ({ player: { stop: jest.fn(), subscribe: () => () => undefined, getPlayingTrackId: () => null }, useSound: jest.fn() }));
jest.mock("@/device/deezer-preview", () => ({ previewFromDeezer: async () => null }));
const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }), useIsFocused: () => true }));
jest.mock("@/design/held", () => ({
  Held: ({ children, choices, title }: { children: unknown; choices: object[]; title?: string }) => {
    const React = require("react");
    return React.createElement(require("@/test/no-native").OpenMenu, { label: title ?? "", choices }, children);
  },
}));

const lina = { user_id: 2, username: "Lina", avatar_url: null, avatar_design: null, code: "lina", record_skin: null };
const album = (playlist_id: number, over: Partial<Playlist> = {}) =>
  ({ playlist_id, deezer_id: playlist_id, kind: "album", title: `Album ${playlist_id}`, artist: "Someone", role: "owner", nb_tracks: 10, nb_comparisons: 0, placement_progress: 0, nb_rounds: 0, record_progress: 0, last_duel_at: null, picture_med: null, picture_big: null, ...over }) as unknown as Playlist;

beforeEach(() => {
  session.set("a-token");
  mockPush.mockReset();
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, username: "Me", is_guest: false } as never);
  jest.spyOn(api, "toRank").mockResolvedValue({ to_start: [], albums: [] });
  jest.spyOn(api, "nextMatchup").mockReturnValue(new Promise(() => undefined));
  jest.spyOn(api, "friendRankings").mockResolvedValue([{ ...lina, playlist_id: 9, nb_comparisons: 30, placement_progress: 1 } as never]);
  jest.spyOn(api, "putAway").mockResolvedValue([]);
  jest.spyOn(api, "friendActivity").mockReset().mockResolvedValue([]);
  jest.spyOn(api, "clearestFavourite").mockResolvedValue(null);
});

test("what is under way comes first, and what friends ranked leads to theirs next to mine", async () => {
  const near = album(2, { nb_comparisons: 40, placement_progress: 0.9 });
  jest.spyOn(api, "playlists").mockResolvedValue([album(1, { nb_comparisons: 5, placement_progress: 0.2 }), near]);
  jest.spyOn(api, "friendActivity").mockResolvedValue([{ kind: "album", deezer_id: 1, title: "Album 1", artist: "Someone", picture_med: null, picture_big: null, playlist_id: 9, friends: [lina], nb_friends: 1, compatibility: 0.834 }]);
  await inApp(<Home />);
  await waitFor(() => expect(screen.getByText("Lina ranked Album 1")).toBeOnTheScreen());
  expect(screen.getByText("83% alike on it")).toBeOnTheScreen();
  await waitFor(() => expect(screen.getByText("Lina ranked it")).toBeOnTheScreen());
  // The closest to its record.
  expect(screen.getByText(`${duelsLeft(near)} duels to gold`)).toBeOnTheScreen();
  const user = userEvent.setup();
  await user.press(screen.getByRole("button", { name: /Lina ranked Album 1/ }));
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/ranking/[id]", params: { id: 1, with: 2 } });
});

test("someone new only sees what has something to say", async () => {
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, username: "Guest", is_guest: true } as never);
  jest.spyOn(api, "playlists").mockResolvedValue([]);
  await inApp(<Home />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Pick albums" })).toBeOnTheScreen());
  expect(screen.getByText("Album of the week")).toBeOnTheScreen();
  for (const part of ["Your next duel", "Mix", "New from your friends", "Your clearest favourite"]) expect(screen.queryByText(part)).toBeNull();
  expect(api.friendActivity).not.toHaveBeenCalled();
});

test("someone new finds what they picked, the first duel first, while the rest is being added", async () => {
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, username: "Guest", is_guest: true } as never);
  // The server gives the last one added first.
  jest.spyOn(api, "playlists").mockResolvedValue([album(2), album(1)]);
  const pick = { kind: "album", id: 3, title: "Album 3" } as const;
  willCome([pick]);
  await inApp(<Home />);
  await waitFor(() => expect(screen.getByText("Your first duel")).toBeOnTheScreen());
  const names = screen.getAllByText(/^(Album \d|Your first duel|Album of the week)$/).map((text) => text.props.children);
  expect(names).toEqual(["Album 1", "Album 2", "Album 3", "Your first duel", "Album 1", "Album of the week"]);
  expect(screen.getByLabelText("Album 3, being added")).toBeOnTheScreen();
  expect(screen.queryByLabelText(/^Your mix/)).toBeNull();
  await act(async () => came(pick));
  expect(screen.queryByText("Album 3")).toBeNull();
});

test("what friends ranked and I do not is there too, says that it is new, and can be put away", async () => {
  const news = (deezer_id: number, over = {}) => ({ kind: "album", deezer_id, title: `Album ${deezer_id}`, artist: "Someone", picture_med: null, picture_big: null, playlist_id: 90 + deezer_id, friends: [lina], nb_friends: 1, compatibility: null, ...over }) as FriendActivity;
  // Nothing begun: discovering does not wait for a first duel.
  jest.spyOn(api, "playlists").mockResolvedValue([album(1)]);
  jest.spyOn(api, "friendActivity").mockResolvedValue([news(5), news(1), news(6, { nb_friends: 3 }), news(7)]);
  const add = jest.spyOn(api, "addPutAway").mockImplementation(async (what) => [what]);
  const back = jest.spyOn(api, "removePutAway").mockResolvedValue([]);
  await inApp(<><Home /><Undoing /></>);
  await waitFor(() => expect(screen.getByRole("button", { name: "New to you, Album 5. Lina ranked it" })).toBeOnTheScreen());
  expect(screen.getByRole("button", { name: "New to you, Album 6. 3 friends ranked it" })).toBeOnTheScreen();
  // On mine, as before.
  expect(screen.getByRole("button", { name: /^Lina ranked Album 1/ })).toBeOnTheScreen();
  expect(screen.queryByText("Album 7")).toBeNull();
  await userEvent.press(screen.getAllByRole("menuitem", { name: "Not interested" })[0]!);
  // The next one takes its place, until I change my mind.
  await waitFor(() => expect(screen.getByRole("button", { name: /Album 7/ })).toBeOnTheScreen());
  expect(screen.queryByText("Album 5")).toBeNull();
  expect(add.mock.calls[0]![0]).toEqual({ kind: "album", target_id: 5, friend_id: 0 });
  await userEvent.press(screen.getByRole("button", { name: "Undo" }));
  await waitFor(() => expect(screen.getByRole("button", { name: /Album 5/ })).toBeOnTheScreen());
  expect(back).toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
});

test("an album that I put away is no longer among those I might like, whoever found it", async () => {
  jest.spyOn(api, "playlists").mockResolvedValue([album(1, { deezer_id: FIRST_ALBUMS[0]!.id, title: FIRST_ALBUMS[0]!.title, artist: FIRST_ALBUMS[0]!.artist, nb_comparisons: 5 })]);
  jest.spyOn(api, "addPutAway").mockImplementation(async (what) => [what]);
  await inApp(<Home />);
  await waitFor(() => expect(screen.getByText("You might like")).toBeOnTheScreen());
  const names = () => screen.getAllByLabelText(/, /, { exact: false }).map((one) => String(one.props.accessibilityLabel)).filter((name) => FIRST_ALBUMS.some((a) => name === `${a.title}, ${a.artist}`));
  const [first] = names();
  await userEvent.press(screen.getAllByRole("menuitem", { name: "Not interested" })[0]!);
  await waitFor(() => expect(names()).not.toContain(first));
  expect(names().length).toBeGreaterThan(2);
});
