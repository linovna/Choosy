import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session, type Album } from "@choosy/shared/api";
import { fakeApi, playlist, renderApp, track } from "@/test/render";

const lea = { user_id: 1, code: "leacode", username: "lea", email: "lea@example.com", avatar_design: null, record_skin: null, eyes_skin: null, is_guest: false, is_suggested: true, visibility: "public" };
const album = (over: Partial<Album> = {}): Album => ({ album_id: 302127, title: "Discovery", artist: "Daft Punk", picture_med: null, picture_big: null, nb_people: 12, nb_friends: 0, ...over });
const homework = album({ album_id: 7, title: "Homework", nb_people: 0 });
const base = {
  "GET /users/me": () => lea,
  "GET /friends": () => ({ friends: [], received: [], sent: [] }),
  "GET /playlists": () => [],
  "GET /albums": () => [album()],
  "GET /albums/discover": () => [album()],
};
const ranking = (over = {}) => ({
  ...album(),
  release_date: "2001-03-07",
  people_needed: 5,
  nb_favourites: 0,
  tracks: [0.9, 0.52, 0.2, null].map((score, i) => ({ track: track(i + 1), score, tie_group: null })),
  ...over,
});

beforeEach(() => session.set("token"));
afterEach(() => vi.unstubAllGlobals());

test("typing finds the ranked albums, then all the others once it stops", async () => {
  const calls = fakeApi({ ...base, "GET /albums/deezer": () => [album(), homework] });
  const asked = () => calls.filter((c) => c.key === "GET /albums/deezer").length;
  renderApp("/albums");
  expect(await screen.findByRole("region", { name: "To discover" })).toBeInTheDocument();

  await userEvent.type(screen.getByRole("searchbox"), "daft punk");
  const here = within(await screen.findByRole("region", { name: "Ranked on Choosy" }));
  expect(here.getByRole("link", { name: "Discovery" })).toHaveAttribute("href", "/albums/302127");
  expect(here.getByText("Ranked by 12 people")).toBeInTheDocument();

  const others = within(await screen.findByRole("region", { name: "More albums" }));
  expect(await others.findByText("Not ranked yet", {}, { timeout: 3000 })).toBeInTheDocument();
  expect(others.queryByText("Discovery")).not.toBeInTheDocument();
  expect(asked()).toBe(1);

  // Back to the start: nothing is left of the search, and one letter is not worth asking Deezer.
  await userEvent.clear(screen.getByRole("searchbox"));
  expect(await screen.findByRole("region", { name: "To discover" })).toBeInTheDocument();
  expect(screen.queryByText("Not ranked yet")).not.toBeInTheDocument();
  await userEvent.type(screen.getByRole("searchbox"), "d");
  await new Promise((done) => setTimeout(done, 1000));
  expect(asked()).toBe(1);
});

test("an album I have is not shown as something new, except when only albums are asked for", async () => {
  const mine = playlist({ playlist_id: 3, kind: "album", deezer_id: 302127, title: "Discovery", role: "owner" });
  fakeApi({ ...base, "GET /playlists": () => [mine], "GET /albums": () => [album(), homework], "GET /albums/discover": () => [album(), homework], "GET /albums/deezer": () => [album(), homework] });
  renderApp("/albums");
  const ranked = within(await screen.findByRole("region", { name: "To discover" }));
  expect(await ranked.findByText("Homework")).toBeInTheDocument();
  await waitFor(() => expect(ranked.queryByText("Discovery")).not.toBeInTheDocument());

  await userEvent.type(screen.getByRole("searchbox"), "d");
  const known = within(await screen.findByRole("region", { name: "In your music" }));
  expect(known.getByText("Discovery")).toBeInTheDocument();
  expect(within(await screen.findByRole("region", { name: "Ranked on Choosy" })).queryByText("Discovery")).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Albums" }));
  expect(within(await screen.findByRole("region", { name: "Ranked on Choosy" })).getByText("Discovery")).toBeInTheDocument();
});

