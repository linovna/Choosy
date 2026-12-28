import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session, type AlbumRanking } from "@choosy/shared/api";
import { preferences } from "@/lib/preferences";
import { forgetRecent } from "@/lib/recent";
import { contender, fakeApi, playlist, renderApp, track } from "@/test/render";

const person = (user_id: number, username: string) => ({ user_id, code: `${username}code`, username, avatar_url: null, avatar_design: null, record_skin: null });
const lea = { ...person(1, "lea"), email: "lea@example.com", eyes_skin: null, is_guest: false, is_suggested: true, visibility: "public" };
const [max, zoe] = [person(2, "max"), person(3, "zoe")];

const rows = (...ids: number[]) =>
  ids.map((id, i) => ({ track: track(id), position: id, elo_rating: 1000 - 50 * i, matches_played: 6, wins: 4, losses: 1, draws: 1, doubt: 45, tie_group: null, one_in: null }));
const album = (over: Parameters<typeof playlist>[0] = {}) => playlist({ kind: "album", deezer_id: 7, title: "Discovery", artist: "Daft Punk", nb_comparisons: 12, placement_progress: 0.9, ...over });
const everyone: AlbumRanking = {
  album_id: 7, title: "Discovery", artist: "Daft Punk", picture_med: null, picture_big: null, release_date: null,
  nb_people: 12, nb_friends: 1, people_needed: 1, nb_favourites: 0,
  tracks: [2, 1, 3].map((id, i) => ({ track: track(id), position: id, score: 0.8 - 0.2 * i, tie_group: null })),
};
const ofMax = { ...max, playlist_id: 20, nb_comparisons: 12, placement_progress: 0.9, compatibility: 0.7 };
const base = {
  "GET /users/me": () => lea,
  "GET /friends": () => ({ friends: [max, zoe], received: [], sent: [] }),
  "GET /playlists": () => [album()],
  "GET /playlists/1": () => album(),
  "GET /playlists/1/tracks": () => rows(1, 2, 3),
  "GET /playlists/20": () => album({ playlist_id: 20, owner: max, role: "viewer" }),
  "GET /playlists/20/tracks": () => rows(3, 2, 1),
  "GET /friends/rankings": () => [ofMax],
  "GET /friends/together": () => ({ people: [lea, max], tracks: rows(2, 3, 1) }),
  "GET /albums/7": () => everyone,
  "GET /invites": () => [],
  "GET /invites/asks": () => ({ received: [], sent: [] }),
};

beforeEach(() => session.set("token"));
afterEach(() => {
  vi.unstubAllGlobals();
  act(() => {
    preferences.set({ showRatings: true });
    forgetRecent();
  });
});

const line = (title: string) => screen.getByText(title).closest("li");

