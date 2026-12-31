import { api, ApiError, session, type Playlist } from "@choosy/shared/api";
import { playlistsQuery } from "@choosy/shared/queries";
import { focusManager } from "@tanstack/react-query";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import * as Clipboard from "expo-clipboard";
import kept from "expo-sqlite/kv-store";
import { inApp } from "@/test/in-app";
import Account from "@/app/account";
import AlbumByEveryone from "@/app/album/[id]/index";
import ByHeart from "@/app/by-heart";
import FromDeezer from "@/app/deezer";
import SignIn from "@/app/sign-in";
import YourMusic from "@/app/your-music";
import { outbox } from "@/device/outbox";
import { queries } from "@/device/queries";
import { Search } from "@/pages/search";
import { lessons } from "@/duel/lessons";
import { Intro } from "@/first/intro";

jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));
jest.mock("expo-clipboard", () => ({ getStringAsync: jest.fn(async () => ""), getUrlAsync: jest.fn(async () => null) }));
jest.mock("@/design/menu", () => ({ Menu: require("@/test/no-native").OpenMenu }));
jest.mock("@/design/held", () => ({ Held: ({ children }: { children: unknown }) => children }));
jest.mock("@/records/record", () => ({ Record: () => null }));
jest.mock("@/ranking/over-time", () => ({ FIVE: [], OverTime: () => null }));
jest.mock("@/ranking/track-by-track", () => ({ TrackByTrack: () => null }));
jest.mock("@/device/deezer-preview", () => ({ previewFromDeezer: async () => null }));
jest.mock("@/device/player", () => ({ player: { toggle: jest.fn(), stop: jest.fn(), subscribe: () => () => undefined, onEnded: () => () => undefined, getPlayingTrackId: () => null }, usePlayingTrackId: () => null, usePreviewStatus: () => "idle", useSound: jest.fn() }));
jest.mock("@/device/feel", () => ({ feel: { touch: jest.fn() } }));
const mockRouter = { canGoBack: () => true, back: jest.fn(), push: jest.fn(), replace: jest.fn(), navigate: jest.fn(), dismissTo: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({ useIsFocused: () => true, useRouter: () => mockRouter, useLocalSearchParams: () => mockParams, Redirect: ({ href }: { href: string }) => void mockRouter.replace(href) }));

const playlist = (playlist_id: number) => ({ playlist_id, deezer_id: playlist_id * 10, title: `Album ${playlist_id}`, artist: "Someone", kind: "album", role: "owner", nb_comparisons: 0, nb_tracks: 10 }) as unknown as Playlist;
const report = (id: number) => ({ playlist: playlist(id), status: "imported", skipped: [] }) as never;

beforeEach(() => {
  jest.restoreAllMocks();
  Object.values(mockRouter).forEach((f) => "mockClear" in f && f.mockClear());
  session.clear();
  mockParams = {};
  jest.spyOn(api, "playlists").mockResolvedValue([]);
  jest.spyOn(api, "searchAlbums").mockResolvedValue([]);
  jest.spyOn(api, "searchGroups").mockResolvedValue([]);
  jest.spyOn(api, "groupsAbout").mockResolvedValue([]);
});
// Else what it keeps for a week holds Jest.
afterEach(() => queries.clear());

test("the introduction ends with friends, then asks where the music is", async () => {
  const done = jest.fn();
  await inApp(<Intro onDone={done}>{null}</Intro>);
  for (const title of ["Your music, ranked by you", "Win records", "Challenge your friends"]) {
    expect(screen.getByRole("header", { name: title })).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "Next" }));
  }
  expect(screen.getByRole("header", { name: "Find who hears like you" })).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();
  await userEvent.press(screen.getByRole("button", { name: "Let’s go" }));
  expect(done).toHaveBeenCalledTimes(1);
});

test("the question of the music waits for the practice duels", async () => {
  await inApp(<YourMusic />);
  expect(mockRouter.replace).toHaveBeenCalledWith("/practice");
  expect(screen.queryByRole("button", { name: "Yes, bring my music" })).toBeNull();
  // Done, or passed: never again.
  lessons.practised();
});

