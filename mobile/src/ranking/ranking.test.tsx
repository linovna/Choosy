import { api, session, type Playlist, type RankedTrack } from "@choosy/shared/api";
import { FRENCH } from "@choosy/shared/fr/french";
import { speak } from "@choosy/shared/i18n";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import kept from "expo-sqlite/kv-store";
import { Alert, Linking, Share } from "react-native";
import { inApp } from "@/test/in-app";
import { showNumbers } from "@/device/numbers";
import Ranking from "@/app/ranking/[id]/index";
import Export from "@/app/ranking/[id]/export";
import Song from "@/app/ranking/[id]/song";
import WhoseRanking from "@/app/ranking/whose";
import { whoseListed } from "@/ranking/whose-list";

jest.mock("@/design/menu", () => ({ Menu: require("@/test/no-native").OpenMenu }));
jest.mock("@/records/record", () => ({ Record: () => null }));
// A finger on the drawing is told by hand.
const mockChart: { onStop?: (at: number) => void; onToday?: () => void; at?: number | null } = {};
jest.mock("@/ranking/over-time", () => ({ FIVE: [], OverTime: (props: object) => { Object.assign(mockChart, props); return null; } }));
jest.mock("@/ranking/track-by-track", () => ({ TrackByTrack: (props: object) => { Object.assign(mockChart, props); return null; } }));
jest.mock("@/device/player", () => ({ player: { toggle: jest.fn(), subscribe: () => () => undefined, onEnded: () => () => undefined }, usePlayingTrackId: () => null, usePreviewStatus: () => "idle", useSound: jest.fn() }));
const mockCopied = jest.fn<Promise<boolean>, [string]>(async () => true);
jest.mock("expo-clipboard", () => ({ setStringAsync: (text: string) => mockCopied(text) }));
const mockWritten = jest.fn<void, [string]>();
jest.mock("expo-file-system", () => ({
  Paths: { cache: "file:///cache" },
  Directory: class { create() {} },
  File: class {
    uri: string;
    constructor(_folder: unknown, name: string) { this.uri = `file:///cache/${name}`; }
    create() {}
    write(text: string) { mockWritten(text); }
  },
}));
jest.mock("@/device/feel", () => ({ feel: { touch: jest.fn() } }));
const mockRouter = { canGoBack: () => true, back: jest.fn(), push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() };
jest.mock("expo-router", () => ({ Redirect: () => null, useIsFocused: () => true, useRouter: () => mockRouter, useLocalSearchParams: () => ({ id: "7", track: "2" }) }));

const song = (track_id: number, matches_played: number, more = {}) =>
  ({ track: { track_id, title: `Song ${track_id}`, artist: "Someone", album: "An album", preview_url: null, cover_url: null }, position: track_id, elo_rating: 1000 - track_id, matches_played, wins: 2, draws: 0, tie_group: null, one_in: null, ...more }) as unknown as RankedTrack;
const ALBUM = {
  playlist_id: 7, deezer_id: 70, title: "An album", artist: "Someone", kind: "album", role: "owner", nb_tracks: 3, nb_comparisons: 4, placement_progress: 0.4, nb_rounds: 0, record_progress: 0.4, picture_med: null, picture_big: null,
} as unknown as Playlist;

const show = async (playlist: Partial<Playlist>, tracks: RankedTrack[], what = <Ranking />) => {
  jest.spyOn(api, "playlist").mockResolvedValue({ ...ALBUM, ...playlist });
  jest.spyOn(api, "playlistTracks").mockResolvedValue(tracks);
  await inApp(what);
};
beforeEach(() => {
  session.set("a-token");
  jest.clearAllMocks();
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: false, user_id: 1, username: "Alice" } as never);
  jest.spyOn(api, "playlists").mockResolvedValue([]);
  jest.spyOn(api, "friendRankings").mockResolvedValue([]);
  jest.spyOn(api, "together").mockResolvedValue({ people: [], tracks: [] } as never);
  jest.spyOn(api, "album").mockRejectedValue(new Error("Nobody ranked it"));
  jest.spyOn(api, "inviteNews").mockResolvedValue([]);
  jest.spyOn(api, "groupsAbout").mockResolvedValue([]);
});