describe("a ranking", () => {
  test("mine is compared with that of a friend, then of everyone, and the address keeps it", async () => {
    fakeApi(base);
    const router = renderApp("/playlists/1");
    await userEvent.click(await screen.findByRole("button", { name: "Compare" }));
    await userEvent.click(await screen.findByRole("menuitemradio", { name: /^max/ }));
    await waitFor(() => expect(line("Song 1")).toHaveTextContent("2 places higher than in max’s ranking"));
    expect(router.state.location.search).toBe("?with=2");
    await userEvent.click(screen.getByRole("button", { name: "Compared with max" }));
    await userEvent.click(await screen.findByRole("menuitemradio", { name: /^Everyone/ }));
    await waitFor(() => expect(line("Song 1")).toHaveTextContent("1 place higher than in everyone’s ranking"));
  });

  test("that of everyone is compared with mine by itself, and drawn track by track", async () => {
    fakeApi(base);
    renderApp("/playlists/1/everyone");
    await waitFor(() => expect(line("Song 2")).toHaveTextContent("1 place higher than in your ranking"));
    await userEvent.click(within(screen.getByRole("navigation", { name: "Views of the common ranking" })).getByRole("link", { name: "Track by track" }));
    const chart = within(await screen.findByRole("region", { name: "Track by track" }));
    // Marks out of ten, in the order of the album, with my own line behind.
    expect(chart.getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Play Song 1, rated 6.1", "Play Song 2, rated 8.3", "Play Song 3, rated 3.9"]);
    expect(await chart.findByText("Dotted: your ranking")).toBeInTheDocument();
  });

  test("a song says the place that each of us gives it", async () => {
    fakeApi(base);
    renderApp("/playlists/1");
    await userEvent.click(await screen.findByRole("button", { name: /^Song 1/ }));
    const sheet = within(await screen.findByRole("dialog", { name: "Song 1" }));
    expect(sheet.getByText("Won 4 of its 6 duels, 1 level.")).toBeInTheDocument();
    const places = within(await sheet.findByRole("list", { name: "Its place in each ranking" }));
    await waitFor(() => expect(places.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["You10001st", "Friends9003rd", "max9003rd", "Everyone6.12nd"]));
    expect(sheet.getByRole("link", { name: "Listen on Deezer" })).toHaveAttribute("href", "https://www.deezer.com/track/1");
  });

  test("the ratings can be hidden", async () => {
    act(() => preferences.set({ showRatings: false }));
    fakeApi(base);
    renderApp("/playlists/1");
    await screen.findByText("Song 1");
    expect(screen.queryByText("1000")).not.toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("navigation", { name: "Views" })).getByRole("link", { name: "Track by track" }));
    expect(await screen.findByRole("button", { name: "Play Song 1, ranked" })).toBeInTheDocument();
  });

  test("it starts over once confirmed", async () => {
    const calls = fakeApi({ ...base, "POST /playlists/import": () => ({ status: "imported", playlist: album({ playlist_id: 9 }), skipped: [], without_preview: [] }) });
    const router = renderApp("/playlists/1");
    await userEvent.click(await screen.findByRole("button", { name: "Options for Discovery" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Start over" }));
    expect(calls.some((c) => c.key === "POST /playlists/import")).toBe(false);
    await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Start over" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/playlists/9"));
    expect(calls.find((c) => c.key === "POST /playlists/import")?.body).toEqual({ link: "https://www.deezer.com/album/7", overwrite: true });
  });

  test("an album that I do not rank shows the ranking of my friends too", async () => {
    fakeApi({ ...base, "GET /playlists": () => [], "GET /friends/rankings": () => [ofMax, { ...ofMax, ...zoe, playlist_id: 30 }], "GET /friends/together": () => ({ people: [max, zoe], tracks: rows(2, 3, 1) }) });
    renderApp("/albums/7");
    await userEvent.click(within(await screen.findByRole("navigation", { name: "Views" })).getByRole("link", { name: "Friends" }));
    expect(await screen.findByText("max and zoe")).toBeInTheDocument();
    expect(line("Song 2")).toHaveTextContent("1000");
  });
});

