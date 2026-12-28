import { act, cleanup, screen } from "@testing-library/react";
import { session } from "@choosy/shared/api";
import { fakeApi, playlist, renderApp } from "@/test/render";

/** The code of the signed-in pages arrives when the test says so. */
const code = vi.hoisted(() => {
  let arrive = () => {};
  return { promise: new Promise<void>((resolve) => (arrive = resolve)), arrive: () => arrive() };
});
vi.mock("@/lib/load-app", async (original) => {
  const real = await original<typeof import("@/lib/load-app")>();
  return { ...real, loadApp: () => code.promise.then(real.loadApp) };
});

const wait = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
afterEach(() => vi.unstubAllGlobals());

test("the profile and the list are asked for without waiting for the code, only once, and only signed in", async () => {
  const calls = fakeApi({
    "GET /auth/demo": () => ({ enabled: true }),
    "GET /users/me": () => ({ user_id: 1, code: "leacode", username: "lea", email: "lea@example.com", avatar_url: null, avatar_design: null, record_skin: null, eyes_skin: null, is_guest: false }),
    "GET /playlists": () => [playlist()],
    "GET /friends": () => ({ friends: [], received: [], sent: [] }),
    "GET /suggestions": () => ({ to_start: [], albums: [] }),
    "GET /friends/activity": () => [],
    "GET /put-away": () => [],
    "GET /suggestions/artist": () => null,
    "GET /home/today": () => ({ duel: null, song: null, day_song: null, group: null }),
    "GET /final": () => ({ rankings_needed: 3, is_decided: false, is_over: false, progress: 0, finalists: [] }),
  });
  const asked = () => calls.map((c) => c.key).filter((key) => key !== "GET /auth/demo");

  session.clear();
  renderApp("/");
  await wait(50);
  expect(asked()).toEqual([]);
  cleanup();

  session.set("token");
  renderApp("/");
  await wait(50);
  expect(asked().sort()).toEqual(["GET /final", "GET /playlists", "GET /suggestions", "GET /users/me"]);
  expect(screen.queryByRole("heading", { name: "Home" })).not.toBeInTheDocument();

  code.arrive();
  expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument();
  await wait(100);
  expect(asked().sort()).toEqual(["GET /final", "GET /friends", "GET /friends/activity", "GET /groups/invites", "GET /home/today", "GET /home/weeks", "GET /invites", "GET /invites/asks", "GET /playlists", "GET /put-away", "GET /skins", "GET /suggestions", "GET /users/me"]);
});
