import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session, type Final, type FinalMatchup, type FinalResult, type Profile } from "@choosy/shared/api";
import { contender, fakeApi, playlist, renderApp, track } from "@/test/render";

const lea = { user_id: 1, code: "leacode", username: "lea", avatar_url: null, avatar_design: null, record_skin: null, eyes_skin: null, email: "lea@example.com", is_guest: false, is_suggested: true, visibility: "public" };

const final = (over: Partial<Final> = {}): Final => ({
  rankings_needed: 0,
  is_decided: false,
  is_over: false,
  progress: 0,
  finalists: Array.from({ length: 9 }, (_, i) => ({ track: track(i + 1), playlist_id: 1, playlist_title: "Discovery", is_settled: false })),
  ...over,
});
const settled = final({ is_decided: true, is_over: true, progress: 1 });
settled.finalists.forEach((f) => (f.is_settled = true));

const duel = (a: number, b: number, is_over = false): FinalMatchup => ({ track_a: contender(a), track_b: contender(b), is_over });
const result = (over: Partial<FinalResult>): FinalResult => ({
  comparison_id: 7,
  result: "A",
  rating_a_before: 800,
  rating_b_before: 800,
  rating_a_after: 850,
  rating_b_after: 750,
  progress: 0.5,
  next: duel(3, 4),
  ...over,
});

const base = { "GET /users/me": () => lea, "GET /playlists": () => [playlist()], "GET /friends": () => ({ friends: [], received: [], sent: [] }) };

beforeEach(() => session.set("token"));
afterEach(() => vi.unstubAllGlobals());

test("the final goes from its opening to the five favourites, and can be taken back", async () => {
  let state = final();
  const calls = fakeApi({
    ...base,
    "GET /final": () => state,
    "GET /final/next": () => duel(1, 2),
    "POST /final/result": () => {
      state = settled;
      return result({ progress: 1, next: duel(3, 4, true) });
    },
    "DELETE /final/7": () => {
      state = final({ progress: 0.9 });
      return { ok: true };
    },
  });
  renderApp("/final");
  expect(await screen.findByText(/9 songs stand out/)).toBeInTheDocument();
  expect(calls.some((c) => c.key === "GET /final/next")).toBe(false);
  await userEvent.click(screen.getByRole("button", { name: "Start" }));
  await userEvent.click(await screen.findByRole("button", { name: "Prefer Song 1 by Artist 1" }));
  expect(calls.find((c) => c.key === "POST /final/result")?.body).toEqual({ track_a_id: 1, track_b_id: 2, result: "A" });

  expect(await screen.findByRole("heading", { name: "Your five favourites" }, { timeout: 4000 })).toBeInTheDocument();
  await waitFor(() => expect(within(screen.getByRole("list")).getAllByRole("listitem")).toHaveLength(5));
  expect(screen.getByRole("link", { name: "See your profile" })).toHaveAttribute("href", "/u/lea-leacode");

  await userEvent.click(screen.getByRole("button", { name: "Undo your last choice" }));
  expect(await screen.findByRole("button", { name: "Prefer Song 1 by Artist 1" })).toBeInTheDocument();
});

test("someone who goes on after the end is not stopped at each duel", async () => {
  fakeApi({
    ...base,
    "GET /final": () => settled,
    "GET /final/next": () => duel(1, 2, true),
    "POST /final/result": () => result({ progress: 1, next: duel(3, 4, true) }),
  });
  renderApp("/final");
  await userEvent.click(await screen.findByRole("button", { name: "Keep going" }));
  await userEvent.click(await screen.findByRole("button", { name: "Prefer Song 1 by Artist 1" }));
  expect(await screen.findByRole("button", { name: "Prefer Song 3 by Artist 3" }, { timeout: 4000 })).toBeInTheDocument();
});

