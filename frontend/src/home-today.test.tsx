import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session, type ActiveGroup, type DividingDuel, type HomeToday, type LovedSong, type SongOfTheDay } from "@choosy/shared/api";
import { contender, fakeApi, playlist, renderApp, track } from "@/test/render";

const person = (user_id: number, username: string) => ({ user_id, username, code: username.toLowerCase(), avatar_design: null, record_skin: null });
const [bob, chloe, hugo] = [person(2, "Bob"), person(3, "Chloe"), person(4, "Hugo")];
const trip = playlist({ nb_comparisons: 9 });
const duel: DividingDuel = { playlist_id: 1, track_a: contender(11), track_b: contender(12), friends_a: [chloe], friends_b: [bob, hugo], share_a: null, chosen: null, comparison_id: null };
const song: LovedSong = { friend: chloe, track: track(21), playlist_id: 90, kind: "album", deezer_id: 50, title: "Ctrl" };

const NOTHING: HomeToday = { duel: null, song: null, day_song: null, group: null };

function open(today: HomeToday, over: Parameters<typeof fakeApi>[0] = {}) {
  const calls = fakeApi({
    "GET /users/me": () => ({ ...person(1, "lea"), email: "lea@example.com", is_guest: false }),
    "GET /playlists": () => [trip],
    "GET /playlists/1": () => trip,
    "GET /friends": () => ({ friends: [], received: [], sent: [] }),
    "GET /friends/activity": () => [],
    "GET /skins": () => [],
    "GET /final": () => ({ rankings_needed: 3, is_decided: false, is_over: false, progress: 0, finalists: [] }),
    "GET /put-away": () => [],
    "GET /suggestions": () => ({ to_start: [], albums: [], mixes: [] }),
    "GET /home/today": () => today,
    ...over,
  });
  renderApp("/");
  return calls;
}

beforeEach(() => session.set("token"));

test("one answers the duel that divides one's friends on Home, sees who is on the same side, and may undo it", async () => {
  const calls = open(
    { duel, song: null, day_song: null, group: null },
    { "POST /matchups/result": () => ({ comparison_id: 70, result: "B", next: null, move: null, nb_comparisons: 10, placement_progress: 0.4, nb_rounds: 0, record_progress: 0.4 }), "DELETE /matchups/70": () => ({ ok: true }) },
  );
  const part = within(await screen.findByRole("region", { name: "Your friends are split" }));
  expect(part.getByText("Which side are you on?")).toBeInTheDocument();
  await userEvent.click(part.getByRole("button", { name: "Prefer Song 12 by Artist 12" }));
  expect(await part.findByText("You’re with Bob and Hugo")).toBeInTheDocument();
  expect(calls.find((c) => c.key === "POST /matchups/result")!.body).toMatchObject({ playlist_id: 1, track_a_id: 11, track_b_id: 12, result: "B" });
  expect(part.getByRole("button", { name: "Prefer Song 11 by Artist 11" })).toBeDisabled();
  expect(part.getByRole("button", { name: "Keep ranking Road trip" })).toBeEnabled();
  await userEvent.click(await part.findByRole("button", { name: "Undo" }));
  expect(await part.findByText("Which side are you on?")).toBeInTheDocument();
  expect(calls.some((c) => c.key === "DELETE /matchups/70")).toBe(true);
});

test("an answer that is not saved is taken back", async () => {
  open({ duel, song: null, day_song: null, group: null }, { "POST /matchups/result": () => Response.json({ detail: "Not now" }, { status: 409 }) });
  await userEvent.click(await screen.findByRole("button", { name: "Prefer Song 12 by Artist 12" }));
  expect(await screen.findByText("Not now")).toBeInTheDocument();
  expect(await screen.findByText("Which side are you on?")).toBeInTheDocument();
});

