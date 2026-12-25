import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session, type MatchupResult, type MixKind, type MixMatchup } from "@choosy/shared/api";
import { recapOf } from "@choosy/shared/mix";
import { contender, fakeApi, playlist, renderApp, track } from "@/test/render";

vi.mock("@choosy/shared/result-pause", () => ({ RESULT_MS: 0, LAST_RESULT_MS: 0, LATE_CLICK_MS: 0 }));

const lea = { user_id: 1, code: "leacode", username: "lea", avatar_url: null, avatar_design: null, record_skin: null, eyes_skin: null, email: "lea@example.com", is_guest: false, is_suggested: true, visibility: "public" };
const discovery = playlist({ playlist_id: 1, title: "Discovery", nb_comparisons: 9, placement_progress: 0.9 });
const homework = playlist({ playlist_id: 2, title: "Homework" });

/** The nth duel, of one ranking then of the other. */
const duel = (n: number, kinds: MixKind[] = ["classic", "new"]): MixMatchup => ({
  playlist_id: (n % 2) + 1,
  track_a: contender(n * 10 + 1),
  track_b: contender(n * 10 + 2),
  dose_done: false,
  kinds,
});
const result = (n: number, over: Partial<MatchupResult> = {}): MatchupResult => ({
  comparison_id: n + 100,
  result: "A",
  rating_a_before: 800,
  rating_b_before: 800,
  rating_a_after: 850,
  rating_b_after: 750,
  nb_comparisons: n + 1,
  placement_progress: 0.5,
  nb_rounds: 0,
  next: null,
  ...over,
});

const base = {
  "GET /users/me": () => lea,
  "GET /playlists": () => [discovery, homework],
  "GET /playlists/1": () => discovery,
  "GET /playlists/2": () => homework,
  "GET /friends": () => ({ friends: [], received: [], sent: [] }),
  "GET /skins": () => [],
};
const prefer = async (n: number) => userEvent.click(await screen.findByRole("button", { name: `Prefer Song ${n * 10 + 1} by Artist ${n * 10 + 1}` }));

beforeEach(() => session.set("token"));
afterEach(() => vi.unstubAllGlobals());

test("a mix goes from one ranking to another, up to its recap, then to another one", { timeout: 30_000 }, async () => {
  let n = 0;
  let asked = 0;
  const calls = fakeApi({ ...base, "GET /matchups/mix": () => duel(asked++), "POST /matchups/result": () => result(n++), "DELETE /matchups/129": () => ({ ok: true }) });
  renderApp("/mix");
  expect(await screen.findByText("From Discovery")).toBeInTheDocument();
  await prefer(0);
  expect(await screen.findByText("From Homework")).toBeInTheDocument();
  expect(calls.find((c) => c.key === "POST /matchups/result")?.body).toMatchObject({ playlist_id: 1, track_a_id: 1, track_b_id: 2, result: "A" });
  // The one after it is asked for while this one is on screen.
  expect(calls.filter((c) => c.key === "GET /matchups/mix")).toHaveLength(3);
  expect(screen.getByRole("progressbar", { name: "Mix progress" })).toHaveAttribute("aria-valuenow", "3");
  for (let i = 1; i < 30; i++) await prefer(i);

  expect(await screen.findByRole("heading", { name: "That was your mix" })).toBeInTheDocument();
  expect(screen.getByText("30 duels in 2 rankings")).toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Rankings" })).getAllByRole("listitem")).toHaveLength(2);
  expect(within(screen.getByRole("region", { name: "Songs on the rise" })).getAllByRole("listitem")).toHaveLength(3);

  // Taking the last one back leaves the recap, and it comes again.
  await userEvent.click(screen.getByRole("button", { name: "Undo your last choice" }));
  await prefer(29);
  await userEvent.click(await screen.findByRole("button", { name: "Another mix" }));
  expect(await screen.findAllByRole("button", { name: /^Prefer / })).toHaveLength(2);
  expect(screen.getByRole("progressbar", { name: "Mix progress" })).toHaveAttribute("aria-valuenow", "0");
});