test("leaving the way in without signing in goes back to the introduction, not past it", async () => {
  jest.spyOn(api, "demoStatus").mockResolvedValue({ enabled: false });
  await inApp(<SignIn />);
  await userEvent.press(await screen.findByRole("button", { name: "Close" }));
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
  expect(mockRouter.push).not.toHaveBeenCalled();
});

test("someone new is asked for Deezer first, and yes makes a guest of them", async () => {
  jest.spyOn(api, "startAsGuest").mockResolvedValue({ access_token: "guest" } as never);
  await inApp(<YourMusic />);
  await userEvent.press(screen.getByRole("button", { name: "Yes, bring my music" }));
  await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith("/deezer"));
  expect(session.get()).toBe("guest");
});

test("without Deezer, the wall of albums does not ask again", async () => {
  await inApp(<YourMusic />);
  await userEvent.press(screen.getByRole("button", { name: "No, pick albums" }));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/by-heart", params: { asked: "yes" } });
  mockParams = { asked: "yes" };
  await inApp(<ByHeart />);
  expect(screen.queryByRole("button", { name: /^Is your music on Deezer/ })).toBeNull();
  expect(screen.getByRole("button", { name: "Search for another album" })).toBeOnTheScreen();
});

test("the link of a profile is copied on Deezer, then pasted with one button", async () => {
  session.set("a-token");
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: true, user_id: 1, deezer_profile_id: null } as never);
  const read = jest.spyOn(api, "openDeezerLink").mockResolvedValue({ kind: "profile", deezer_id: 5 } as never);
  jest.spyOn(api, "chooseDeezerProfile").mockResolvedValue({ deezer_id: 5, name: "Nova", albums: [], playlists: [] } as never);
  jest.mocked(Clipboard.getStringAsync).mockResolvedValueOnce("Nova on Deezer https://link.deezer.com/s/abc");
  await inApp(<FromDeezer />);
  await userEvent.press(await screen.findByRole("button", { name: "Yes, it is public" }));
  await userEvent.press(await screen.findByRole("button", { name: "Paste the link" }));
  await waitFor(() => expect(read).toHaveBeenCalledWith("https://link.deezer.com/s/abc"));
  await waitFor(() => expect(screen.getByRole("header", { name: "What do you want to rank?" })).toBeOnTheScreen());
});

test("whoever says that their profile is private learns how to open it first", async () => {
  session.set("a-token");
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: true, user_id: 1, deezer_profile_id: null } as never);
  await inApp(<FromDeezer />);
  await userEvent.press(await screen.findByRole("button", { name: "No, it is private" }));
  expect(screen.getByLabelText("4. Turn off “private mode”")).toBeOnTheScreen();
  // Its number is on the same page of Deezer: no link to go back for.
  const choose = jest.spyOn(api, "chooseDeezerProfile").mockResolvedValue({ deezer_id: 5123, name: "Nova", albums: [], playlists: [] } as never);
  jest.mocked(Clipboard.getStringAsync).mockResolvedValueOnce("Identifiant : 5123");
  await userEvent.press(screen.getByRole("button", { name: "Paste my ID" }));
  await waitFor(() => expect(screen.getByRole("header", { name: "What do you want to rank?" })).toBeOnTheScreen());
  expect(choose).toHaveBeenCalledWith(5123);
});

test("a private profile that was not said to be is kept, and opens once it is public", async () => {
  session.set("a-token");
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: true, user_id: 1, deezer_profile_id: null } as never);
  jest.spyOn(api, "openDeezerLink").mockResolvedValue({ kind: "profile", deezer_id: 5 } as never);
  const choose = jest.spyOn(api, "chooseDeezerProfile").mockRejectedValueOnce(new ApiError("Private", 404)).mockResolvedValue({ deezer_id: 5, name: "Nova", albums: [], playlists: [] } as never);
  jest.mocked(Clipboard.getStringAsync).mockResolvedValueOnce("https://link.deezer.com/s/abc");
  await inApp(<FromDeezer />);
  await userEvent.press(await screen.findByRole("button", { name: "I don’t know" }));
  await userEvent.press(screen.getByRole("button", { name: "Paste the link" }));
  await userEvent.press(await screen.findByRole("button", { name: "It is public now" }));
  await waitFor(() => expect(screen.getByRole("header", { name: "What do you want to rank?" })).toBeOnTheScreen());
  expect(choose).toHaveBeenCalledTimes(2);
});

