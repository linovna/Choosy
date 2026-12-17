import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session } from "@/lib/api";
import { fakeApi, playlist, renderApp, track } from "@/test/render";

const lea = { user_id: 1, username: "lea", email: "lea@example.com", avatar_url: null, avatar_design: null, is_guest: false, is_suggested: true, visibility: "public" };
const row = (id: number, elo_rating: number, matches_played = 3) => ({ track: track(id), position: id, elo_rating, matches_played, wins: 0, losses: 0, draws: 0, doubt: 50, tie_group: null, one_in: null });
const day = "2026-12-17T10:00:00Z";

beforeEach(() => session.set("token"));
afterEach(() => vi.unstubAllGlobals());

const open = (path: string, over: Parameters<typeof playlist>[0]) =>
  fakeApi({
    "GET /users/me": () => lea,
    "GET /friends": () => ({ friends: [], received: [], sent: [] }),
    "GET /playlists": () => [],
    "GET /playlists/1": () => playlist(over),
    "GET /playlists/1/tracks": () => [1, 2, 3, 4, 5, 6].map((id) => row(id, 1000 - id)).concat(row(7, 800, 0)),
    "GET /playlists/1/history": () => ({
      duels: [0, 1],
      dates: [day, day],
      ratings: Object.fromEntries([1, 2, 3, 4, 5, 6].map((id) => [id, [800, 1000 - id]])),
    }),
  }) && renderApp(path);

test("draws the five best tracks, and those that are chosen", async () => {
  open("/playlists/1", { nb_comparisons: 1 });
  await userEvent.click(await screen.findByRole("link", { name: "History" }));
  const list = within(await screen.findByRole("list", { name: "Tracks to draw" }));
  // Not the one without any duel.
  expect(list.getAllByRole("button")).toHaveLength(6);
  expect(list.getAllByRole("button", { pressed: true })).toHaveLength(5);
  await userEvent.click(list.getByRole("button", { name: /Song 6/ }));
  expect(list.getByRole("button", { name: /Song 6/, pressed: true })).toBeInTheDocument();
  await userEvent.click(list.getByRole("button", { name: /Song 1/ }));
  expect(list.getByRole("button", { name: /Song 1/, pressed: false })).toBeInTheDocument();
});

test.each([{ nb_comparisons: 0 }, { nb_comparisons: 9, role: "viewer" as const }])("is not there with %o", async (over) => {
  open("/playlists/1/history", over);
  await screen.findByRole("region", { name: "Tracks" });
  expect(screen.queryByRole("link", { name: "History" })).not.toBeInTheDocument();
});
