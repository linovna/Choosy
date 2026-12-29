import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { session, type Suggestions } from "@choosy/shared/api";
import { preferences } from "@/lib/preferences";
import { fakeApi, playlist, renderApp } from "@/test/render";

const album = (playlist_id: number, title: string, artist: string, over = {}) =>
  playlist({ playlist_id, kind: "album", deezer_id: playlist_id, title, artist, ...over });
const blonde = album(1, "Blonde", "Frank Ocean", { nb_comparisons: 20, placement_progress: 0.6, last_duel_at: "2026-12-10T10:00:00Z" });
const sos = album(2, "SOS", "SZA");
const am = album(3, "AM", "Arctic Monkeys", { nb_comparisons: 60, placement_progress: 1, nb_rounds: 5, record_progress: 0, last_duel_at: "2026-12-12T10:00:00Z" });
const trip = playlist({ playlist_id: 4, title: "Road trip", creator: "lea", nb_comparisons: 2, placement_progress: 0.1, last_duel_at: "2026-12-11T10:00:00Z" });

const person = { user_id: 2, code: "maxcode", username: "max", avatar_design: null, record_skin: null };
const suggested: Suggestions = {
  to_start: [],
  mixes: [],
  albums: [{ album_id: 50, title: "Ctrl", artist: "SZA", picture_med: null, picture_big: null, nb_people: 0, nb_friends: 1, reason: { kind: "friends", title: null, friends: [person], nb_friends: 1 } }],
};

const frank = ["channel ORANGE", "Endless", "nostalgia, ULTRA", "Live"].map((title, i) => ({ ...suggested.albums[0]!, album_id: 60 + i, title, artist: "Frank Ocean" }));

function open(path: string, over: Parameters<typeof fakeApi>[0] = {}) {
  const calls = fakeApi({
    "GET /users/me": () => ({ ...person, user_id: 1, code: "leacode", username: "lea", email: "lea@example.com", is_guest: false }),
    "GET /playlists": () => [trip, am, sos, blonde],
    "GET /friends": () => ({ friends: [], received: [], sent: [] }),
    "GET /skins": () => [],
    "GET /final": () => ({ rankings_needed: 3, is_decided: false, is_over: false, progress: 0, finalists: [] }),
    "GET /friends/activity": () => [],
    "GET /put-away": () => [],
    "GET /suggestions": () => suggested,
    "GET /suggestions/artist": () => ({ artist: "Frank Ocean", albums: frank }),
    "GET /home/today": () => ({ duel: null, song: null, day_song: null, group: null }),
    ...over,
  });
  return { calls, router: renderApp(path) };
}
const titles = (region: string) => within(screen.getByRole("region", { name: region })).getAllByRole("link", { name: /^(?!Rank )/ }).map((a) => a.textContent);

beforeEach(() => {
  session.set("token");
  preferences.set({ musicView: "list" });
});

const region = async (name: string) => within(await screen.findByRole("region", { name }));
const finalist = (n: number, is_settled: boolean) => ({
  track: { track_id: n, title: `Song ${n}`, artist: "SZA", album: "SOS", duration_sec: 200, preview_url: null, cover_url: null, preview_expires_at: null },
  is_settled,
});
const final = { rankings_needed: 0, is_decided: false, is_over: false, progress: 0, finalists: [finalist(1, true), finalist(2, false)] };

test("home starts with the mix, then what is under way, then new things, then an artist", async () => {
  open("/");
  expect((await region("Your mix")).getByRole("link", { name: "Start your mix" })).toHaveAttribute("href", "/mix");
  expect(await region("Album of the week")).toBeDefined();
  expect(screen.queryByRole("region", { name: "The final" })).not.toBeInTheDocument();
  const keep = await region("Keep ranking");
  expect(keep.getByRole("link", { name: "Rank Road trip" })).toHaveAttribute("href", "/playlists/4/duel");
  expect(keep.queryByText("SOS")).not.toBeInTheDocument();
  // What waits in one's music comes with the new albums.
  const news = await region("Something new");
  expect(news.getByRole("link", { name: "SOS" })).toBeInTheDocument();
  expect(news.getByRole("button", { name: "Rank Ctrl" })).toBeInTheDocument();
  expect(news.getByText("max ranks it")).toBeInTheDocument();
  expect((await region("More from Frank Ocean")).getByRole("button", { name: "Rank channel ORANGE" })).toBeInTheDocument();
});

test("a final to play takes the first place, and the mix goes next to it", async () => {
  open("/", { "GET /final": () => final });
  expect((await region("The final")).getByRole("link", { name: "Play your final" })).toHaveAttribute("href", "/final");
  expect(await screen.findByRole("link", { name: "Start your mix" })).toBeInTheDocument();
  expect(screen.getAllByRole("region").map((r) => r.getAttribute("aria-label")).slice(0, 3)).toEqual(["The final", "Your mix", "Album of the week"]);
});