test("a friend is asked to rank my music, and it can be taken back", async () => {
  let sent: object[] = [];
  const asks = () => ({ received: [], sent });
  const calls = fakeApi({
    ...base,
    "GET /invites/asks": asks,
    "POST /playlists/1/invites": () => ({ token: "abcdefgh", answers: [], has_more: false }),
    "POST /playlists/1/asks": () => ((sent = [{ playlist_id: 1, user_id: 3 }]), asks()),
    "DELETE /playlists/1/asks/3": () => ((sent = []), asks()),
  });
  renderApp("/playlists/1");
  await userEvent.click(await screen.findByRole("button", { name: "Share" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Who else should rank it?" }));
  // Whoever ranks it already: there is only to look.
  await userEvent.click(await dialog.findByRole("button", { name: "max, Ranked it" }));
  expect(dialog.getByRole("link", { name: "See their ranking" })).toHaveAttribute("href", "/playlists/20");
  await userEvent.click(dialog.getByRole("button", { name: "zoe" }));
  expect(dialog.getByRole("button", { name: "As a group" })).toBeInTheDocument();
  await userEvent.click(dialog.getByRole("button", { name: "Ask zoe" }));
  await userEvent.click(await dialog.findByRole("button", { name: "zoe, Asked" }));
  await userEvent.click(dialog.getByRole("button", { name: "Take back what you asked" }));
  expect(await dialog.findByRole("button", { name: "zoe" })).toBeInTheDocument();
  expect(calls.filter((c) => c.key.includes("/asks") && !c.key.startsWith("GET"))).toHaveLength(2);
});

test("many friends are searched by the start of their name", async () => {
  const many = ["Éva", "Hugo", "Inès", "Jade", "Karl", "Léo", "Nina", "Omar", "Paul", "Eliott"].map((username, i) => ({ ...zoe, user_id: 100 + i, code: `friend${i}`, username }));
  fakeApi({ ...base, "GET /friends": () => ({ friends: many, received: [], sent: [] }), "POST /playlists/1/invites": () => ({ token: "abcdefgh", answers: [] }) });
  renderApp("/playlists/1");
  await userEvent.click(await screen.findByRole("button", { name: "Share" }));
  const list = within(await screen.findByRole("list", { name: "Your friends" }));
  await userEvent.type(screen.getByRole("searchbox", { name: "Search my friends" }), "e");
  expect(list.getAllByRole("button").map((b) => b.getAttribute("aria-label")).sort()).toEqual(["Eliott", "Éva"]);
  await userEvent.type(screen.getByRole("searchbox", { name: "Search my friends" }), "zz");
  expect(screen.getByText("Nobody by that name")).toBeInTheDocument();
});

describe("the search", () => {
  const found = { album_id: 8, title: "Discovery Live", artist: "Someone", picture_med: null, picture_big: null, nb_people: 2, nb_friends: 0 };
  const search = { ...base, "GET /albums": () => [found], "GET /albums/deezer": () => [], "GET /friends/search": () => [zoe], "GET /albums/8": () => ({ ...everyone, album_id: 8 }) };

  test("finds my music, people and albums, and remembers what was opened", async () => {
    fakeApi(search);
    renderApp("/albums");
    await userEvent.type(await screen.findByRole("searchbox"), "disco");
    expect(within(await screen.findByRole("region", { name: "In your music" })).getByRole("link", { name: "Discovery" })).toHaveAttribute("href", "/playlists/1");
    expect(within(await screen.findByRole("region", { name: "People" })).getByRole("link", { name: "zoe" })).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("region", { name: "Ranked on Choosy" })).getByRole("link", { name: "Discovery Live" }));
    await userEvent.click(within(screen.getByRole("navigation", { name: "Main" })).getByRole("link", { name: "Search" }));
    expect(within(await screen.findByRole("region", { name: "Lately" })).getByRole("link", { name: "Discovery Live" })).toBeInTheDocument();
  });

  test("a link of Deezer goes to the import, and one of an invitation opens it", async () => {
    fakeApi(search);
    const router = renderApp("/albums");
    await userEvent.click(await screen.findByRole("searchbox"));
    await userEvent.paste("Listen to this https://www.deezer.com/album/302127");
    expect(await screen.findByLabelText("Deezer link")).toHaveValue("https://www.deezer.com/album/302127");
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("searchbox"));
    await userEvent.paste(`${window.location.origin}/i/abcdefgh`);
    await waitFor(() => expect(router.state.location.pathname).toBe("/i/abcdefgh"));
  });
});

test("a song is found in all my music, with its place", async () => {
  fakeApi({ ...base, "GET /playlists/songs": () => [{ playlist_id: 1, title: "One More Time", artist: "Daft Punk", place: 3 }] });
  renderApp("/music");
  await userEvent.type(await screen.findByRole("searchbox"), "one more");
  const songs = within(await screen.findByRole("region", { name: "Songs" }));
  expect(songs.getByRole("link", { name: "One More Time" })).toHaveAttribute("href", "/playlists/1");
  expect(songs.getByText("3rd")).toBeInTheDocument();
});

test("a duel says when the first place is at stake", async () => {
  fakeApi({ ...base, "GET /matchups/next": () => ({ playlist_id: 1, is_pause: false, track_a: { ...contender(1), elo_rating: 1000, matches_played: 6 }, track_b: { ...contender(2), elo_rating: 950, matches_played: 6 } }) });
  renderApp("/playlists/1/duel");
  expect(await screen.findByText("First place at stake")).toBeInTheDocument();
});