test("a last answer made stronger still leads to the result", async () => {
  const calls = fakeApi({
    ...base,
    "GET /final": () => final({ progress: 0.9 }),
    "GET /final/next": () => duel(1, 2),
    "POST /final/result": () => result({ progress: 1, next: duel(3, 4, true) }),
  });
  renderApp("/final");
  await userEvent.click(await screen.findByRole("button", { name: "Prefer Song 1 by Artist 1" }));
  await userEvent.click(screen.getByRole("button", { name: "Song 1 is much better" }));
  expect(await screen.findByRole("heading", { name: "Your five favourites" }, { timeout: 4000 })).toBeInTheDocument();
  expect(calls.filter((c) => c.key === "POST /final/result").at(-1)?.body).toMatchObject({ result: "A+", replaces: 7 });
});

test("the last choice, made stronger while the next pair is on screen, may end the final", async () => {
  fakeApi({
    ...base,
    "GET /final": () => final({ progress: 0.9 }),
    "GET /final/next": () => duel(1, 2),
    "POST /final/result": (body) =>
      (body as { replaces?: number }).replaces ? result({ progress: 1, next: duel(5, 6, true) }) : result({ progress: 0.9, next: duel(3, 4) }),
  });
  renderApp("/final");
  await userEvent.click(await screen.findByRole("button", { name: "Prefer Song 1 by Artist 1" }));
  await screen.findByRole("button", { name: "Prefer Song 3 by Artist 3" }, { timeout: 4000 });
  await userEvent.click(screen.getByRole("button", { name: "Much better? Song 1" }));
  expect(await screen.findByRole("heading", { name: "Your five favourites" }, { timeout: 4000 })).toBeInTheDocument();
});

test("a final left halfway goes on at once, and a closed one says what opens it", async () => {
  let state = final({ progress: 0.4 });
  fakeApi({ ...base, "GET /final": () => state, "GET /final/next": () => duel(1, 2) });
  renderApp("/final");
  expect(await screen.findByRole("button", { name: "Prefer Song 1 by Artist 1" })).toBeInTheDocument();
  state = final({ rankings_needed: 2, finalists: [] });
  renderApp("/final");
  expect(await screen.findByText(/Rank 2 more albums/)).toBeInTheDocument();
});

test.each([
  [final(), "Play your final"],
  [final({ progress: 0.4 }), "Finish your final"],
  [{ ...settled, is_over: false, finalists: settled.finalists.map((f, i) => ({ ...f, is_settled: i > 1 })) }, "Meet the challengers"],
  [settled, null],
  [final({ rankings_needed: 1, finalists: [] }), null],
])("the home page invites to the final when there is something to play for: %#", async (state, words) => {
  const calls = fakeApi({ ...base, "GET /final": () => state });
  renderApp("/");
  await screen.findAllByText("Road trip");
  await waitFor(() => expect(calls.some((c) => c.key === "GET /final")).toBe(true));
  if (words) expect(await screen.findByRole("link", { name: words })).toHaveAttribute("href", "/final");
  else expect(screen.queryByRole("region", { name: "The final" })).not.toBeInTheDocument();
});

test("a profile numbers the favourites that were chosen, and only its owner is invited", async () => {
  const profile: Profile = {
    hidden: false, user: lea, relation: "self", socials: { instagram: null, tiktok: null, snapchat: null }, member_since: "2026-01-01T00:00:00Z", nb_friends: 0, nb_comparisons: 10, nb_albums: 0, skins: [], nb_playlists: 0,
    records: { gold: 0, platinum: 0, diamond: 0 }, mutual_friends: [], albums: [], playlists: [], favourites: [track(1), track(2)], favourites_are_chosen: true, compatibility: null,
  };
  let shown = profile;
  const calls = fakeApi({ ...base, "GET /profiles": () => shown, "GET /final": () => final({ rankings_needed: 1 }) });
  renderApp("/u/lea-leacode");
  expect(await screen.findByText(/Rank one more album/)).toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Favourites" })).getByText("2")).toBeInTheDocument();

  calls.length = 0;
  shown = { ...profile, user: { ...lea, user_id: 2, code: "maxcode", username: "max" }, relation: "none", favourites_are_chosen: false };
  renderApp("/u/max-maxcode");
  await screen.findByRole("heading", { name: "max" });
  expect(calls.some((c) => c.key === "GET /final")).toBe(false);
});