test("the songs in my order, those without a duel at the end, and the duels one touch away", async () => {
  await show({}, [song(3, 3, { one_in: 40 }), song(1, 3), song(2, 0)]);
  await waitFor(() => expect(screen.getByRole("button", { name: "1. Song 3 Far ahead of the others" })).toBeOnTheScreen());
  expect(screen.getByRole("button", { name: "2. Song 1" })).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Song 2 Not in a duel yet" })).toBeOnTheScreen();
  expect(screen.getByText("–")).toBeOnTheScreen();
  expect(screen.queryByText("Not in a duel yet")).toBeNull();
  await userEvent.press(screen.getByRole("button", { name: "Keep ranking" }));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/duel/[id]", params: { id: 7 } });
});

test("a ranking is archived from its menu, and comes back the same way", async () => {
  const update = jest.spyOn(api, "updatePlaylist").mockImplementation(async (_, change) => ({ ...ALBUM, ...change }) as Playlist);
  await show({}, [song(1, 3)]);
  await userEvent.press(await screen.findByRole("menuitem", { name: "Archive" }));
  expect(update).toHaveBeenCalledWith(7, { is_archived: true });
  await userEvent.press(await screen.findByRole("menuitem", { name: "Take out of the archive" }));
  expect(update).toHaveBeenLastCalledWith(7, { is_archived: false });
});

test("Deezer is one touch away, and counted; a bubble says it once", async () => {
  jest.useFakeTimers();
  const opened = jest.spyOn(Linking, "openURL").mockResolvedValue();
  const counted = jest.spyOn(api, "openedDeezer").mockResolvedValue(null);
  await show({ nb_people: 277 }, [song(1, 3)]);
  const link = await screen.findByRole("button", { name: "Listen on Deezer" });
  await act(async () => void jest.advanceTimersByTime(1000));
  expect(screen.getByText(/^Want to hear the whole/)).toBeOnTheScreen();
  // One bubble at a time.
  expect(screen.queryByText("277 people rank this album")).toBeNull();
  jest.useRealTimers();
  await userEvent.press(link);
  expect(opened).toHaveBeenCalledWith("https://www.deezer.com/album/70");
  expect(counted).toHaveBeenCalledWith("album");
  expect(kept.getItemSync("listen-told")).toBe("yes");
});

test("an order that has only begun says that it is a sketch, and no bubble covers it", async () => {
  jest.useFakeTimers();
  kept.setItemSync("listen-told", "yes");
  await show({ nb_people: 277 }, [song(1, 3)]);
  expect(await screen.findByText("Only a first sketch")).toBeOnTheScreen();
  await act(async () => void jest.advanceTimersByTime(1000));
  expect(screen.queryByText("277 people rank this album")).toBeNull();
  jest.useRealTimers();
});

test("how many people rank it is said in words once, then on a touch", async () => {
  jest.useFakeTimers();
  kept.setItemSync("listen-told", "yes");
  await show({ nb_people: 277, placement_progress: 1, nb_rounds: 30, record_progress: 1 }, [song(1, 3)]);
  const count = await screen.findByLabelText("277 people rank this album");
  await act(async () => void jest.advanceTimersByTime(1000));
  expect(screen.getByText("277 people rank this album")).toBeOnTheScreen();
  expect(kept.getItemSync("people-told")).toBe("yes");
  await act(async () => void jest.advanceTimersByTime(8000));
  expect(screen.queryByText("277 people rank this album")).toBeNull();
  jest.useRealTimers();
  await userEvent.press(count);
  expect(screen.getByText("277 people rank this album")).toBeOnTheScreen();
});

test("I alone am not a number of people", async () => {
  await show({ nb_people: 1 }, [song(1, 3)]);
  await waitFor(() => expect(screen.getByRole("button", { name: "1. Song 1" })).toBeOnTheScreen());
  expect(screen.queryByLabelText(/rank this album/)).toBeNull();
});

