import { api, session, type DividingDuel, type FriendActivity, type HomeToday, type LovedSong, type Playlist } from "@choosy/shared/api";
import { ownDay } from "@choosy/shared/daily";
import { FIRST_ALBUMS } from "@choosy/shared/first-albums";
import { finalQuery } from "@choosy/shared/queries";
import { duelsLeft } from "@choosy/shared/ranking";
import { mondayOf } from "@choosy/shared/weekly-album";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { Undoing } from "@/design/undone";
import { outbox } from "@/device/outbox";
import { player } from "@/device/player";
import { inApp, testClient } from "@/test/in-app";
import { came, willCome } from "@/music/coming";
import { Home } from "@/pages/home";

jest.mock("@/records/record", () => ({ Record: () => null }));
jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));
jest.mock("@/duel/deck", () => ({ Deck: () => null }));
jest.mock("@/duel/picture", () => ({ cornerOf: () => 18 }));
jest.mock("@/duel/covers", () => ({ coverImage: async () => null }));
jest.mock("@/device/player", () => ({ player: { stop: jest.fn(), toggle: jest.fn(), prepareLast: jest.fn(), subscribe: () => () => undefined, getPlayingTrackId: () => null }, useSound: jest.fn(), usePreview: () => ({ status: "idle", progress: 0 }) }));
jest.mock("@/device/deezer-preview", () => ({ previewFromDeezer: async () => null }));
const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }), useIsFocused: () => true }));
jest.mock("@/design/held", () => ({
  Held: ({ children, choices, title }: { children: unknown; choices: object[]; title?: string }) => {
    const React = require("react");
    return React.createElement(require("@/test/no-native").OpenMenu, { label: title ?? "", choices }, children);
  },
}));

const lina = { user_id: 2, username: "Lina", avatar_design: null, code: "lina", record_skin: null };
const album = (playlist_id: number, over: Partial<Playlist> = {}) =>
  ({ playlist_id, deezer_id: playlist_id, kind: "album", title: `Album ${playlist_id}`, artist: "Someone", role: "owner", nb_tracks: 10, nb_comparisons: 0, placement_progress: 0, nb_rounds: 0, record_progress: 0, last_duel_at: null, picture_med: null, picture_big: null, ...over }) as unknown as Playlist;

const NOTHING_TODAY: HomeToday = { duel: null, song: null, day_song: null, group: null };

beforeEach(() => {
  session.set("a-token");
  mockPush.mockReset();
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, username: "Me", is_guest: false } as never);
  jest.spyOn(api, "toRank").mockResolvedValue({ to_start: [], albums: [], mixes: [] });
  jest.spyOn(api, "nextMatchup").mockReturnValue(new Promise(() => undefined));
  jest.spyOn(api, "friendRankings").mockResolvedValue([{ ...lina, playlist_id: 9, nb_comparisons: 30, placement_progress: 1 } as never]);
  jest.spyOn(api, "putAway").mockResolvedValue([]);
  jest.spyOn(api, "friendActivity").mockReset().mockResolvedValue([]);
  jest.spyOn(api, "clearestFavourite").mockResolvedValue(null);
  jest.spyOn(api, "homeToday").mockReset().mockResolvedValue(NOTHING_TODAY);
  jest.spyOn(api, "weeks").mockResolvedValue([{ day: mondayOf(new Date()).toLocaleDateString("sv"), deezer_id: 700, title: "Weekly", artist: "Someone known", album_id: 700, album: "Weekly", cover_url: null }]);
  jest.spyOn(api, "daily").mockReset().mockResolvedValue({ day: ownDay(), goal: 10, duels: 6, streak: 3, longest: 5, has_rest: true, week: [] });
  jest.spyOn(api, "moreFromArtist").mockReset().mockResolvedValue(null);
});

test("what is under way comes first, and what friends ranked leads to theirs next to mine", async () => {
  const near = album(2, { nb_comparisons: 40, placement_progress: 0.9 });
  jest.spyOn(api, "playlists").mockResolvedValue([album(1, { nb_comparisons: 5, placement_progress: 0.2 }), near]);
  jest.spyOn(api, "friendActivity").mockResolvedValue([{ kind: "album", deezer_id: 1, title: "Album 1", artist: "Someone", picture_med: null, picture_big: null, playlist_id: 9, friends: [lina], nb_friends: 1, compatibility: 0.834 }]);
  await inApp(<Home />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Lina ranked Album 1, 83% alike on it" })).toBeOnTheScreen());
  expect(screen.getByText("Lina · 83% alike on it")).toBeOnTheScreen();
  expect(screen.getByText("Your next duel")).toBeOnTheScreen();
  await waitFor(() => expect(screen.getByText("Ranked by Lina")).toBeOnTheScreen());
  // The closest to its record.
  expect(screen.getByText(`${duelsLeft(near)} duels to gold`)).toBeOnTheScreen();
  const user = userEvent.setup();
  await user.press(screen.getByRole("button", { name: /Lina ranked Album 1/ }));
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/ranking/[id]", params: { id: 1, with: 2 } });
});

test("skins just won are told in one line, to a guest too, which opens where they are", async () => {
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, username: "Guest", is_guest: true, record_skin: null, eyes_skin: null } as never);
  jest.spyOn(api, "playlists").mockResolvedValue([album(1)]);
  const skins = jest.spyOn(api, "skins").mockResolvedValue(["doughnut", "eyes-lava"].map((name) => ({ name, how: null, is_earned: true, is_new: true })));
  await inApp(<Home />);
  await waitFor(() => expect(screen.getByRole("button", { name: "2 new skins" })).toBeOnTheScreen());
  await userEvent.press(screen.getByRole("button", { name: "2 new skins" }));
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/skins", params: { kind: "eyes" } });
  skins.mockRestore();
});