test("a link that the phone does not let read can still be typed", async () => {
  session.set("a-token");
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: true, user_id: 1, deezer_profile_id: null } as never);
  jest.mocked(Clipboard.getStringAsync).mockResolvedValueOnce("");
  await inApp(<FromDeezer />);
  await userEvent.press(await screen.findByRole("button", { name: "Yes, it is public" }));
  await userEvent.press(await screen.findByRole("button", { name: "Paste the link" }));
  expect(await screen.findByLabelText("Link of my profile")).toBeOnTheScreen();
});

test("a Deezer profile opens on its playlists, with the albums beside them and after them", async () => {
  session.set("a-token");
  const listed = (kind: string, id: number, is_followed = false) => ({ kind, deezer_id: id, title: `${kind} ${id}`, author: null, picture_big: null, picture_med: null, is_followed });
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: true, user_id: 1, deezer_profile_id: 5 } as never);
  jest.spyOn(api, "deezerProfile").mockResolvedValue({ deezer_id: 5, name: "Nova", albums: [listed("album", 1)], playlists: [listed("playlist", 2), listed("playlist", 3, true)] } as never);
  await inApp(<FromDeezer />);
  await waitFor(() => expect(screen.getByRole("tab", { name: "Playlists (2)" })).toBeOnTheScreen());
  expect(screen.getByRole("checkbox", { name: "playlist 2" })).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "Followed playlists" })).toBeOnTheScreen();
  expect(screen.getByRole("checkbox", { name: "playlist 3" })).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "See my albums" }));
  expect(screen.getByRole("checkbox", { name: "album 1" })).toBeOnTheScreen();
});

test("a playlist made public on Deezer is there on the way back, and what was picked stays so", async () => {
  session.set("a-token");
  const listed = (id: number) => ({ kind: "playlist", deezer_id: id, title: `playlist ${id}`, author: null, picture_big: null, picture_med: null, is_followed: false });
  // Enough of them for a search.
  const holds = (...ids: number[]) => ({ deezer_id: 5, name: "Nova", albums: [], playlists: [...ids, ...Array.from({ length: 12 }, (_, i) => 20 + i)].map(listed) }) as never;
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: true, user_id: 1, deezer_profile_id: 5 } as never);
  const read = jest.spyOn(api, "deezerProfile").mockResolvedValue(holds(2));
  await inApp(<FromDeezer />);
  await userEvent.press(await screen.findByRole("checkbox", { name: "playlist 2" }));
  read.mockResolvedValue(holds(7, 2));
  const now = Date.now();
  const later = jest.spyOn(Date, "now").mockReturnValue(now + 15_000);
  await act(async () => focusManager.setFocused(false));
  await act(async () => focusManager.setFocused(true));
  expect(await screen.findByRole("checkbox", { name: "playlist 7" })).not.toBeChecked();
  expect(screen.getByRole("checkbox", { name: "playlist 2" })).toBeChecked();
  // One that is still private is looked for in vain: said once, with what to do.
  expect(screen.getByText(/^A playlist is missing\?/)).toBeOnTheScreen();
  await userEvent.type(screen.getByLabelText("Search in this profile"), "secret");
  expect(await screen.findByText(/^Nothing matches “secret”\. If it is a private playlist/)).toBeOnTheScreen();
  expect(screen.queryByText(/^A playlist is missing\?/)).toBeNull();
  later.mockRestore();
});

test("whoever picks albums becomes a guest, and arrives on Home with the first one while the others are added", async () => {
  jest.spyOn(api, "startAsGuest").mockResolvedValue({ access_token: "guest" } as never);
  const bring = jest.spyOn(api, "importPlaylist").mockResolvedValueOnce(report(1)).mockResolvedValueOnce(report(2));
  await inApp(<ByHeart />);
  const [first, second] = screen.getAllByRole("checkbox");
  await userEvent.press(first!);
  await userEvent.press(second!);
  await userEvent.press(screen.getByRole("button", { name: "Add to my music (2)" }));
  await waitFor(() => expect(mockRouter.dismissTo).toHaveBeenCalledWith("/"));
  expect(mockRouter.push).not.toHaveBeenCalled();
  expect(session.get()).toBe("guest");
  await waitFor(() => expect(bring).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(queries.getQueryData(playlistsQuery.queryKey)?.map((p) => p.playlist_id)).toEqual([1, 2]));
});

