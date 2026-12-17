import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session } from "@/lib/api";
import { CATEGORIES, FIRST_ALBUMS, MAX_PICKS } from "@/lib/first-albums";
import { coverUrl } from "@/lib/sample-duels";
import { contender, fakeApi, playlist, renderApp } from "@/test/render";

// Called once by each album drawn.
vi.mock("@/lib/sample-duels", { spy: true });

beforeEach(() => session.set("token"));
afterEach(() => vi.unstubAllGlobals());

/** Someone without any album. `refused`: the Deezer ids whose import fails. `waiting`: the new list never comes. */
function setup(refused: number[] = [], waiting = false) {
  const mine: ReturnType<typeof playlist>[] = [];
  const calls = fakeApi({
    "GET /users/me": () => ({ user_id: 1, username: "lea", email: "lea@example.com", avatar_url: null, avatar_design: null, record_skin: null, eyes_skin: null, is_guest: false }),
    // Slower than the opening of the duel, once there is something.
    "GET /playlists": () => new Promise((resolve) => !(waiting && mine.length > 0) && setTimeout(() => resolve(mine), mine.length > 0 ? 100 : 0)),
    "POST /playlists/import": (body) => {
      const id = Number((body as { link: string }).link.split("/").at(-1));
      if (refused.includes(id)) return Response.json({ detail: "Deezer is busy" }, { status: 503 });
      const album = playlist({ playlist_id: id, kind: "album" });
      mine.push(album);
      return { status: "imported", playlist: album, skipped: [], without_preview: [] };
    },
    "GET /matchups/next": () => ({ playlist_id: 1, track_a: contender(1), track_b: contender(2), dose_done: false }),
  });
  return { router: renderApp("/"), imports: () => calls.filter((c) => c.key === "POST /playlists/import").map((c) => c.body), calls };
}

const cover = (i: number) => screen.findByRole("button", { name: `${FIRST_ALBUMS[i]!.title} by ${FIRST_ALBUMS[i]!.artist}` });
const start = () => screen.getByRole("button", { name: /^Start ranking/ });
const link = (i: number) => ({ link: `https://www.deezer.com/album/${FIRST_ALBUMS[i]!.id}`, overwrite: false });

test("the albums picked are imported, and the first one opens on a duel", async () => {
  const { router, imports } = setup();
  await userEvent.click(await cover(2));
  await userEvent.click(await cover(0));
  await userEvent.click(await cover(1));
  await userEvent.click(await cover(1));
  await userEvent.click(start());
  await waitFor(() => expect(router.state.location.pathname).toBe(`/playlists/${FIRST_ALBUMS[2]!.id}/duel`));
  expect(imports()).toEqual([link(2), link(0)]);
});

test("the duel starts with what the import answered, and only the list is asked for again", async () => {
  // On a busy computer, the list would come before the duel opens, and the home page would ask for more.
  const { router, calls } = setup([], true);
  await userEvent.click(await cover(0));
  calls.length = 0;
  await userEvent.click(start());
  await waitFor(() => expect(router.state.location.pathname).toMatch(/duel$/));
  expect(await screen.findByText("Road trip")).toBeInTheDocument();
  await new Promise((resolve) => setTimeout(resolve, 250));
  expect(calls.map((c) => c.key).sort()).toEqual(["GET /matchups/next", "GET /playlists", "POST /playlists/import"]);
});

test("picking an album draws no other again", async () => {
  setup();
  const second = await cover(1);
  await userEvent.click(await cover(0));
  vi.mocked(coverUrl).mockClear();
  await userEvent.click(second);
  expect(second).toHaveAttribute("aria-pressed", "true");
  // Its own, and the colours of the page.
  expect(vi.mocked(coverUrl).mock.calls.length).toBeLessThanOrEqual(2);
});

test("nothing starts without an album, and no more than the maximum can be picked", async () => {
  setup();
  await cover(0);
  expect(start()).toBeDisabled();
  for (let i = 0; i < MAX_PICKS - 1; i++) await userEvent.click(await cover(i));
  expect(screen.queryByText(/plenty/)).not.toBeInTheDocument();
  await userEvent.click(await cover(MAX_PICKS - 1));
  expect(screen.getByText(/plenty/)).toBeInTheDocument();
  await userEvent.click(await cover(MAX_PICKS));
  expect(await cover(MAX_PICKS - 1)).toHaveAttribute("aria-pressed", "true");
  expect(await cover(MAX_PICKS)).toHaveAttribute("aria-pressed", "false");
});

test("an album that cannot be imported is named, and does not hold back the others", async () => {
  const { router } = setup([FIRST_ALBUMS[0]!.id]);
  await userEvent.click(await cover(0));
  await userEvent.click(await cover(1));
  await userEvent.click(start());
  await waitFor(() => expect(router.state.location.pathname).toBe(`/playlists/${FIRST_ALBUMS[1]!.id}/duel`));
  expect(await screen.findByText(new RegExp(`Not imported: ${FIRST_ALBUMS[0]!.title}`))).toBeInTheDocument();
});

test("when no album can be imported, the choice stays, with the reason", async () => {
  const { router } = setup([FIRST_ALBUMS[0]!.id]);
  await userEvent.click(await cover(0));
  await userEvent.click(start());
  expect(await screen.findByRole("alert")).toHaveTextContent("Deezer is busy");
  expect(router.state.location.pathname).toBe("/");
  expect(await cover(0)).toHaveAttribute("aria-pressed", "true");
});

test("a category shows its albums only, and keeps what was picked elsewhere", async () => {
  const { imports } = setup();
  const latin = FIRST_ALBUMS.filter((a) => a.styles.includes("latin"));
  await userEvent.click(await cover(0));
  expect(screen.queryByRole("button", { name: "Latin" })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "More categories" }));
  expect(screen.getByRole("button", { name: "Recent" })).toHaveFocus();
  await userEvent.click(screen.getByRole("button", { name: "Latin" }));
  expect(screen.getAllByRole("button", { name: / by / })).toHaveLength(latin.length);
  await userEvent.click(screen.getByRole("button", { name: `${latin[0]!.title} by ${latin[0]!.artist}` }));
  await userEvent.click(start());
  await waitFor(() => expect(imports()).toEqual([link(0), link(FIRST_ALBUMS.indexOf(latin[0]!))]));
});

test("no album is there twice, and every category has enough of them to fill a screen", () => {
  expect(new Set(FIRST_ALBUMS.map((a) => a.id)).size).toBe(FIRST_ALBUMS.length);
  for (const { has } of CATEGORIES) expect(FIRST_ALBUMS.filter(has).length).toBeGreaterThanOrEqual(12);
});