test("the kind of mix changes on the way, for one there is enough music for", async () => {
  const calls = fakeApi({ ...base, "GET /matchups/mix": () => duel(calls.filter((c) => c.key === "GET /matchups/mix").length - 1), "POST /matchups/result": () => result(1) });
  renderApp("/mix");
  await screen.findByText("From Discovery");
  await userEvent.click(screen.getByRole("button", { name: "Change mix: Your mix" }));
  expect(await screen.findByRole("menuitemradio", { name: /Your mix/ })).toBeChecked();
  expect(screen.getByRole("menuitemradio", { name: /Forgotten/ })).toHaveAttribute("aria-disabled", "true");
  await userEvent.click(screen.getByRole("menuitemradio", { name: /Something new/ }));
  // Neither the pair on screen nor the one that was ready: both were of the other mix.
  await prefer(2);
  expect(calls.find((c) => c.key === "POST /matchups/result")?.body).toMatchObject({ playlist_id: 1, track_a_id: 21 });
});

test("a skipped duel does not count, and a record is celebrated", async () => {
  let n = 0;
  let asked = 0;
  fakeApi({
    ...base,
    "GET /matchups/mix": () => duel(2 * asked++),
    "POST /matchups/result": () =>
      n++ === 0
        ? result(0, { result: "S", nb_comparisons: 9, placement_progress: 0.9 })
        : result(2, { nb_comparisons: 10, placement_progress: 1, nb_rounds: 5 }),
  });
  renderApp("/mix");
  await userEvent.click(await screen.findByRole("button", { name: /Skip/ }));
  await screen.findByRole("button", { name: /^Prefer Song 21 / });
  expect(screen.getByLabelText("0 of 30 duels")).toBeInTheDocument();
  await prefer(2);
  expect(await screen.findByRole("dialog")).toHaveTextContent(/Discovery/);
});

test("a record already celebrated is not celebrated again when its last answer is made stronger", async () => {
  let asked = 0;
  const calls = fakeApi({
    ...base,
    "GET /matchups/mix": () => duel(2 * asked++),
    "POST /matchups/result": () => result(2, { nb_comparisons: 10, placement_progress: 1, nb_rounds: 5 }),
  });
  renderApp("/mix");
  await prefer(0);
  await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Keep going" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  await userEvent.click(await screen.findByRole("button", { name: "Much better? Song 1" }));
  await waitFor(() => expect(calls.filter((c) => c.key === "POST /matchups/result")).toHaveLength(2));
  await screen.findByRole("button", { name: "Song 1: much better" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("the recap counts a song once in each ranking, and puts new records first", () => {
  const pair = (a: number, b: number) => ({ track_a: contender(a), track_b: contender(b) });
  const gold = { ...homework, placement_progress: 1, nb_rounds: 5 };
  const { rankings, risers } = recapOf([
    { duel: pair(1, 2), change: result(0), before: discovery, after: discovery },
    { duel: pair(1, 3), change: result(1), before: discovery, after: discovery },
    { duel: pair(1, 4), change: result(2, { rating_a_after: 860 }), before: homework, after: gold },
  ]);
  expect(rankings.map((r) => [r.after.title, r.duels, r.record])).toEqual([["Homework", 1, "gold"], ["Discovery", 2, undefined]]);
  expect(risers).toEqual([
    { track: track(1), playlist: discovery, gain: 100 },
    { track: track(1), playlist: gold, gain: 60 },
  ]);
});

test("the home page offers a mix to those who have several things to rank", async () => {
  fakeApi(base);
  renderApp("/");
  expect(await screen.findByRole("link", { name: "Start your mix" })).toHaveAttribute("href", "/mix");
  cleanup();
  fakeApi({ ...base, "GET /playlists": () => [discovery] });
  renderApp("/");
  expect(await screen.findByRole("heading", { name: "Discovery" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Start your mix" })).not.toBeInTheDocument();
});