test("a group has its place among the rankings, and leads to its page", async () => {
  jest.spyOn(api, "groupsAbout").mockResolvedValue([{ code: "g", name: "Flatmates", is_open: true, music: null, people: [CHLOE], nb_people: 4 }] as never);
  jest.spyOn(api, "groupRanking").mockResolvedValue({ people: [CHLOE], nb_people: 4, tracks: [song(3, 4), song(1, 4)] } as never);
  await show({}, [song(1, 3), song(3, 3)]);
  await userEvent.press(await screen.findByRole("button", { name: "Flatmates" }));
  await waitFor(() => expect(screen.getByRole("button", { name: /^1\. Song 3/ })).toBeOnTheScreen());
  await userEvent.press(screen.getByRole("button", { name: "See the group Flatmates" }));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/group/[code]", params: { code: "g" } });
});

test("the ratings are only there for who asks for them", async () => {
  await show({}, [song(3, 3), song(1, 3), song(2, 0)]);
  await waitFor(() => expect(screen.getByRole("button", { name: "1. Song 3" })).toBeOnTheScreen());
  expect(screen.queryByText("997")).toBeNull();
  await act(async () => showNumbers(true));
  expect(screen.getByText("997")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "2. Song 1 Rating: 999" })).toBeOnTheScreen();
  // Without a duel, it means nothing.
  expect(screen.queryByText("998")).toBeNull();
  await act(async () => showNumbers(false));
});

test("a moment of the past stays once touched, until one comes back to today", async () => {
  jest.spyOn(api, "history").mockResolvedValue({ duels: [1, 2, 3], dates: [], ratings: { 1: [990, 1010, 990], 3: [1010, 990, 1010] } } as never);
  await show({}, [song(3, 3), song(1, 3)]);
  await waitFor(() => expect(screen.getByRole("button", { name: "1. Song 3" })).toBeOnTheScreen());
  await userEvent.press(await screen.findByRole("button", { name: "Show the chart" }));
  await act(async () => mockChart.onStop!(1));
  expect(screen.getByText("After 2 duels")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: /^1\. Song 1/ })).toBeOnTheScreen();
  expect(mockChart.at).toBe(1);
  await act(async () => mockChart.onToday!());
  expect(screen.queryByText("After 2 duels")).toBeNull();
  expect(screen.getByRole("button", { name: /^1\. Song 3/ })).toBeOnTheScreen();
});

test("the ring says how far the next record is", async () => {
  await show({}, [song(3, 3), song(1, 3)]);
  await userEvent.press(await screen.findByHintText("Says how far the next record is"));
  expect(screen.getByText(/^40% of the way to gold, \d+ duels left$/)).toBeOnTheScreen();
});

test("the name of the artist opens all their albums", async () => {
  await show({}, [song(3, 3)]);
  await userEvent.press(await screen.findByHintText("See all their albums"));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/artist", params: { name: "Someone" } });
});

test("a ranking leaves as a file, in its order", async () => {
  const shared = jest.spyOn(Share, "share").mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
  await show({}, [song(3, 3), song(2, 0), song(1, 3)], <Export />);
  await userEvent.press(await screen.findByRole("button", { name: "Copy the list as text" }));
  expect(mockCopied).toHaveBeenCalledWith("Someone - Song 3\nSomeone - Song 1\nSomeone - Song 2");
  await userEvent.press(screen.getByRole("button", { name: "Save the file" }));
  expect(shared).toHaveBeenCalledWith({ url: "file:///cache/An album.csv" });
  expect(mockWritten.mock.calls[0]![0].split("\r\n")[1]).toMatch(/^"Song 3","Someone"/);
});

test("before the first duel, no place is given", async () => {
  await show({ nb_comparisons: 0 }, [song(1, 0), song(2, 0)]);
  await waitFor(() => expect(screen.getByText("Not ranked yet")).toBeOnTheScreen());
  expect(await screen.findByRole("button", { name: "Song 1" })).toBeOnTheScreen();
  expect(screen.queryByText("–")).toBeNull();
  expect(screen.getByRole("button", { name: "Rank it" })).toBeOnTheScreen();
  expect(screen.queryByRole("menuitem", { name: "Start over" })).toBeNull();
});