test("the goal of the day waits for the first duel, then moves with the answers", async () => {
  const lists = jest.spyOn(api, "playlists").mockResolvedValue([album(1)]);
  const first = await inApp(<Home />);
  await waitFor(() => expect(screen.getByText("Your first duel")).toBeOnTheScreen());
  expect(api.daily).not.toHaveBeenCalled();
  await first.unmount();
  lists.mockResolvedValue([album(1, { nb_comparisons: 6 })]);
  jest.spyOn(api, "submitResult").mockResolvedValue({ comparison_id: 1 } as never);
  await inApp(<Home />);
  await waitFor(() => expect(screen.getByRole("button", { name: /6 of 10 duels today/ })).toBeOnTheScreen());
  expect(screen.getByText("3 days in a row")).toBeOnTheScreen();
  for (const result of ["S", "A", "B", "D", "A+"] as const) outbox.add({ to: { playlist_id: 1 }, track_a_id: 1, track_b_id: 2, result });
  await waitFor(() => expect(screen.getByText("Done for today")).toBeOnTheScreen());
  expect(screen.getByText("4 days in a row")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: /Done for today/ }));
  expect(mockPush).toHaveBeenCalledWith("/daily");
});

test("someone new only sees what has something to say", async () => {
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, username: "Guest", is_guest: true } as never);
  jest.spyOn(api, "playlists").mockResolvedValue([]);
  await inApp(<Home />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Pick albums" })).toBeOnTheScreen());
  expect(screen.getByText("Album of the week")).toBeOnTheScreen();
  for (const part of ["Your first duel", "Mix", "From your friends", "Your clearest favourite"]) expect(screen.queryByText(part)).toBeNull();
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
  const names = screen.getAllByText(/^(Album \d|Add|Your first duel|Album of the week)$/).map((text) => text.props.children);
  expect(names).toEqual(["Album 1", "Album 2", "Album 3", "Add", "Your first duel", "Album 1", "Album of the week"]);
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

const song = (track_id: number) => ({ track_id, title: `Song ${track_id}`, artist: "Someone", album: "", duration_sec: 200, preview_url: "https://sound", cover_url: null });
const contender = (track_id: number) => ({ track: song(track_id), elo_rating: 800, matches_played: 9 });
const loved: LovedSong = { friend: lina, track: song(21), playlist_id: 90, kind: "album", deezer_id: 50, title: "Album 50" };
const split = (over: Partial<DividingDuel> = {}): HomeToday => ({
  duel: { playlist_id: 1, track_a: contender(11), track_b: contender(12), friends_a: [lina], friends_b: [{ ...lina, user_id: 3, username: "Bob" }], share_a: null, chosen: null, comparison_id: null, ...over },
  song: null,
  day_song: null,
  group: null,
});

test("the duel that divides my friends says who is with me, and can be undone", async () => {
  jest.spyOn(api, "playlists").mockResolvedValue([album(1, { nb_comparisons: 5 })]);
  jest.spyOn(api, "homeToday").mockResolvedValueOnce(split({ chosen: "B", comparison_id: 40 })).mockResolvedValue(split());
  const undo = jest.spyOn(api, "undoResult").mockResolvedValue({ ok: true });
  await inApp(<Home />);
  await waitFor(() => expect(screen.getByText("Your friends are split")).toBeOnTheScreen());
  expect(screen.getByText("You’re with Bob")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "Undo" }));
  await waitFor(() => expect(screen.getByText("Which side are you on?")).toBeOnTheScreen());
  expect(undo).toHaveBeenCalledWith(40);
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
});

test("the favourite of a friend is heard at once, and leaves once put away", async () => {
  jest.spyOn(api, "playlists").mockResolvedValue([album(1)]);
  jest.spyOn(api, "homeToday").mockResolvedValue({ ...NOTHING_TODAY, song: loved });
  jest.spyOn(api, "addPutAway").mockImplementation(async (what) => [what]);
  await inApp(<Home />);
  await waitFor(() => expect(screen.getByText("Lina loves this one")).toBeOnTheScreen());
  await userEvent.press(screen.getByRole("button", { name: "Play Song 21" }));
  expect(player.toggle).toHaveBeenCalledWith(21, "https://sound");
  await userEvent.press(screen.getByRole("button", { name: "See the album" }));
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/album/[id]", params: { id: 50, title: "Album 50", artist: "Someone", cover: undefined } });
  await userEvent.press(screen.getAllByRole("menuitem", { name: "Not interested" })[0]!);
  await waitFor(() => expect(screen.queryByText("Lina loves this one")).toBeNull());
});

