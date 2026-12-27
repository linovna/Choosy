import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session } from "@choosy/shared/api";
import { fakeApi, playlist, renderApp, track } from "@/test/render";

const lea = { user_id: 1, code: "leacode", username: "lea", email: "lea@example.com", avatar_url: null, avatar_design: null, record_skin: null, eyes_skin: null, is_guest: false, is_suggested: true, visibility: "public" };
const album = (over = {}) => playlist({ playlist_id: 2, kind: "album", deezer_id: 302127, title: "Discovery", artist: "Daft Punk", release_date: "2001-03-07", ...over });
const base = {
  "GET /users/me": () => lea,
  "GET /friends": () => ({ friends: [], received: [], sent: [] }),
  "GET /playlists/2/tracks": () => [],
};

beforeEach(() => session.set("token"));
afterEach(() => vi.unstubAllGlobals());

test("albums and playlists are apart in your music", async () => {
  fakeApi({ ...base, "GET /playlists": () => [playlist(), album()] });
  renderApp("/music");
  const albums = within(await screen.findByRole("region", { name: "Albums" }));
  expect(albums.getByRole("link", { name: "Discovery" })).toHaveAttribute("href", "/playlists/2");
  expect(albums.getByText("Daft Punk")).toBeInTheDocument();
  expect(albums.queryByText("Road trip")).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("link", { name: /^Playlists\s*1$/ }));
  expect(within(screen.getByRole("region", { name: "Playlists" })).getByRole("link", { name: "Road trip" })).toBeInTheDocument();
});

test("an album shows its artist, and no update date", async () => {
  const calls = fakeApi({ ...base, "GET /playlists": () => [album()], "GET /playlists/2": () => album(), "PATCH /playlists/2": () => album() });
  renderApp("/playlists/2");
  expect(await screen.findByText("Daft Punk, 2001")).toBeInTheDocument();
  // Its songs are few: one finds them by looking.
  expect(screen.queryByRole("searchbox")).toBeNull();
  // Its title and its cover are the same for everyone.
  await userEvent.click(screen.getByRole("button", { name: "Options for Discovery" }));
  const hide = await screen.findByRole("menuitem", { name: "Hide from profile" });
  expect(screen.queryByText(/^Last time/)).not.toBeInTheDocument();
  expect(screen.queryByRole("menuitem", { name: "Edit" })).not.toBeInTheDocument();
  await userEvent.click(hide);
  await waitFor(() => expect(calls.find((c) => c.key === "PATCH /playlists/2")?.body).toEqual({ is_hidden: true }));
});