test("the challengers of a final already played stay next to the mix", async () => {
  open("/", { "GET /final": () => ({ ...final, is_decided: true }) });
  expect((await region("The final")).getByRole("heading", { name: "A new challenger" })).toBeInTheDocument();
  await region("Album of the week");
  expect(screen.getAllByRole("region").map((r) => r.getAttribute("aria-label")).slice(0, 3)).toEqual(["Your mix", "The final", "Album of the week"]);
});

test("what friends ranked is not suggested twice", async () => {
  const activity = { kind: "album", deezer_id: 50, title: "Ctrl", artist: "SZA", picture_med: null, picture_big: null, playlist_id: 77, friends: [person], nb_friends: 1 };
  open("/", { "GET /friends/activity": () => [activity] });
  const friends = await region("From your friends");
  expect(friends.getByRole("link", { name: "Ctrl" })).toHaveAttribute("href", "/playlists/77");
  expect(friends.getByText("max")).toBeInTheDocument();
  expect(friends.getByText("New to you")).toBeInTheDocument();
  expect((await region("Something new")).queryByText("Ctrl")).not.toBeInTheDocument();
});

test("of a music that I rank too, how much we agree, and nothing to put away", async () => {
  const activity = { kind: "album", deezer_id: 1, title: "Blonde", artist: "Frank Ocean", picture_med: null, picture_big: null, playlist_id: 77, friends: [person], nb_friends: 1, compatibility: 0.834 };
  open("/", { "GET /friends/activity": () => [activity] });
  const friends = await region("From your friends");
  expect(friends.getByText("83% alike on it")).toBeInTheDocument();
  expect(friends.queryByText("New to you")).not.toBeInTheDocument();
  expect(friends.queryByRole("button", { name: "Options for Blonde" })).not.toBeInTheDocument();
});

