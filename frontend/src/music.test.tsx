import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { session, type Suggestions } from "@choosy/shared/api";
import { preferences } from "@/lib/preferences";
import { albumOfTheWeek } from "@/lib/weekly-album";
import { fakeApi, playlist, renderApp } from "@/test/render";

const album = (playlist_id: number, title: string, artist: string, over = {}) =>
  playlist({ playlist_id, kind: "album", deezer_id: playlist_id, title, artist, ...over });
const blonde = album(1, "Blonde", "Frank Ocean", { nb_comparisons: 20, placement_progress: 0.6, last_duel_at: "2026-12-10T10:00:00Z" });
const sos = album(2, "SOS", "SZA");
const am = album(3, "AM", "Arctic Monkeys", { nb_comparisons: 60, placement_progress: 1, nb_rounds: 5, last_duel_at: "2026-12-12T10:00:00Z" });
const trip = playlist({ playlist_id: 4, title: "Road trip", creator: "lea", nb_comparisons: 2, placement_progress: 0.1, last_duel_at: "2026-12-11T10:00:00Z" });

const person = { user_id: 2, code: "maxcode", username: "max", avatar_url: null, avatar_design: null, record_skin: null };
const suggested: Suggestions = {
  to_start: [],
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
    "GET /suggestions": () => suggested,
    "GET /suggestions/artist": () => ({ artist: "Frank Ocean", albums: frank }),
    ...over,
  });
  return { calls, router: renderApp(path) };
}
const titles = (region: string) => within(screen.getByRole("region", { name: region })).getAllByRole("link", { name: /^(?!Rank )/ }).map((a) => a.textContent);

beforeEach(() => {
  session.set("token");
  preferences.set({ musicView: "list" });
});

test("home puts forward one ranking to go on with, then what is waiting, then new albums", async () => {
  open("/");
  const next = within(await screen.findByRole("region", { name: "Up next" }));
  expect(next.getByRole("heading", { name: "Blonde" })).toBeInTheDocument();
  expect(next.getByRole("link", { name: "Rank Road trip" })).toHaveAttribute("href", "/playlists/4/duel");
  expect(next.queryByText("SOS")).not.toBeInTheDocument();
  // One album only is waiting: the new ones complete its line, with their reasons.
  const ready = within(await screen.findByRole("region", { name: "Ready to rank" }));
  expect(ready.getByRole("link", { name: "SOS" })).toBeInTheDocument();
  expect(ready.getByRole("button", { name: "Rank Ctrl" })).toBeInTheDocument();
  expect(ready.getByText("max ranks it")).toBeInTheDocument();
  expect(ready.getAllByRole("listitem").length).toBeGreaterThanOrEqual(6);
  expect(within(await screen.findByRole("region", { name: "More from Frank Ocean" })).getByRole("button", { name: "Rank channel ORANGE" })).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "You might like" })).not.toBeInTheDocument();
});

test("enough music waiting has its line, and the new albums have theirs", async () => {
  open("/", { "GET /playlists": () => [blonde, ...Array.from({ length: 6 }, (_, i) => album(10 + i, `Waiting ${i}`, `Artist ${i}`))] });
  const ready = within(await screen.findByRole("region", { name: "Ready to rank" }));
  expect(ready.getAllByRole("listitem")).toHaveLength(6);
  expect(ready.getByRole("link", { name: "See all" })).toHaveAttribute("href", "/music?status=new");
  expect(within(await screen.findByRole("region", { name: "You might like" })).getByRole("button", { name: "Rank Ctrl" })).toBeInTheDocument();
});

test("the album of the week is not twice on the page", async () => {
  const week = albumOfTheWeek();
  open("/", { "GET /playlists": () => [blonde, album(5, week.title, week.artist, { deezer_id: week.id })] });
  expect(within(await screen.findByRole("region", { name: "Album of the week" })).getByRole("heading", { name: week.title })).toBeInTheDocument();
  await screen.findByRole("region", { name: "You might like" });
  expect(screen.queryByRole("region", { name: "Ready to rank" })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: week.title })).not.toBeInTheDocument();
});

test("a few albums of one artist do not have a line", async () => {
  open("/", { "GET /suggestions/artist": () => ({ artist: "Frank Ocean", albums: frank.slice(0, 2) }) });
  await screen.findByRole("region", { name: "Ready to rank" });
  await waitFor(() => expect(screen.getByRole("region", { name: "Album of the week" })).toBeInTheDocument());
  expect(screen.queryByRole("region", { name: "More from Frank Ocean" })).not.toBeInTheDocument();
});

test("home still works without the suggestions", async () => {
  const refused = () => Response.json({ detail: "No" }, { status: 400 });
  open("/", { "GET /suggestions": refused, "GET /suggestions/artist": refused });
  expect(await screen.findByRole("heading", { name: "Blonde" })).toBeInTheDocument();
  expect(await screen.findByRole("region", { name: "Ready to rank" })).toBeInTheDocument();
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
  ["/", "list", "Up next"],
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
  const picks = within(await screen.findByRole("region", { name: "Ready to rank" }));
  expect(picks.getByRole("link", { name: "Ctrl" })).toHaveAttribute("href", "/albums/50");
  expect(picks.getByRole("button", { name: "Rank Ctrl" })).toBeInTheDocument();
});