test("the ranking of everyone opens next to one's own", async () => {
  fakeApi({
    ...base,
    "GET /playlists": () => [album()],
    "GET /playlists/2": () => album({ nb_people: 12 }),
    "GET /albums/302127": () => ({
      album_id: 302127, title: "Discovery", artist: "Daft Punk", picture_med: null, picture_big: null, release_date: null,
      nb_people: 12, nb_friends: 0, people_needed: 5, nb_favourites: 0, tracks: [{ track: track(1), score: 0.9, tie_group: null }],
    }),
  });
  renderApp("/playlists/2");
  await userEvent.click(await screen.findByRole("link", { name: "Everyone" }));
  expect(await screen.findByText("9.3")).toBeInTheDocument();
  expect(screen.getByText("12 people rank this album")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Rank" })).toBeInTheDocument();
});

test("a visitor ranks the same album, not the playlist with that number", async () => {
  const calls = fakeApi({
    ...base,
    "GET /playlists": () => [],
    "GET /playlists/2": () => album({ owner: { user_id: 2, code: "maxcode", username: "max", avatar_url: null, avatar_design: null, record_skin: null }, role: "viewer" }),
    "POST /playlists/import": () => ({ status: "imported", playlist: album({ playlist_id: 3 }), skipped: [], without_preview: [] }),
  });
  const router = renderApp("/playlists/2");
  await userEvent.click(await screen.findByRole("button", { name: "Rank it too" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/playlists/3"));
  expect(calls.find((c) => c.key === "POST /playlists/import")?.body).toEqual({ link: "https://www.deezer.com/album/302127", overwrite: false });
});

test("the import dialog starts afresh each time", async () => {
  fakeApi({
    ...base,
    "GET /playlists": () => [album()],
    "POST /playlists/link": () => ({ kind: "album", deezer_id: 302127 }),
    "POST /playlists/import": () => ({ status: "exists", playlist: album(), skipped: [], without_preview: [] }),
  });
  renderApp("/");
  await userEvent.click(await screen.findByRole("button", { name: "Import music" }));
  await userEvent.type(await screen.findByLabelText("Deezer link"), "https://www.deezer.com/album/302127{Enter}");
  expect(await screen.findByRole("dialog", { name: "You already have this album" })).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  await userEvent.click(screen.getByRole("button", { name: "Import music" }));
  expect(await screen.findByLabelText("Deezer link")).toHaveValue("");
});

test("a playlist shows who made it on Deezer", async () => {
  fakeApi({ ...base, "GET /playlists": () => [playlist({ creator: "Deezer Charts" })], "GET /playlists/1": () => playlist({ creator: "Deezer Charts" }), "GET /playlists/1/tracks": () => [] });
  renderApp("/playlists/1");
  expect(await screen.findByText("Deezer Charts")).toBeInTheDocument();
});

describe("the chart of an album", () => {
  const row = (id: number, position: number, elo_rating: number, matches_played = 6) => ({ track: track(id), position, elo_rating, matches_played, wins: 0, losses: 0, draws: 0 });
  const rows = [row(3, 1, 900), row(1, 4, 850), row(2, 2, 800, 0), row(4, 3, 700)];
  const open = (over: Parameters<typeof album>[0]) => {
    fakeApi({ ...base, "GET /playlists": () => [album(over)], "GET /playlists/2": () => album(over), "GET /playlists/2/tracks": () => rows });
    renderApp("/playlists/2");
  };

  test("follows the order of the album, not the ranking", async () => {
    open({ nb_comparisons: 9, placement_progress: 0.9 });
    await userEvent.click(await screen.findByRole("link", { name: "Track by track" }));
    expect(screen.queryByRole("region", { name: "Tracks" })).not.toBeInTheDocument();
    const chart = within(await screen.findByRole("region", { name: "Track by track" }));
    expect(chart.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual([
      "Play Song 3, rated 900",
      "Play Song 2, not ranked yet",
      "Play Song 4, rated 700",
      "Play Song 1, rated 850",
    ]);
    await userEvent.hover(chart.getByRole("button", { name: /Song 1,/ }));
    expect(chart.getByRole("status")).toHaveTextContent("Song 1 850");
  });

  test.each([{ placement_progress: 0.3 }, { placement_progress: 1, kind: "playlist" as const }])("is not there with %o", async (over) => {
    open({ nb_comparisons: 9, ...over });
    await screen.findByRole("region", { name: "Tracks" });
    expect(screen.queryByRole("link", { name: "Track by track" })).not.toBeInTheDocument();
  });
});

test("its owner changes the look of a record by touching it on the cover", async () => {
  const gold = playlist({ placement_progress: 1, nb_rounds: 5, record_progress: 0 });
  fakeApi({
    ...base,
    "GET /playlists": () => [gold],
    "GET /playlists/1": () => gold,
    "GET /playlists/1/tracks": () => [],
    "GET /skins": () => [{ name: "classic", how: null, is_earned: true, is_new: false }],
  });
  renderApp("/playlists/1");
  await userEvent.click(await screen.findByRole("button", { name: "Skin of the record" }));
  expect(await screen.findByRole("radiogroup", { name: "Skin of this record" })).toBeInTheDocument();
});

test("a ranking without a record has nothing to dress", async () => {
  fakeApi({ ...base, "GET /playlists": () => [playlist()], "GET /playlists/1": () => playlist(), "GET /playlists/1/tracks": () => [] });
  renderApp("/playlists/1");
  expect(await screen.findByRole("heading", { name: "Road trip" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Skin of the record" })).not.toBeInTheDocument();
});