test("whoever already has music opens the first duel of what they add", async () => {
  session.set("a-token");
  queries.setQueryData(playlistsQuery.queryKey, [playlist(9)]);
  jest.spyOn(api, "importPlaylist").mockResolvedValue(report(1));
  await inApp(<ByHeart />);
  await userEvent.press(screen.getAllByRole("checkbox")[0]!);
  await userEvent.press(screen.getByRole("button", { name: "Start ranking (1)" }));
  await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/duel/[id]", params: { id: 1 } }));
});

test("one field finds my music, the people, then the albums, each only once", async () => {
  session.set("a-token");
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: false, user_id: 1 } as never);
  jest.spyOn(api, "playlists").mockResolvedValue([playlist(1)]);
  const album = (album_id: number, title: string) => ({ album_id, title, artist: "Someone", picture_med: null, picture_big: null, nb_people: 2 }) as never;
  jest.spyOn(api, "searchAlbums").mockImplementation(async (q) => (q ? [album(10, "Album 1"), album(20, "Album 2")] : []));
  jest.spyOn(api, "searchPeople").mockResolvedValue([{ code: "abc", username: "Albumine", picture_url: null }] as never);
  jest.spyOn(api, "searchDeezer").mockResolvedValue([album(20, "Album 2"), album(30, "Album 3")]);
  await inApp(<Search />);
  await userEvent.press(screen.getByRole("search"));
  expect(screen.getByRole("button", { name: /Bring my music from Deezer/ })).toBeOnTheScreen();
  await userEvent.type(screen.getByLabelText("Search, or paste a link of Deezer"), "alb");
  await waitFor(() => expect(screen.getByText("Album 3")).toBeOnTheScreen(), { timeout: 3000 });
  expect(screen.getAllByText("Album 1")).toHaveLength(1);
  expect(screen.getAllByText("Album 2")).toHaveLength(1);
  expect(screen.getByText("Albumine")).toBeOnTheScreen();
  // One kind only: what is mine is then among the others.
  await userEvent.press(screen.getByRole("tab", { name: "Albums" }));
  await waitFor(() => expect(screen.queryByText("Albumine")).toBeNull());
  expect(screen.getAllByText("Album 1")).toHaveLength(1);
  await userEvent.press(screen.getByRole("tab", { name: "People" }));
  await waitFor(() => expect(screen.getByText("Albumine")).toBeOnTheScreen());
  expect(screen.queryByText("Album 2")).toBeNull();
});

test("a link pasted in the search opens what it leads to", async () => {
  session.set("a-token");
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: true, user_id: 1 } as never);
  const read = jest.spyOn(api, "openDeezerLink").mockResolvedValue({ kind: "playlist", deezer_id: 5 } as never);
  jest.spyOn(api, "importPlaylist").mockResolvedValue(report(5));
  await inApp(<Search />);
  await userEvent.press(screen.getByRole("search"));
  await userEvent.paste(screen.getByLabelText("Search, or paste a link of Deezer"), "Listen to this https://link.deezer.com/s/abc");
  await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/ranking/[id]", params: { id: 5 } }));
  expect(read).toHaveBeenCalledWith("https://link.deezer.com/s/abc");
});