test("a final that opens meanwhile does not push what is being read", async () => {
  const closed = { rankings_needed: 1, is_decided: false, is_over: false, progress: 0, finalists: [] };
  const final = jest.spyOn(api, "final").mockResolvedValue(closed);
  jest.spyOn(api, "playlists").mockResolvedValue([album(1, { nb_comparisons: 5 })]);
  const client = testClient();
  await inApp(<Home />, client);
  await waitFor(() => expect(client.getQueryData(finalQuery.queryKey)).toEqual(closed));
  // Known, then told to the page, just after.
  await act(() => new Promise<void>((done) => setTimeout(done, 0)));
  await act(async () => void client.setQueryData(finalQuery.queryKey, { ...closed, rankings_needed: 0, finalists: [{ track: song(21), playlist_id: 1, playlist_title: "Album 1", is_settled: false }] }));
  expect(screen.queryByText("The final")).toBeNull();
  final.mockRestore();
});

test("the albums of an artist show as soon as they are there, without holding back the rest", async () => {
  const albums = [61, 62, 63].map((album_id) => ({ album_id, title: `Album ${album_id}`, artist: "Someone", nb_tracks: 10, picture_med: null, picture_big: null, reason: null }));
  jest.spyOn(api, "playlists").mockResolvedValue([album(1, { nb_comparisons: 5 })]);
  jest.spyOn(api, "homeToday").mockResolvedValue({ ...NOTHING_TODAY, song: loved });
  let give: (found: unknown) => void = () => undefined;
  jest.spyOn(api, "moreFromArtist").mockReturnValue(new Promise((resolve) => (give = resolve)) as never);
  await inApp(<Home />);
  await waitFor(() => expect(screen.getByText(/loves this one/)).toBeOnTheScreen());
  expect(screen.queryByText("More from Someone")).toBeNull();
  await act(async () => give({ artist: "Someone", albums }));
  await waitFor(() => expect(screen.getByText("More from Someone")).toBeOnTheScreen());
});

test("each part shows as soon as it is there, and what comes late takes its best place at the top of the page", async () => {
  jest.spyOn(api, "playlists").mockResolvedValue([album(1, { deezer_id: FIRST_ALBUMS[0]!.id, title: FIRST_ALBUMS[0]!.title, artist: FIRST_ALBUMS[0]!.artist, nb_comparisons: 5 })]);
  jest.spyOn(api, "friendActivity").mockResolvedValue([{ kind: "album", deezer_id: 50, title: "Album 50", artist: "Someone", picture_med: null, picture_big: null, playlist_id: 90, friends: [lina], nb_friends: 1, compatibility: null }]);
  let give: (today: HomeToday) => void = () => undefined;
  jest.spyOn(api, "homeToday").mockReturnValue(new Promise((resolve) => (give = resolve)));
  await inApp(<Home />);
  await waitFor(() => expect(screen.getByText("From your friends")).toBeOnTheScreen());
  expect(screen.getByLabelText("Loading")).toBeOnTheScreen();
  // What must not repeat the others waits for them.
  expect(screen.queryByText("You might like")).toBeNull();
  await act(async () => give({ ...NOTHING_TODAY, song: loved, day_song: { track: song(31), album_id: 60, title: "Discovery", friend: null, friend_place: null, my_place: null, like_title: null, like_place: null } }));
  await waitFor(() => expect(screen.getByText("Song of the day")).toBeOnTheScreen());
  await waitFor(() => expect(player.prepareLast).toHaveBeenCalledWith({ track_id: 31, preview_url: null }));
  expect(screen.queryByLabelText("Loading")).toBeNull();
  // Not read yet: the song of my friend takes the place of the news about the same album.
  expect(screen.getByText("Lina loves this one")).toBeOnTheScreen();
  expect(screen.queryByText("From your friends")).toBeNull();
  expect(screen.getByText("You might like")).toBeOnTheScreen();
});

test("the album of the week says one thing under its name: its artist, who ranked it, or what is left before gold", async () => {
  const ranked = jest.spyOn(api, "friendRankings").mockResolvedValue([]);
  await inApp(<Home />);
  expect(await screen.findByRole("button", { name: "Rank Weekly" })).toBeOnTheScreen();
  expect(await screen.findByText("Someone known")).toBeOnTheScreen();
  ranked.mockResolvedValue([lina, { ...lina, user_id: 3 }] as never);
  await inApp(<Home />);
  expect(await screen.findByText("Ranked by Lina and 1 other")).toBeOnTheScreen();
  const begun = album(7, { deezer_id: 700, nb_comparisons: 5, record_progress: 0.5 });
  jest.spyOn(api, "playlists").mockResolvedValue([begun]);
  await inApp(<Home />);
  await userEvent.press(await screen.findByRole("button", { name: "Keep ranking Weekly" }));
  expect(mockPush).toHaveBeenLastCalledWith({ pathname: "/duel/[id]", params: { id: 7 } });
  expect(screen.queryByText(/^(Someone known|Ranked by .*)$/)).toBeNull();
});