test("without friends, it is about everyone", async () => {
  open({ duel: { ...duel, friends_a: [], friends_b: [], share_a: 0.51, chosen: "A" }, song: null, day_song: null, group: null });
  const part = within(await screen.findByRole("region", { name: "The one that divides us" }));
  expect(part.getByText("51% agree with you")).toBeInTheDocument();
  expect(part.queryByRole("button", { name: "Undo" })).toBeNull();
});

test("the favourite of a friend can be heard, opened, and put away", async () => {
  const calls = open({ duel: null, song, day_song: null, group: null }, { "POST /put-away": () => [{ kind: "album", target_id: 50, friend_id: 0 }] });
  const part = within(await screen.findByRole("region", { name: "Chloe loves this one" }));
  expect(part.getByRole("button", { name: "Play Song 21" })).toBeInTheDocument();
  expect(part.getByRole("link", { name: "See the album" })).toHaveAttribute("href", "/albums/50");
  await userEvent.click(part.getByRole("button", { name: "Options for Ctrl" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Not interested" }));
  await waitFor(() => expect(screen.queryByRole("region", { name: "Chloe loves this one" })).toBeNull());
  expect(calls.some((c) => c.key.includes("/put-away") && !c.key.startsWith("GET"))).toBe(true);
});

test("the song of the day and the ranking of a group say what they have to do with me", async () => {
  const day_song: SongOfTheDay = { track: track(31), album_id: 60, title: "Discovery", friend: chloe, friend_place: 2, my_place: 5, like_title: null, like_place: null };
  const group: ActiveGroup = { code: "colocs", name: "Les colocs", people: [bob, hugo], nb_people: 3, music: { kind: "album", deezer_id: 60, title: "Discovery", artist: null, picture_med: null }, moves: [{ track: track(41), place: 1, moved: 2 }, { track: track(42), place: 6, moved: -3 }, { track: track(43), place: 7, moved: 0 }], players: [bob, hugo] } as never;
  open({ duel: null, song: null, day_song, group });
  const day = within(await screen.findByRole("region", { name: "Song of the day" }));
  expect(day.getByText("Chloe ranks it 2nd")).toBeInTheDocument();
  expect(day.getByRole("link", { name: "See the album" })).toHaveAttribute("href", "/albums/60");
  const lately = within(screen.getByRole("region", { name: "Les colocs" }));
  expect(lately.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["1Song 412", "6Song 423", "7Song 43"]);
  expect(lately.getByText("Bob and Hugo played this week")).toBeInTheDocument();
  expect(lately.getByRole("link", { name: "The ranking of Discovery" })).toHaveAttribute("href", "/groups/colocs/album/60");
});

test("a slow answer holds back neither the top of the page nor the other parts, and goes under them", async () => {
  let give: (today: HomeToday) => void = () => undefined;
  let find: (found: object) => void = () => undefined;
  open(NOTHING, {
    "GET /home/today": () => new Promise((resolve) => (give = resolve)),
    "GET /suggestions": () => new Promise((resolve) => (find = resolve)),
    "GET /friends/activity": () => [{ kind: "album", deezer_id: 50, title: "Ctrl", artist: "SZA", picture_med: null, picture_big: null, playlist_id: 90, friends: [chloe], nb_friends: 1, compatibility: null }],
  });
  expect(await screen.findByRole("region", { name: "From your friends" })).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Something new" })).toBeNull();
  give({ ...NOTHING, song, group: null, day_song: { track: track(31), album_id: 60, title: "Discovery", friend: null, friend_place: null, my_place: null, like_title: null, like_place: null } });
  await screen.findByRole("region", { name: "Song of the day" });
  find({ to_start: [], albums: [], mixes: [] });
  await screen.findByRole("region", { name: "Something new" });
  const names = screen.getAllByRole("region").map((part) => part.getAttribute("aria-label"));
  expect(names.filter((name) => ["From your friends", "Song of the day", "Something new"].includes(name!))).toEqual(["From your friends", "Song of the day", "Something new"]);
  // Its album is above already.
  expect(names).not.toContain("Chloe loves this one");
});