test("an album shows its songs in their order, and everyone's only when asked", async () => {
  session.set("a-token");
  mockParams = { id: "10" };
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: true, user_id: 1, username: "Guest" } as never);
  const song = (track_id: number, position: number) => ({ track: { track_id, title: `Song ${track_id}`, preview_url: null }, position, score: 0.5 });
  jest.spyOn(api, "album").mockResolvedValue({ album_id: 10, title: "Album", artist: "Someone", nb_people: 6, nb_favourites: 0, tracks: [song(2, 2), song(1, 1)] } as never);
  await inApp(<AlbumByEveryone />);
  await waitFor(() => expect(screen.getByLabelText("6 people rank this album")).toBeOnTheScreen());
  const names = () => screen.getAllByText(/^Song/).map((text) => text.props.children);
  await waitFor(() => expect(names().flat()).toEqual(["Song 1", "Song 2"]));
  await userEvent.press(screen.getByRole("button", { name: "Everyone’s ranking" }));
  await waitFor(() => expect(names().flat()).toEqual(["Song 2", "Song 1"]));
});

test("an album that nobody ranks shows its songs", async () => {
  session.set("a-token");
  mockParams = { id: "10", title: "Album 1", artist: "Someone" };
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: true, user_id: 1, username: "Guest" } as never);
  jest.spyOn(api, "playlists").mockResolvedValue([]);
  const song = (track_id: number, position: number) => ({ track: { track_id, title: `Song ${track_id}`, preview_url: null }, position, score: null });
  jest.spyOn(api, "album").mockResolvedValue({ album_id: 10, title: "Album 1", artist: "Someone", nb_people: 0, nb_favourites: 0, tracks: [song(1, 1), song(2, 2)] } as never);
  await inApp(<AlbumByEveryone />);
  await waitFor(() => expect(screen.getByText("Song 2")).toBeOnTheScreen());
  expect(screen.getByText("Not ranked yet")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Rank it" })).toBeOnTheScreen();
});

test("an account asks one thing at a time, and exists before the name", async () => {
  session.set("guest");
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: true, user_id: 1 } as never);
  jest.spyOn(api, "playlists").mockResolvedValue([playlist(1)]);
  jest.spyOn(api, "checkEmail").mockResolvedValue(null as never);
  jest.spyOn(api, "convertGuest").mockResolvedValue({ access_token: "account" } as never);
  const name = jest.spyOn(api, "chooseName").mockResolvedValue({ is_guest: false, user_id: 1, username: "Nova" } as never);
  await inApp(<Account />);
  await userEvent.press(screen.getByRole("button", { name: "Continue with email" }));
  await userEvent.type(screen.getByLabelText("Your email"), "nova@example.com");
  await userEvent.press(screen.getByRole("button", { name: "Continue" }));
  await waitFor(() => expect(screen.getByLabelText("Your password")).toBeOnTheScreen());
  await userEvent.type(screen.getByLabelText("Your password"), "long enough");
  await userEvent.press(screen.getByRole("button", { name: "Continue" }));
  await waitFor(() => expect(screen.getByLabelText("Your name")).toBeOnTheScreen());
  expect(session.get()).toBe("account");
  await userEvent.type(screen.getByLabelText("Your name"), "Nova");
  await userEvent.press(screen.getByRole("button", { name: "Done" }));
  await userEvent.press(await screen.findByRole("button", { name: "Show the ratings" }));
  await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  expect(kept.getItemSync("shows-numbers")).toBe("yes");
  expect(name).toHaveBeenCalledWith("Nova", "account");
  await act(async () => undefined);
});

test("for someone who was nobody here, the app only opens at the end: before, its pages would take the place of this one", async () => {
  jest.spyOn(api, "demoStatus").mockResolvedValue({ enabled: false });
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: false, user_id: 1 } as never);
  jest.spyOn(api, "playlists").mockResolvedValue([]);
  jest.spyOn(api, "checkEmail").mockResolvedValue(null as never);
  jest.spyOn(api, "register").mockResolvedValue({ access_token: "account" } as never);
  const name = jest.spyOn(api, "chooseName").mockResolvedValue({ is_guest: false, user_id: 1, username: "Nova" } as never);
  await inApp(<SignIn />);
  await userEvent.press(await screen.findByRole("button", { name: "Continue with email" }));
  await userEvent.type(screen.getByLabelText("Your email"), "nova@example.com");
  await userEvent.press(screen.getByRole("button", { name: "Continue" }));
  await userEvent.press(await screen.findByRole("button", { name: "Create an account with it" }));
  await userEvent.type(await screen.findByLabelText("Your password"), "long enough");
  await userEvent.press(screen.getByRole("button", { name: "Continue" }));
  await userEvent.type(await screen.findByLabelText("Your name"), "Nova");
  expect(session.get()).toBeNull();
  await userEvent.press(screen.getByRole("button", { name: "Done" }));
  await userEvent.press(await screen.findByRole("button", { name: "Just the order" }));
  await waitFor(() => expect(session.get()).toBe("account"));
  expect(name).toHaveBeenCalledWith("Nova", "account");
  expect(mockRouter.push).toHaveBeenLastCalledWith("/your-music");
});

