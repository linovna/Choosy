import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session } from "@choosy/shared/api";
import { preferences } from "@/lib/preferences";
import { contender, fakeApi, playlist, renderApp } from "@/test/render";

// The next pair comes at once, between the two clicks.
vi.mock("@choosy/shared/result-pause", () => ({ RESULT_MS: 0, LAST_RESULT_MS: 0, LATE_CLICK_MS: 60_000 }));

const me = { user_id: 1, code: "leacode", username: "lea", email: "lea@example.com", avatar_url: null, avatar_design: null, record_skin: null, eyes_skin: null, is_guest: false };
const rated = { rating_a_before: 800, rating_b_before: 800, rating_a_after: 832, rating_b_after: 768, move: null };
const pairOf = (song: number) => screen.findByRole("button", { name: `Prefer Song ${song} by Artist ${song}` });
const undoButton = () => screen.getByRole("button", { name: "Undo your last choice" });

let ahead = 0;
/** The pair has been on screen long enough: clicks are for it. */
const later = () => (ahead += 60_000);

beforeEach(() => {
  session.set("token");
  preferences.set({ autoplay: false });
  const now = performance.now.bind(performance);
  vi.spyOn(performance, "now").mockImplementation(() => now() + ahead);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** `second`: what the server does with the second answer. */
function setup(second: (id: number) => unknown = (id) => ({ comparison_id: id, result: "A+", ...rated })) {
  let sent = 0;
  let round = 0;
  const calls = fakeApi({
    "GET /users/me": () => me,
    "GET /playlists/1": () => playlist(),
    "GET /matchups/next": () => (round++, { playlist_id: 1, track_a: contender(round * 10 + 1), track_b: contender(round * 10 + 2) }),
    "POST /matchups/result": () => (++sent === 2 ? second(sent) : { comparison_id: sent, result: "A", ...rated }),
    "DELETE /matchups/2": () => ({ ok: true }),
    "DELETE /matchups/3": () => ({ ok: true }),
  });
  renderApp("/playlists/1/duel");
  return { calls, answers: () => calls.filter((c) => c.key === "POST /matchups/result").map((c) => c.body) };
}

test("the second of two quick clicks says much better, even when the next pair came between them, and that pair stays", async () => {
  const { answers } = setup();
  await pairOf(11);
  await userEvent.keyboard("{ArrowLeft}");
  await pairOf(21);
  await userEvent.click(await pairOf(21));
  await waitFor(() => expect(answers()).toMatchObject([{ result: "A" }, { result: "A+", replaces: 1, track_a_id: 11 }]));
  // Neither the other side nor a third click answers the new pair.
  await userEvent.keyboard("{ArrowRight}{ArrowLeft}");
  expect(answers()).toHaveLength(2);
  expect(await pairOf(21)).toBeInTheDocument();
});

test("an answer given while the last one is made stronger is sent after it, and both are undone", async () => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  const { calls, answers } = setup(async (id) => (await held, { comparison_id: id, result: "A+", ...rated }));
  await pairOf(11);
  await userEvent.keyboard("{ArrowLeft}");
  await pairOf(21);
  await userEvent.keyboard("{ArrowLeft}");
  later();
  await userEvent.keyboard("{ArrowRight}");
  expect(answers()).toHaveLength(2);
  await act(async () => release());
  await waitFor(() => expect(answers()).toMatchObject([{ result: "A" }, { result: "A+", replaces: 1 }, { result: "B", track_a_id: 21 }]));

  await pairOf(31);
  await waitFor(() => expect(undoButton()).toHaveAttribute("aria-disabled", "false"));
  await userEvent.click(undoButton());
  await pairOf(21);
  await waitFor(() => expect(undoButton()).not.toHaveAttribute("aria-busy"));
  await userEvent.click(undoButton());
  await pairOf(11);
  expect(calls.map((c) => c.key).filter((key) => key.startsWith("DELETE"))).toEqual(["DELETE /matchups/3", "DELETE /matchups/2"]);
});

test("when the second click cannot be saved, the first answer stays", async () => {
  const { answers } = setup(() => Response.json({ detail: "No luck" }, { status: 500 }));
  await pairOf(11);
  await userEvent.keyboard("{ArrowLeft}");
  await pairOf(21);
  await userEvent.keyboard("{ArrowLeft}");
  expect(await screen.findByText("No luck")).toBeInTheDocument();
  expect(answers()).toHaveLength(2);
  expect(await pairOf(21)).toBeInTheDocument();
  expect(undoButton()).toBeInTheDocument();
});

test("the second click may end the final", async () => {
  const duel = (a: number, is_over = false) => ({ track_a: contender(a), track_b: contender(a + 1), is_over });
  const final = { rankings_needed: 0, is_decided: false, is_over: false, progress: 0.9, finalists: [1, 2, 3, 4, 5].map((id) => ({ track: contender(id).track, playlist_id: 1, playlist_title: "Road trip", is_settled: false })) };
  fakeApi({
    "GET /users/me": () => me,
    "GET /final": () => final,
    "GET /final/next": () => duel(1),
    "POST /final/result": (body) =>
      (body as { replaces?: number }).replaces
        ? { comparison_id: 8, result: "A+", ...rated, progress: 1, next: duel(5, true) }
        : { comparison_id: 7, result: "A", ...rated, progress: 0.9, next: duel(3) },
  });
  renderApp("/final");
  await pairOf(1);
  await userEvent.keyboard("{ArrowLeft}");
  await pairOf(3);
  await userEvent.keyboard("{ArrowLeft}");
  expect(await screen.findByRole("heading", { name: "Your five favourites" })).toBeInTheDocument();
});
