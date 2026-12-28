import { screen, within } from "@testing-library/react";
import { session } from "@choosy/shared/api";
import { fakeApi, playlist, renderApp, track } from "@/test/render";

const lea = { user_id: 1, code: "leacode", username: "lea", email: "lea@example.com", avatar_url: null, avatar_design: null, record_skin: null, eyes_skin: null, is_guest: false, is_suggested: true, visibility: "public" };
const row = (id: number, elo_rating: number, matches_played: number) => ({ track: track(id), elo_rating, matches_played, wins: 0, losses: 0, draws: 0, doubt: 50, tie_group: null, one_in: null });
const open = (over: Parameters<typeof playlist>[0], tracks: object[]) => {
  fakeApi({
    "GET /users/me": () => lea,
    "GET /friends": () => ({ friends: [], received: [], sent: [] }),
    "GET /playlists": () => [],
    "GET /playlists/1": () => playlist(over),
    "GET /playlists/1/tracks": () => tracks,
  });
  renderApp("/playlists/1");
};

beforeEach(() => session.set("token"));
afterEach(() => vi.unstubAllGlobals());

test("the songs without a duel are last, in grey, with a dash, and the places go on without them", async () => {
  open({ nb_comparisons: 2, nb_people: 1277 }, [row(1, 830, 2), row(2, 800, 0), row(3, 770, 2)]);
  const rows = within(await screen.findByRole("region", { name: "Tracks" })).getAllByRole("listitem");
  expect(rows.map((line) => /^(\d|–)Song \d/.exec(line.textContent)?.[0])).toEqual(["1Song 1", "2Song 3", "–Song 2"]);
  expect(within(rows[2]!).getByRole("img", { name: "Not in a duel yet" })).toBeInTheDocument();
  expect(within(rows[2]!).getByText("Song 2")).toHaveClass("text-muted-foreground");
  expect(within(rows[1]!).getByText("Song 3")).not.toHaveClass("text-muted-foreground");
  // How many people rank it: short to look at, whole to read.
  expect(screen.getByText("1.3K")).toBeInTheDocument();
  expect(screen.getByText("1,277 people rank this playlist")).toBeInTheDocument();
});

test("before the first duel, no song is set apart, and I alone am not a number of people", async () => {
  open({ nb_comparisons: 0, nb_people: 1 }, [row(1, 800, 0), row(2, 800, 0)]);
  expect(await screen.findByText("Song 1")).not.toHaveClass("text-muted-foreground");
  expect(screen.queryByText(/rank this playlist/)).toBeNull();
});