test("an album only a friend ranks opens, with their face", async () => {
  fakeApi({
    ...base,
    "GET /friends": () => ({ friends: [{ user_id: 2, code: "maxcode", username: "max", avatar_design: null, record_skin: null }], received: [], sent: [] }),
    "GET /albums/discover": () => [album({ nb_people: 0, nb_friends: 1 })],
    "GET /albums/302127": () => ranking({ nb_people: 0, nb_friends: 1 }),
    "GET /friends/rankings": () => [{ user_id: 2, code: "maxcode", username: "max", avatar_design: null, record_skin: null, playlist_id: 8, nb_comparisons: 3, placement_progress: 0.2 }],
  });
  renderApp("/albums");
  expect(await screen.findByText("Ranked by 1 friend")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("link", { name: "Discovery" }));
  expect(await screen.findByText("1 friend ranked it")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "max's ranking" })).toHaveAttribute("href", "/playlists/8");
});

test("more albums come after the first ones, until all have been shown", async () => {
  const draws = [[album()], [album(), homework], [homework]];
  const calls = fakeApi({ ...base, "GET /albums/discover": () => draws.shift() ?? [] });
  renderApp("/albums");
  const drawn = within(await screen.findByRole("region", { name: "To discover" }));
  await userEvent.click(await screen.findByRole("button", { name: "See more" }));
  expect(await drawn.findByText("Homework")).toBeInTheDocument();
  expect(drawn.getAllByRole("link").map((link) => link.textContent)).toEqual(["Discovery", "Homework"]);
  await userEvent.click(screen.getByRole("button", { name: "See more" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "See more" })).not.toBeInTheDocument());
  expect(calls.filter((c) => c.key === "GET /albums/discover")).toHaveLength(3);
});

test("nothing anywhere says so", async () => {
  fakeApi({ ...base, "GET /albums": () => [], "GET /albums/deezer": () => [] });
  renderApp("/albums?q=qwzx");
  expect(await screen.findByText("No album matches “qwzx”.")).toBeInTheDocument();
});

test("the side bar starts the search afresh, and leaving forgets what was being typed", async () => {
  fakeApi(base);
  const router = renderApp("/albums?q=daft");
  expect(await screen.findByRole("searchbox")).toHaveValue("daft");
  const nav = within(screen.getByRole("navigation", { name: "Main" }));
  await userEvent.click(nav.getByRole("link", { name: "Search" }));
  await waitFor(() => expect(screen.getByRole("searchbox")).toHaveValue(""));
  await userEvent.type(screen.getByRole("searchbox"), "x");
  await userEvent.click(nav.getByRole("link", { name: "Collection" }));
  await new Promise((done) => setTimeout(done, 400));
  expect(router.state.location.pathname).toBe("/collection");
});