test("the menu invites people to rank it too, before anything else", async () => {
  await show({ nb_comparisons: 0 }, [song(1, 0), song(2, 0)]);
  await waitFor(() => expect(screen.getAllByRole("menuitem")[0]).toHaveAccessibleName("Get people to rank it"));
  await userEvent.press(screen.getByRole("menuitem", { name: "Get people to rank it" }));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/ranking/[id]/invite", params: { id: 7 } });
});

test("starting over asks first, then opens the new ranking", async () => {
  const start = jest.spyOn(api, "importPlaylist").mockResolvedValue({ playlist: { ...ALBUM, playlist_id: 8 } } as never);
  const asked = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  await show({}, [song(1, 3), song(2, 3)]);
  await waitFor(() => expect(screen.getByRole("menuitem", { name: "Start over" })).toBeOnTheScreen());
  await userEvent.press(screen.getByRole("menuitem", { name: "Start over" }));
  expect(start).not.toHaveBeenCalled();
  await act(async () => asked.mock.calls[0]![2]!.find((button) => button.text === "Start over")!.onPress!());
  expect(start).toHaveBeenCalledWith("https://www.deezer.com/album/70", true);
  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith({ pathname: "/ranking/[id]", params: { id: 8 } }));
});

test("someone else's ranking is only looked at", async () => {
  await show({ role: "viewer", owner: { user_id: 3, username: "Chloe" } } as never, [song(1, 3), song(2, 3)]);
  await waitFor(() => expect(screen.getByRole("button", { name: "1. Song 1" })).toBeOnTheScreen());
  expect(screen.queryByRole("button", { name: "More on Song 1" })).toBeNull();
  expect(screen.queryByRole("menuitem", { name: "Remove from my music" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Keep ranking" })).toBeNull();
});

test("who runs Choosy deletes a playlist for everyone, once they are sure", async () => {
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: false, is_admin: true, user_id: 1, username: "Alice" } as never);
  const remove = jest.spyOn(api, "deleteForAll").mockResolvedValue(null);
  const asked = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  await show({ kind: "playlist", role: "viewer", owner: { user_id: 3, username: "Chloe" } } as never, [song(1, 3), song(2, 3)]);
  await userEvent.press(await screen.findByRole("menuitem", { name: "Delete for everyone" }));
  expect(remove).not.toHaveBeenCalled();
  await act(async () => asked.mock.lastCall![2]!.find((button) => button.text === "Delete for everyone")!.onPress!());
  expect(remove).toHaveBeenCalledWith(expect.objectContaining({ kind: "playlist", deezer_id: 70 }));
  await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
});

test("an album can be deleted for everyone too, by who runs Choosy only", async () => {
  await show({}, [song(1, 3), song(2, 3)]);
  await waitFor(() => expect(screen.getByRole("menuitem", { name: "Remove from my music" })).toBeOnTheScreen());
  expect(screen.queryByRole("menuitem", { name: "Delete for everyone" })).toBeNull();
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: false, is_admin: true, user_id: 1, username: "Alice" } as never);
  await show({}, [song(1, 3), song(2, 3)]);
  expect(await screen.findByRole("menuitem", { name: "Delete for everyone" })).toBeOnTheScreen();
});

test("a song says what its duels say", async () => {
  await show({}, [song(1, 3, { tie_group: 1 }), song(2, 3, { tie_group: 1 }), song(3, 3)], <Song />);
  await waitFor(() => expect(screen.getByText(/Won 2 of its 3 duels\. Too close to Song 1 to be sure/)).toBeOnTheScreen());
});

const CHLOE = { user_id: 3, username: "Chloe", avatar_design: null, record_skin: null, code: "c" };

/** Mine is 1, 2, 3; Chloe's is 3, 1, 2. */
async function showWithChloe() {
  jest.spyOn(api, "friendRankings").mockResolvedValue([{ ...CHLOE, playlist_id: 8, nb_comparisons: 9, compatibility: 0.62 }] as never);
  jest.spyOn(api, "playlist").mockResolvedValue(ALBUM);
  jest.spyOn(api, "playlistTracks").mockImplementation(async (id) => (id === 8 ? [song(3, 3), song(1, 3), song(2, 3)] : [song(1, 3), song(2, 3), song(3, 3)]));
  await inApp(<Ranking />);
}

