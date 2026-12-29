import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { focusManager } from "@tanstack/react-query";
import { session, type DeezerList } from "@choosy/shared/api";
import { MAX_PICKS } from "@/pages/deezer-profile";
import { contender, fakeApi, playlist, renderApp } from "@/test/render";

beforeEach(() => session.set("token"));
afterEach(() => vi.unstubAllGlobals());

const list = (id: number, over: Partial<DeezerList> = {}): DeezerList => ({
  kind: "album", deezer_id: id, title: `Album ${id}`, author: `Artist ${id}`, nb_tracks: 10, picture_med: null, picture_big: null, is_followed: false, ...over,
});

const PROFILE = {
  deezer_id: 2529,
  name: "dadbond",
  albums: Array.from({ length: MAX_PICKS + 5 }, (_, i) => list(i + 1)),
  playlists: [list(1, { kind: "playlist", title: "Ski", author: "dadbond" }), list(2, { kind: "playlist", title: "Hits", author: "Deezer", is_followed: true })],
};

/** Someone who already ranks the first album. `known`: their profile is already remembered. */
function setup(path: string, { known = true, refused = [] as string[] } = {}) {
  const calls = fakeApi({
    "GET /users/me": () => ({ user_id: 1, code: "leacode", username: "lea", email: "lea@example.com", avatar_design: null, record_skin: null, eyes_skin: null, is_guest: false, deezer_profile_id: known ? 2529 : null }),
    "GET /playlists": () => [playlist({ playlist_id: 1, kind: "album", deezer_id: 1, title: "Album 1" })],
    "GET /users/me/deezer-profile": () => PROFILE,
    "PUT /users/me/deezer-profile": () => PROFILE,
    "DELETE /users/me/deezer-profile": () => null,
    "POST /playlists/link": () => ({ kind: "profile", deezer_id: 2529 }),
    "POST /playlists/import": (body) => {
      const { link } = body as { link: string };
      if (refused.some((end) => link.endsWith(end))) return Response.json({ detail: "Deezer is busy" }, { status: 503 });
      return { status: "imported", playlist: playlist({ playlist_id: 50 }), skipped: [], without_preview: [] };
    },
    "GET /matchups/next": () => ({ playlist_id: 50, track_a: contender(1), track_b: contender(2), dose_done: false }),
  });
  return { router: renderApp(path), calls, imports: () => calls.filter((c) => c.key === "POST /playlists/import").map((c) => (c.body as { link: string }).link) };
}

const tile = (name: string) => screen.findByRole("button", { name });
const start = () => screen.getByRole("button", { name: /^Start ranking/ });

test("the link of a profile opens what it holds, without asking Deezer twice", async () => {
  const { router, calls } = setup("/", { known: false });
  await userEvent.click(await screen.findByRole("button", { name: "Import" }));
  await userEvent.type(await screen.findByLabelText("Deezer link"), "https://link.deezer.com/s/abc{Enter}");
  expect(await tile("Album 2 by Artist 2")).toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/import");
  expect(calls.find((c) => c.key === "PUT /users/me/deezer-profile")?.body).toEqual({ deezer_id: 2529 });
  expect(calls.some((c) => c.key === "GET /users/me/deezer-profile")).toBe(false);
});

test("a remembered profile is one touch away in the dialog", async () => {
  const { router } = setup("/");
  await userEvent.click(await screen.findByRole("button", { name: "Import" }));
  await userEvent.click(await screen.findByRole("button", { name: "Pick from my profile" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/import"));
});

test("nothing is picked at first, then albums and playlists are imported in the order of the touches", async () => {
  const { router, imports } = setup("/import");
  await userEvent.click(await tile("Album 3 by Artist 3"));
  await userEvent.click(screen.getByRole("button", { name: /^Playlists/ }));
  await userEvent.click(await tile("Ski by dadbond"));
  expect(screen.queryByText("Hits")).not.toBeInTheDocument();
  expect(start()).toHaveTextContent("2");
  await userEvent.click(start());
  await waitFor(() => expect(router.state.location.pathname).toBe("/playlists/50/duel"));
  expect(imports()).toEqual(["https://www.deezer.com/album/3", "https://www.deezer.com/playlist/1"]);
});

test("a playlist made public meanwhile is there on the way back, and what was picked stays so", async () => {
  const now = Date.now();
  const { calls } = setup("/import");
  await userEvent.click(await tile("Album 3 by Artist 3"));
  const reads = () => calls.filter((c) => c.key === "GET /users/me/deezer-profile").length;
  const later = vi.spyOn(Date, "now").mockReturnValue(now + 15_000);
  const { albums } = PROFILE;
  PROFILE.albums = [list(99), ...albums];
  focusManager.setFocused(false);
  focusManager.setFocused(true);
  expect(await tile("Album 99 by Artist 99")).toHaveAttribute("aria-pressed", "false");
  expect(reads()).toBe(2);
  expect(await tile("Album 3 by Artist 3")).toHaveAttribute("aria-pressed", "true");
  PROFILE.albums = albums;
  focusManager.setFocused(undefined);
  later.mockRestore();
});

test("what is already there cannot be picked", async () => {
  setup("/import");
  await userEvent.click(await tile("Album 1 by Artist 1, In your music"));
  expect(start()).toBeDisabled();
});

test("the limit is told once reached", async () => {
  setup("/import");
  for (let i = 2; i < MAX_PICKS + 2; i++) await userEvent.click(await tile(`Album ${i} by Artist ${i}`));
  expect(screen.getByText(/plenty/)).toBeInTheDocument();
  const next = await tile(`Album ${MAX_PICKS + 2} by Artist ${MAX_PICKS + 2}`);
  await userEvent.click(next);
  expect(next).toHaveAttribute("aria-pressed", "false");
});

test("the search counts what it finds in each group", async () => {
  setup("/import");
  await userEvent.type(await screen.findByRole("searchbox"), "ski");
  expect(await screen.findByText(/Nothing matches/)).toBeInTheDocument();
  expect(within(screen.getByRole("button", { name: /^Playlists/ })).getByText("1")).toBeInTheDocument();
});

test("what Deezer refuses is named, and the rest starts", async () => {
  const { router } = setup("/import", { refused: ["/album/2"] });
  await userEvent.click(await tile("Album 2 by Artist 2"));
  await userEvent.click(await tile("Album 3 by Artist 3"));
  await userEvent.click(start());
  await waitFor(() => expect(router.state.location.pathname).toBe("/playlists/50/duel"));
  expect(await screen.findByText(/Not imported: Album 2/)).toBeInTheDocument();
});

test("the profile can be forgotten", async () => {
  const { router, calls } = setup("/import");
  await userEvent.click(await screen.findByRole("button", { name: "Forget" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/"));
  expect(calls.some((c) => c.key === "DELETE /users/me/deezer-profile")).toBe(true);
});