test("an album nobody ranked starts with its first duel", async () => {
  const calls = fakeApi({
    ...base,
    "GET /albums": () => [],
    "GET /albums/deezer": () => [homework],
    "POST /playlists/import": () => ({ status: "imported", playlist: playlist({ playlist_id: 3, kind: "album", deezer_id: 7 }), skipped: [], without_preview: [] }),
  });
  const router = renderApp("/albums");
  await userEvent.type(await screen.findByRole("searchbox"), "homework{Enter}");
  await userEvent.click(await screen.findByRole("button", { name: "Rank Homework" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/playlists/3/duel"));
  expect(router.state.location.state).toEqual({ from: "/albums?q=homework" });
  expect(calls.find((c) => c.key === "POST /playlists/import")?.body).toEqual({ link: "https://www.deezer.com/album/7", overwrite: false });
});

test("a search Deezer refuses says why", async () => {
  fakeApi({ ...base, "GET /albums/deezer": () => Response.json({ detail: "Deezer is receiving too many requests" }, { status: 503 }) });
  renderApp("/albums?q=daft");
  expect(await screen.findByRole("alert")).toHaveTextContent("Deezer is receiving too many requests");
});

test("an album shows how everyone ranks it", async () => {
  fakeApi({ ...base, "GET /albums/302127": () => ranking() });
  renderApp("/albums/302127");
  expect(await screen.findByText("Daft Punk, 2001")).toBeInTheDocument();
  const rows = within(screen.getByRole("region", { name: "Tracks" })).getAllByRole("listitem");
  expect(rows.map((row) => row.textContent)).toEqual(["1Song 1Artist 19.3 out of 10", "2Song 2Artist 25.2 out of 10", "3Song 3Artist 31.7 out of 10", "–Song 4Artist 4–"]);
  expect(screen.getByRole("button", { name: "Rank this album" })).toBeInTheDocument();
});

test("an album shows the ties and the favourite of everyone", async () => {
  const tracks = [0.9, 0.52, 0.5].map((score, i) => ({ track: track(i + 1), score, tie_group: i ? 1 : null }));
  fakeApi({ ...base, "GET /albums/302127": () => ranking({ nb_favourites: 1, tracks }) });
  renderApp("/albums/302127");
  expect(await screen.findByRole("region", { name: "Everyone's favourite" })).toBeInTheDocument();
  const rows = within(screen.getByRole("region", { name: "Tracks" })).getAllByRole("listitem");
  expect(rows.map((row) => within(row).queryByText("Tied for now") !== null)).toEqual([true, true]);
  expect(rows[0]).toHaveTextContent(/2Song 2/);
  expect(within(screen.getByRole("region", { name: "Everyone's favourite" })).getByText("Song 1")).toBeInTheDocument();
  expect(screen.getByText(/more rankings will tell them apart/)).toBeInTheDocument();
});

test("several favourites of everyone share the banner", async () => {
  const tracks = [0.9, 0.88, 0.4].map((score, i) => ({ track: track(i + 1), score, tie_group: i < 2 ? 1 : null }));
  fakeApi({ ...base, "GET /albums/302127": () => ranking({ nb_favourites: 2, tracks }) });
  renderApp("/albums/302127");
  const banner = await screen.findByRole("region", { name: "Everyone's favourites" });
  expect(within(banner).getAllByRole("listitem").map((row) => row.textContent)).toEqual(["Song 19.3 out of 10", "Song 29.1 out of 10"]);
  expect(within(banner).getByRole("button", { name: "Play Song 2" })).toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Tracks" })).getAllByRole("listitem")).toHaveLength(1);
});

test("too few people: the tracks, without any score", async () => {
  fakeApi({
    ...base,
    "GET /playlists": () => [playlist({ playlist_id: 2, kind: "album", deezer_id: 302127, title: "Discovery" })],
    "GET /albums/302127": () => ranking({ nb_people: 1, tracks: [{ track: track(1), score: null, tie_group: null }] }),
  });
  renderApp("/albums/302127");
  expect(await screen.findByText(/appears once 5 people/)).toBeInTheDocument();
  // How many they are shows from two on.
  expect(screen.queryByText(/ranks? this album/)).not.toBeInTheDocument();
  expect(await screen.findByRole("link", { name: "Your ranking" })).toHaveAttribute("href", "/playlists/2");
});

test("an album that nobody ranks opens on its songs", async () => {
  fakeApi({
    ...base,
    "GET /albums/deezer": () => [homework],
    "GET /albums/7": () => ranking({ album_id: 7, title: "Homework", nb_people: 0, tracks: [{ track: track(1), score: null, tie_group: null }] }),
  });
  renderApp("/albums?q=homework");
  await userEvent.click(await screen.findByRole("link", { name: "Homework" }, { timeout: 3000 }));
  expect(await screen.findByText("Song 1")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Rank this album" })).toBeInTheDocument();
});

test("the search shows one kind of result only, kept in the address", async () => {
  const people = ["max", "maxime", "maxence", "maxou"].map((username, i) => ({ user_id: i + 2, code: `${username}code`, username, avatar_design: null, record_skin: null, relation: "none" }));
  const group = { code: "maxfans", name: "Max fans", is_open: true, music: null, people: [], nb_people: 2 };
  const calls = fakeApi({ ...base, "GET /albums/deezer": () => [homework], "GET /friends/search": () => people, "GET /groups/search": () => [group] });
  const router = renderApp("/albums?q=max");
  const chip = (name: string) => within(screen.getByRole("group", { name: "Show" })).getByRole("button", { name });
  expect(await within(await screen.findByRole("region", { name: "People" })).findAllByRole("listitem")).toHaveLength(3);
  expect(await screen.findByRole("link", { name: "Max fans" })).toHaveAttribute("href", "/groups/maxfans");
  await userEvent.click(chip("People"));
  expect(router.state.location.search).toBe("?q=max&only=people");
  expect(within(screen.getByRole("region", { name: "People" })).getAllByRole("listitem")).toHaveLength(4);
  expect(screen.queryByRole("region", { name: "More albums" })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Max fans" })).not.toBeInTheDocument();
  await userEvent.click(chip("Albums"));
  expect(await screen.findByRole("region", { name: "More albums" })).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "People" })).not.toBeInTheDocument();
  await userEvent.click(chip("Your music"));
  expect(screen.getByText("Nothing in your music matches “max”.")).toBeInTheDocument();
  expect(calls.length).toBeGreaterThan(0);
});