test("the ranking of a friend shows next to mine, with what moves", async () => {
  await showWithChloe();
  await waitFor(() => expect(screen.getByRole("button", { name: "Chloe’s ranking" })).toBeOnTheScreen());
  await userEvent.press(screen.getByRole("button", { name: "Chloe’s ranking" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "1. Song 3 2 places higher" })).toBeOnTheScreen());
  expect(screen.getByRole("button", { name: "2. Song 1 1 place lower" })).toBeOnTheScreen();
  // It is hers: nothing to change in it.
  expect(screen.queryByRole("button", { name: "More on Song 1" })).toBeNull();
});

test("in French, a ranking and what it is compared with", async () => {
  speak("fr", FRENCH);
  try {
    await showWithChloe();
    await userEvent.press(await screen.findByRole("button", { name: "Classement de Chloe" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "1. Song 3 2 places plus haut" })).toBeOnTheScreen());
    expect(screen.getByRole("button", { name: "2. Song 1 1 place plus bas" })).toBeOnTheScreen();
    expect(screen.getByText(/^Comparé à moi/)).toBeOnTheScreen();
  } finally {
    await act(async () => speak("en"));
  }
});

test.each(["album", "playlist"] as const)("the ranking we make together of a %s says who is counted", async (kind) => {
  const [alice, bob, chloe] = ["Alice", "Bob", "Chloé"].map((username, i) => ({ user_id: i + 1, username, code: username, avatar_design: null, record_skin: null }));
  const together = jest.spyOn(api, "together").mockResolvedValue({ people: [alice, bob, chloe], tracks: [song(3, 4), song(1, 4)] } as never);
  await show({ kind }, [song(1, 3), song(3, 3)]);
  await userEvent.press(await screen.findByRole("button", { name: "Bob, Chloé and me" }));
  expect(await screen.findByText("4 duels together", { exact: false })).toBeOnTheScreen();
  expect(together).toHaveBeenCalledWith(kind, 70);
});

test("an answer to discover is not told by its face", async () => {
  jest.spyOn(api, "inviteNews").mockResolvedValue([{ token: "t", playlist_id: 7, title: "An album", kind: "album", picture_med: null, people: [CHLOE] }]);
  await showWithChloe();
  await waitFor(() => expect(screen.getByRole("button", { name: "Chloe answered you" })).toBeOnTheScreen());
  await userEvent.press(screen.getByRole("button", { name: "Chloe answered you" }));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/reveal/[token]", params: { token: "t", person: 3 } });
  expect(screen.queryByRole("button", { name: "Chloe’s ranking" })).toBeNull();
});

test("five faces at most: the last place opens the list of all, and one chosen there stays in sight", async () => {
  jest.spyOn(api, "friendRankings").mockResolvedValue(["Bob", "Chloe", "Dan", "Eve", "Fay"].map((username, i) => ({ ...CHLOE, user_id: i + 2, username, playlist_id: i + 20, nb_comparisons: 9, compatibility: 0.9 - i / 10 })) as never);
  await show({}, [song(1, 3), song(2, 3)]);
  await waitFor(() => expect(screen.getByRole("button", { name: "Dan’s ranking" })).toBeOnTheScreen());
  expect(screen.queryByRole("button", { name: "Fay’s ranking" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Invite" })).toBeNull();
  expect(screen.getByText("2 more")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "2 more rankings" }));
  expect(mockRouter.push).toHaveBeenCalledWith("/ranking/whose");

  const { onShow } = whoseListed()!;
  await act(async () => onShow(whoseListed()!.versions.at(-1)!));
  await waitFor(() => expect(screen.getByRole("button", { name: "Fay’s ranking" })).toBeSelected());
  expect(screen.queryByRole("button", { name: "Dan’s ranking" })).toBeNull();
  await userEvent.press(screen.getByRole("button", { name: "My ranking" }));
  expect(screen.getByRole("button", { name: "Fay’s ranking" })).toBeOnTheScreen();

  await inApp(<WhoseRanking />);
  expect(screen.getByText("50% like mine")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: /Invite a friend/ }));
  expect(mockRouter.back).toHaveBeenCalled();
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/ranking/[id]/invite", params: { id: 7 } });
});