test("a guest signs in with what they ranked, once their last answer is saved", async () => {
  session.set("guest");
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: true, user_id: 1 } as never);
  jest.spyOn(api, "playlists").mockResolvedValue([{ ...playlist(1), nb_comparisons: 3 }]);
  jest.spyOn(api, "demoStatus").mockResolvedValue({ enabled: false });
  let save!: () => void;
  jest.spyOn(api, "submitResult").mockImplementation(() => new Promise((resolve) => (save = () => resolve({ comparison_id: 1 } as never))));
  const login = jest.spyOn(api, "login").mockResolvedValue({ access_token: "account", guest_came_along: true });
  outbox.add({ to: { playlist_id: 1 }, track_a_id: 1, track_b_id: 2, result: "A" });
  await inApp(<SignIn />);
  await waitFor(() => expect(screen.getByText("What you ranked here comes with you.")).toBeOnTheScreen());
  const known = jest.spyOn(api, "checkEmail").mockResolvedValueOnce(null as never).mockRejectedValue(new ApiError("Taken", 409));
  await userEvent.press(screen.getByRole("button", { name: "Continue with email" }));
  // One question at a time.
  expect(screen.queryByLabelText("Your password")).toBeNull();
  await userEvent.type(screen.getByLabelText("Your email"), "nova@example.co");
  await userEvent.press(screen.getByRole("button", { name: "Continue" }));
  expect(await screen.findByText("No account has this email.")).toBeOnTheScreen();
  await userEvent.type(screen.getByLabelText("Your email"), "m");
  await userEvent.press(screen.getByRole("button", { name: "Continue" }));
  await userEvent.type(await screen.findByLabelText("Your password"), "long enough");
  expect(known).toHaveBeenLastCalledWith("nova@example.com");
  await userEvent.press(screen.getByRole("button", { name: "Sign in" }));
  expect(login).not.toHaveBeenCalled();
  await act(async () => save());
  await waitFor(() => expect(session.get()).toBe("account"));
  expect(mockRouter.dismissTo).toHaveBeenCalledWith("/");
});

test("the favourite tracks of a profile are kept from the others unless one chooses, and what one chooses is sent", async () => {
  session.set("a-token");
  queries.setQueryData(playlistsQuery.queryKey, [playlist(9)]);
  const listed = (id: number, is_loved: boolean) => ({ kind: "playlist", deezer_id: id, title: `playlist ${id}`, author: null, picture_big: null, picture_med: null, is_followed: false, is_loved });
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: false, user_id: 1, deezer_profile_id: 5 } as never);
  jest.spyOn(api, "deezerProfile").mockResolvedValue({ deezer_id: 5, name: "Nova", albums: [], playlists: [listed(2, false), listed(3, true)] } as never);
  const bring = jest.spyOn(api, "importPlaylist").mockResolvedValue(report(2));
  await inApp(<FromDeezer />);
  await userEvent.press(await screen.findByRole("checkbox", { name: "playlist 2" }));
  expect(screen.getByRole("switch", { name: "Show the playlist on my page" }).props.value).toBe(true);
  await userEvent.press(screen.getByRole("checkbox", { name: /^Loved tracks/ }));
  expect(screen.getByRole("switch", { name: "Show the playlists on my page" }).props.value).toBe(false);
  await userEvent.press(screen.getByRole("checkbox", { name: "playlist 2" }));
  await userEvent.press(screen.getByRole("button", { name: "Start ranking (1)" }));
  await waitFor(() => expect(bring).toHaveBeenCalledWith("https://www.deezer.com/playlist/3", false, true));
});
