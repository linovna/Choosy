import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session } from "@/lib/api";
import { fakeApi, playlist, renderApp } from "@/test/render";

const lea = { user_id: 1, username: "lea", email: "lea@example.com", avatar_url: null, is_guest: false, is_suggested: true, visibility: "public" };
const album = (over = {}) => playlist({ playlist_id: 2, kind: "album", deezer_id: 302127, title: "Discovery", artist: "Daft Punk", release_date: "2001-03-07", ...over });
const base = {
  "GET /users/me": () => lea,
  "GET /friends": () => ({ friends: [], received: [], sent: [] }),
  "GET /playlists/2/tracks": () => [],
};

beforeEach(() => session.set("token"));
afterEach(() => vi.unstubAllGlobals());

test("albums and playlists are apart on the home page", async () => {
  fakeApi({ ...base, "GET /playlists": () => [playlist(), album()] });
  renderApp("/");
  const albums = within(await screen.findByRole("region", { name: "Albums" }));
  expect(albums.getByRole("link", { name: "Discovery" })).toHaveAttribute("href", "/playlists/2");
  expect(albums.getByText("Daft Punk, 4 tracks")).toBeInTheDocument();
  expect(albums.queryByText("Road trip")).not.toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Playlists" })).getByRole("link", { name: "Road trip" })).toBeInTheDocument();
});

test("an album shows its artist, and no update date", async () => {
  const calls = fakeApi({ ...base, "GET /playlists": () => [album()], "GET /playlists/2": () => album(), "PATCH /playlists/2": () => album() });
  renderApp("/playlists/2");
  expect(await screen.findByText("Daft Punk, 2001")).toBeInTheDocument();
  expect(screen.queryByText(/^updated/)).not.toBeInTheDocument();
  expect(screen.getByPlaceholderText("Search in this album")).toBeInTheDocument();
  // Its title and its cover are the same for everyone.
  await userEvent.click(screen.getByRole("button", { name: "Options for Discovery" }));
  const hide = await screen.findByRole("menuitem", { name: "Hide from profile" });
  expect(screen.queryByRole("menuitem", { name: "Edit" })).not.toBeInTheDocument();
  await userEvent.click(hide);
  await waitFor(() => expect(calls.find((c) => c.key === "PATCH /playlists/2")?.body).toEqual({ is_hidden: true }));
});

test("a visitor ranks the same album, not the playlist with that number", async () => {
  const calls = fakeApi({
    ...base,
    "GET /playlists": () => [],
    "GET /playlists/2": () => album({ owner: { user_id: 2, username: "max", avatar_url: null }, role: "viewer" }),
    "POST /playlists/import": () => ({ status: "imported", playlist: album({ playlist_id: 3 }), skipped: [], without_preview: [] }),
  });
  const router = renderApp("/playlists/2");
  await userEvent.click(await screen.findByRole("button", { name: "Rank it too" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/playlists/3"));
  expect(calls.find((c) => c.key === "POST /playlists/import")?.body).toEqual({ playlist_url_or_id: "https://www.deezer.com/album/302127", overwrite: false });
});

test("the import dialog starts afresh each time", async () => {
  fakeApi({
    ...base,
    "GET /playlists": () => [album()],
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