test("a suggestion is put away without a question, and comes back with one press", async () => {
  let away: object[] = [];
  const { calls } = open("/", {
    "GET /suggestions": () => ({ to_start: [], albums: [{ ...suggested.albums[0]!, title: "Rare one" }] }),
    "GET /put-away": () => away,
    "POST /put-away": (what) => (away = [what as object]),
    "DELETE /put-away/album/50": () => (away = []),
  });
  const news = await region("Something new");
  await userEvent.click(await news.findByRole("button", { name: "Options for Rare one" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Not interested" }));
  await waitFor(() => expect(news.queryByText("Rare one")).not.toBeInTheDocument());
  expect(calls.find((c) => c.key === "POST /put-away")?.body).toEqual({ kind: "album", target_id: 50, friend_id: 0 });
  await userEvent.click(await screen.findByRole("button", { name: "Undo" }));
  expect(await news.findByText("Rare one")).toBeInTheDocument();
  await waitFor(() => expect(calls.some((c) => c.key === "DELETE /put-away/album/50")).toBe(true));
});

test("home still works without the suggestions, the final and the friends", async () => {
  const refused = () => Response.json({ detail: "No" }, { status: 400 });
  open("/", { "GET /suggestions": refused, "GET /suggestions/artist": refused, "GET /final": refused, "GET /friends/activity": refused, "GET /put-away": refused });
  expect(await region("Your mix")).toBeDefined();
  expect((await region("Something new")).getByRole("link", { name: "SOS" })).toBeInTheDocument();
});

test("a suggested album is imported, then its first duel opens", async () => {
  const { calls, router } = open("/", { "POST /playlists/import": () => ({ status: "imported", playlist: album(9, "Ctrl", "SZA"), skipped: [], without_preview: [] }) });
  await userEvent.click(await screen.findByRole("button", { name: "Rank Ctrl" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/playlists/9/duel"));
  expect(calls.find((c) => c.key === "POST /playlists/import")?.body).toEqual({ link: "https://www.deezer.com/album/50", overwrite: false });
});

test("all the music, sorted, filtered and searched, with everything in the address", async () => {
  const { router } = open("/music");
  await screen.findByRole("region", { name: "Albums" });
  expect(titles("Albums")).toEqual(["AM", "Blonde", "SOS"]);
  expect(screen.queryByRole("region", { name: "Playlists" })).not.toBeInTheDocument();

  // Twice the same order: the least advanced first.
  await userEvent.click(screen.getByRole("button", { name: "Progress" }));
  await userEvent.click(screen.getByRole("button", { name: /^Progress/, pressed: true }));
  expect(titles("Albums")).toEqual(["SOS", "Blonde", "AM"]);
  expect(router.state.location.search).toBe("?sort=progress&reversed=");

  await userEvent.click(screen.getByRole("button", { name: "Any progress" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: /^In progress\s*1$/ }));
  expect(titles("Albums")).toEqual(["Blonde"]);
  const kinds = within(screen.getByRole("navigation", { name: "Kind" }));
  await userEvent.click(kinds.getByRole("link", { name: /^Playlists\s*1$/ }));
  expect(router.state.location.search).toBe("?kind=playlist&status=started&sort=progress&reversed=");
  expect(titles("Playlists")).toEqual(["Road trip"]);
  expect(screen.queryByRole("region", { name: "Albums" })).not.toBeInTheDocument();
  await userEvent.click(kinds.getByRole("link", { name: /^Albums\s*1$/ }));
  await userEvent.click(screen.getByRole("button", { name: /^In progress/ }));
  await userEvent.click(await screen.findByRole("menuitem", { name: /^Any progress/ }));

  await userEvent.type(screen.getByRole("searchbox"), "ocean");
  await waitFor(() => expect(titles("Albums")).toEqual(["Blonde"]));
  expect(router.state.location.search).toContain("q=ocean");
});

test("a link opens a part of the music, and the covers are remembered", async () => {
  open("/music?status=new");
  await screen.findByRole("region", { name: "Albums" });
  expect(titles("Albums")).toEqual(["SOS"]);
  await userEvent.click(screen.getByRole("button", { name: "Covers" }));
  expect(titles("Albums")).toEqual(["SOS"]);
  expect(screen.queryByRole("button", { name: "Progress" })).not.toBeInTheDocument();
  expect(preferences.get().musicView).toBe("covers");
});

test.each([
  ["/", "list", "Keep ranking"],
  ["/music", "list", "Albums"],
  ["/music", "covers", "Albums"],
] as const)("on %s in %s, a cover starts a duel, its title opens the ranking, and the duel leads to it too", async (path, musicView, name) => {
  preferences.set({ musicView });
  const { router } = open(path, { "GET /playlists/1": () => blonde, "GET /playlists/1/tracks": () => [] });
  const region = within(await screen.findByRole("region", { name }));
  expect(region.getByRole("link", { name: "Blonde" })).toHaveAttribute("href", "/playlists/1");
  await userEvent.click(region.getByRole("link", { name: "Rank Blonde" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/playlists/1/duel"));
  expect(router.state.location.state).toEqual({ from: path });
  expect(await screen.findByRole("link", { name: /^Blonde/ })).toHaveAttribute("href", "/playlists/1");
});

test("the title of a suggestion opens what everyone thinks of it, once someone ranks it", async () => {
  const ranked = { ...suggested.albums[0]!, nb_people: 4 };
  open("/", { "GET /suggestions": () => ({ to_start: [], albums: [ranked] }) });
  const picks = within(await screen.findByRole("region", { name: "Something new" }));
  expect(picks.getByRole("link", { name: "Ctrl" })).toHaveAttribute("href", "/albums/50");
  expect(picks.getByRole("button", { name: "Rank Ctrl" })).toBeInTheDocument();
});

test("who runs Choosy deletes a playlist for everyone, once they are sure", async () => {
  let isThere = true;
  const { calls } = open("/music?kind=playlist", {
    "GET /users/me": () => ({ ...person, user_id: 1, code: "leacode", username: "lea", email: "lea@example.com", is_guest: false, is_admin: true }),
    "GET /playlists": () => (isThere ? [trip, am] : [am]),
    [`DELETE /admin/music/playlist/${trip.deezer_id}`]: () => ((isThere = false), null),
  });
  await userEvent.click(await screen.findByRole("button", { name: "Options for Road trip" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Delete for everyone" }));
  const sent = () => calls.some((c) => c.key.startsWith("DELETE"));
  expect(sent()).toBe(false);
  await userEvent.click(await screen.findByRole("button", { name: "Delete for everyone" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Options for Road trip" })).not.toBeInTheDocument());
  expect(sent()).toBe(true);
});

test("an album is deleted for everyone the same way", async () => {
  const { calls } = open("/music", {
    "GET /users/me": () => ({ ...person, user_id: 1, code: "leacode", username: "lea", email: "lea@example.com", is_guest: false, is_admin: true }),
    [`DELETE /admin/music/album/${am.deezer_id}`]: () => null,
  });
  await userEvent.click(await screen.findByRole("button", { name: "Options for AM" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Delete for everyone" }));
  expect(await screen.findByText(/^The rankings that everyone made of it go/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Delete for everyone" }));
  await waitFor(() => expect(calls.some((c) => c.key === `DELETE /admin/music/album/${am.deezer_id}`)).toBe(true));
});
