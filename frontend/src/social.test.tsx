import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session, type Comparison, type Friends, type HiddenProfile, type Member, type Person, type Profile, type ProfilePlaylist } from "@choosy/shared/api";
import { profilePath } from "@choosy/shared/profile-path";
import { fakeApi, playlist, renderApp, track } from "@/test/render";

const person = (user_id: number, username: string): Person => ({ user_id, code: `${username}code`, username, avatar_url: null, avatar_design: null, record_skin: null });
const lea = { ...person(1, "lea"), email: "lea@example.com", is_guest: false, is_suggested: true, visibility: "public" };
const max = person(2, "max");
const zoe = person(3, "zoe");

beforeEach(() => session.set("token"));
afterEach(() => vi.unstubAllGlobals());

describe("friends", () => {
  function setup(start: Partial<Friends> = {}, others: Parameters<typeof fakeApi>[0] = {}) {
    let lists: Friends = { friends: [], received: [], sent: [], ...start };
    const calls = fakeApi({
      "GET /users/me": () => lea,
      "GET /playlists": () => [],
      "GET /friends": () => lists,
      "GET /friends/search": () => [max],
      "POST /friends": () => (lists = { ...lists, sent: [max] }),
      "POST /friends/2/accept": () => (lists = { ...lists, received: [], friends: [max] }),
      ...others,
    });
    renderApp("/friends/add");
    return calls;
  }

  test("typing a name finds people, leads to their profile, and asks nothing of anyone", async () => {
    const calls = setup();
    await userEvent.type(await screen.findByLabelText("Find someone"), "ma{Enter}");
    expect(await screen.findByRole("link", { name: "max" })).toHaveAttribute("href", "/u/max-maxcode");
    expect(calls.some((c) => c.key === "POST /friends")).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Add max" }));
    expect(await screen.findByText("Request sent")).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("Find someone"));
    expect(within(await screen.findByRole("region", { name: "Waiting for an answer" })).getByText("max")).toBeInTheDocument();
  });

  test("an arrow goes back from a profile to the search", async () => {
    setup({}, { "GET /profiles": () => ({ hidden: true, user: max, relation: "none" }) satisfies HiddenProfile });
    await userEvent.type(await screen.findByLabelText("Find someone"), "ma{Enter}");
    await userEvent.click(await screen.findByRole("link", { name: "max" }));
    expect(await screen.findByRole("heading", { name: "max" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByRole("list", { name: "People found" })).toBeInTheDocument();
    expect(screen.getByLabelText("Find someone")).toHaveValue("ma");
  });

  test("someone found who asked first can be accepted there", async () => {
    setup({ received: [max] });
    await userEvent.type(await screen.findByLabelText("Find someone"), "max");
    await userEvent.click(within(await screen.findByRole("list", { name: "People found" })).getByRole("button", { name: "Accept max" }));
    expect(await screen.findByText("Friend")).toBeInTheDocument();
  });

  test("a name nobody has", async () => {
    fakeApi({ "GET /users/me": () => lea, "GET /playlists": () => [], "GET /friends": () => ({ friends: [], received: [], sent: [] }), "GET /friends/search": () => [] });
    renderApp("/friends/add?q=nobody");
    expect(await screen.findByText("Nobody has a name close to “nobody”.")).toBeInTheDocument();
  });

  test("accepting a request clears the badge", async () => {
    setup({ received: [max] });
    expect((await screen.findAllByLabelText("1 friend request")).length).toBeGreaterThan(0);
    await userEvent.click(await screen.findByRole("button", { name: "Accept max" }));
    await waitFor(() => expect(screen.queryByLabelText("1 friend request")).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole("link", { name: "Your friends" }));
    expect(within(await screen.findByRole("list", { name: "Your friends" })).getByText("max")).toBeInTheDocument();
  });
});

test("a friend is removed from their profile, not from the list", async () => {
  let lists: Friends = { friends: [max], received: [], sent: [] };
  fakeApi({
    "GET /users/me": () => lea,
    "GET /playlists": () => [],
    "GET /friends": () => lists,
    "GET /profiles": () => ({ hidden: true, user: max, relation: lists.friends.length ? "friends" : "none" }) satisfies HiddenProfile,
    "DELETE /friends/2": () => (lists = { ...lists, friends: [] }),
  });
  renderApp("/friends");
  const row = within(await screen.findByRole("list", { name: "Your friends" }));
  expect(row.queryByRole("button")).not.toBeInTheDocument();
  await userEvent.click(row.getByRole("link", { name: "max" }));
  await userEvent.click(await screen.findByRole("button", { name: "More" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Remove friend" }));
  await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Remove" }));
  expect(await screen.findByRole("button", { name: "Add friend" })).toBeInTheDocument();
});

describe("someone else's profile", () => {
  function setup() {
    let blocked: Person[] = [];
    const calls = fakeApi({
      "GET /users/me": () => lea,
      "GET /playlists": () => [],
      "GET /friends": () => ({ friends: [], received: [], sent: [] }),
      "GET /profiles": () => ({ hidden: true, user: max, relation: "none" }) satisfies HiddenProfile,
      "GET /blocks": () => blocked,
      "POST /blocks": () => ((blocked = [max]), null),
      "DELETE /blocks/2": () => ((blocked = []), null),
      "POST /reports": () => null,
    });
    return { calls, router: renderApp(profilePath(max)) };
  }
  const choose = async (item: string) => {
    await userEvent.click(await screen.findByRole("button", { name: "More" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: item }));
  };

  test("someone is blocked, then no longer", async () => {
    const { calls, router } = setup();
    await userEvent.click(await screen.findByRole("button", { name: "More" }));
    expect(screen.queryByRole("menuitem", { name: "Remove friend" })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole("menuitem", { name: "Block" }));
    await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Block" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/friends"));
    expect(calls.find((c) => c.key === "POST /blocks")?.body).toEqual({ code: "maxcode" });
    await router.navigate("/settings");
    await userEvent.click(await screen.findByRole("button", { name: "Unblock max" }));
    await waitFor(() => expect(screen.queryByRole("list", { name: "Blocked" })).not.toBeInTheDocument());
  });

  test("a report says why, and may block too", async () => {
    const { calls, router } = setup();
    await choose("Report");
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByRole("button", { name: "Send" })).toBeDisabled();
    await userEvent.click(dialog.getByRole("radio", { name: "Harassment" }));
    await userEvent.type(dialog.getByLabelText("Details, if they help"), "Again");
    await userEvent.click(dialog.getByRole("switch", { name: "Block max too" }));
    await userEvent.click(dialog.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/friends"));
    expect(calls.find((c) => c.key === "POST /reports")?.body).toEqual({ code: "maxcode", reason: "harassment", details: "Again" });
    expect(calls.some((c) => c.key === "POST /blocks")).toBe(true);
  });
});

describe("on a large screen", () => {
  const narrow = window.matchMedia;
  beforeEach(() => {
    window.matchMedia = (query) => ({ ...narrow(query), matches: query.includes("min-width"), addEventListener() {}, removeEventListener() {} });
  });
  afterEach(() => {
    window.matchMedia = narrow;
  });
  const setup = (path: string) => {
    fakeApi({
      "GET /users/me": () => lea,
      "GET /playlists": () => [],
      "GET /friends": () => ({ friends: [max, zoe], received: [], sent: [] }),
      "GET /friends/search": () => [max, zoe],
      "GET /profiles": () => ({ hidden: true, user: max, relation: "friends" }) satisfies HiddenProfile,
    });
    return { router: renderApp(path) };
  };

  test("the first friend is shown next to the list, then the one chosen", async () => {
    setup("/friends");
    expect(await screen.findByRole("link", { name: "max", current: true })).toBeInTheDocument();
    expect(await screen.findByRole("region", { name: "Preview of max" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "zoe" }));
    expect(await screen.findByRole("link", { name: "zoe", current: true })).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Your friends" })).getByRole("link", { name: "max", current: false })).toBeInTheDocument();
  });

  test("a search shows the closest name at once", async () => {
    setup("/friends/add?q=m");
    expect(await screen.findByRole("link", { name: "max", current: true })).toBeInTheDocument();
    expect(await screen.findByRole("region", { name: "Preview of max" })).toBeInTheDocument();
  });

  test("a press anywhere on the preview opens the profile, where a friend is removed", async () => {
    const { router } = setup("/friends");
    const preview = within(await screen.findByRole("region", { name: "Preview of max" }));
    expect(await preview.findByRole("link", { name: "max" })).toHaveAttribute("href", "/u/max-maxcode");
    expect(preview.queryByRole("button", { name: "More" })).not.toBeInTheDocument();
    await userEvent.click(preview.getByText("Private profile"));
    expect(router.state.location.pathname).toBe("/u/max-maxcode");
  });
});

test("the most compatible friends come first, and they are sorted or found otherwise", async () => {
  const friends = ["ana", "ben", "cleo", "dan", "élise", "finn", "gus", "hal"].map((name, i) => person(i + 10, name));
  fakeApi({
    "GET /users/me": () => lea,
    "GET /playlists": () => [],
    "GET /friends": () => ({ friends, received: [], sent: [] }),
    "GET /friends/tastes": () =>
      friends.map(({ user_id }, i) => ({ user_id, compatibility: i === 0 ? null : ([0, 0.4, 0.84][i] ?? 0.1), friends_since: `2026-12-0${i + 1}T12:00:00Z` })),
  });
  const router = renderApp("/friends");
  const list = within(await screen.findByRole("list", { name: "Your friends" }));
  const names = () => list.getAllByRole("link").map((a) => a.textContent);
  expect(names()).toEqual(["cleo", "ben", "dan", "élise", "finn", "gus", "hal", "ana"]);
  expect(list.getByText("84%")).toBeInTheDocument();
  expect(list.getByText("Not compared yet")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /Most compatible/ }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Newest friends" }));
  expect(names()[0]).toBe("hal");
  expect(router.state.location.search).toBe("?sort=newest");
  await userEvent.type(screen.getByRole("searchbox", { name: "Find a friend" }), "eli");
  expect(names()).toEqual(["élise"]);
});

test("a friend of a friend is suggested, then asked", async () => {
  let suggestions = [{ ...zoe, nb_mutual_friends: 1 }];
  const calls = fakeApi({
    "GET /users/me": () => lea,
    "GET /playlists": () => [],
    "GET /friends": () => ({ friends: [max], received: [], sent: [] }),
    "GET /friends/suggestions": () => suggestions,
    "GET /friends/similar": () => [{ ...person(4, "tom"), compatibility: 0.8 }],
    "POST /friends": () => {
      suggestions = [];
      return { friends: [max], received: [], sent: [zoe] };
    },
  });
  renderApp("/friends/add");
  expect(await screen.findByText("1 friend in common")).toBeInTheDocument();
  const suggested = within(screen.getByRole("region", { name: "Suggestions" }));
  expect(suggested.getAllByRole("link").map((a) => a.textContent)).toEqual(["zoe", "tom"]);
  expect(suggested.getByText("80% compatible")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Add zoe" }));
  expect(within(await screen.findByRole("region", { name: "Waiting for an answer" })).getByText("zoe")).toBeInTheDocument();
  await waitFor(() => expect(suggested.queryByRole("link", { name: "zoe" })).not.toBeInTheDocument());
  expect(calls.find((c) => c.key === "POST /friends")?.body).toEqual({ code: "zoecode" });
});

test("the map says how rare my taste is, and leads to my friends", async () => {
  fakeApi({
    "GET /users/me": () => lea,
    "GET /playlists": () => [],
    "GET /friends": () => ({ friends: [max], received: [], sent: [] }),
    "GET /taste/map/dots": () => ({ dots: [0, 0, 5000, 5000], people: [{ code: "zoecode", username: "zoe" }, null] }),
    "GET /taste/map": () => ({
      nb_people: 1500,
      people_needed: 200,
      version: 1,
      crowd: [12880, 900, 14000, 600],
      levels: 1,
      landmarks: [{ name: "Stromae", x: -0.5, y: 0.2 }],
      friends: [{ ...max, x: 0.4, y: 0.4, rarity: 0.2 }],
      me: { x: 0, y: 0.1, rarity: 0.83, is_sure: true },
    }),
  });
  renderApp("/friends/map");
  expect(await screen.findByRole("heading", { name: "One of a kind: few people share your taste" })).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "How rare my taste is" })).toHaveTextContent("Among 1,500 people.");
  expect(within(screen.getByRole("list", { name: "Your friends, from mainstream to niche" })).getByRole("link", { name: "max" })).toHaveAttribute("href", "/u/max-maxcode");
  expect(within(screen.getByRole("list", { name: "Your friends on the map" })).getByRole("link", { name: "max" })).toHaveAttribute("href", "/u/max-maxcode");
});

test("a friend on the map opens a preview, and Escape closes it before the full screen", async () => {
  fakeApi({
    "GET /users/me": () => lea,
    "GET /playlists": () => [],
    "GET /friends": () => ({ friends: [max], received: [], sent: [] }),
    "GET /taste/map/dots": () => ({ dots: [0, 0, 5000, 5000], people: [{ code: "zoecode", username: "zoe" }, null] }),
    "GET /taste/map": () => ({ nb_people: 1500, people_needed: 200, version: 1, crowd: [12880, 1500], levels: 1, landmarks: [], friends: [{ ...max, x: 0.4, y: 0.4, rarity: 0.2 }], me: null }),
    "GET /profiles": () => ({ hidden: true, user: max, relation: "friends" }),
  });
  renderApp("/friends/map");
  await userEvent.click(await screen.findByRole("button", { name: "Full screen" }));
  const full = await screen.findByRole("dialog", { name: "Taste map" });
  await userEvent.click(within(full).getByRole("link", { name: "max" }));
  const preview = await within(full).findByRole("complementary", { name: "Preview of max" });
  expect(await within(preview).findByRole("link", { name: "max" })).toHaveAttribute("href", "/u/max-maxcode");
  await userEvent.keyboard("{Escape}");
  expect(preview).not.toBeInTheDocument();
  expect(full).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Taste map" })).not.toBeInTheDocument());
});

test("without enough people, the map says what it waits for", async () => {
  fakeApi({
    "GET /users/me": () => lea,
    "GET /playlists": () => [],
    "GET /friends": () => ({ friends: [], received: [], sent: [] }),
    "GET /taste/map/dots": () => ({ dots: [0, 0, 5000, 5000], people: [{ code: "zoecode", username: "zoe" }, null] }),
    "GET /taste/map": () => ({ nb_people: 12, people_needed: 200, version: 0, crowd: [], levels: 0, landmarks: [], friends: [], me: null }),
  });
  renderApp("/friends/map");
  expect(await screen.findByRole("heading", { name: "The map needs a crowd" })).toBeInTheDocument();
});

describe("profile", () => {
  const card = (id: number, over: Partial<ProfilePlaylist> = {}): ProfilePlaylist => ({
    ...playlist({ playlist_id: id, title: `Playlist ${id}` }),
    created_at: `2026-12-${String(id).padStart(2, "0")}T12:00:00Z`,
    podium: [],
    ...over,
  });
  const profile = (over: Partial<Profile> = {}): Profile => ({
    hidden: false,
    user: { ...max, username: "max/é 1" },
    relation: "none",
    socials: { instagram: null, tiktok: null, snapchat: null },
    member_since: "2026-12-15T12:00:00Z",
    nb_friends: 2,
    nb_comparisons: 1234,
    nb_albums: 0,
    nb_playlists: 0,
    records: { gold: 0, platinum: 0, diamond: 0 },
    skins: [],
    mutual_friends: [zoe],
    albums: [],
    playlists: [],
    favourites: [],
    favourites_are_chosen: false,
    compatibility: null,
    ...over,
  });
  function setup(start: Profile | HiddenProfile, list: ProfilePlaylist[] = [], path = "", comparison: Comparison | null = null) {
    let current = start;
    const calls = fakeApi({
      "GET /users/me": () => lea,
      "GET /playlists": () => [],
      "GET /friends": () => ({ friends: [], received: [], sent: [] }),
      "GET /profiles": () => current,
      "GET /profiles/playlists": () => list,
      "GET /profiles/comparison": () => comparison,
      "POST /friends": () => {
        current = { ...current, relation: "sent" };
        return { friends: [], received: [], sent: [max] };
      },
      [`DELETE /friends/${max.user_id}`]: () => {
        current = { ...current, relation: "none" };
        return { friends: [], received: [], sent: [] };
      },
    });
    const router = renderApp(`${profilePath(start.user)}${path}`);
    return { calls, router };
  }

  test("shows the figures, and asks to be friends", async () => {
    const { calls } = setup(profile());
    expect(await screen.findByRole("heading", { name: "max/é 1" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
    expect(screen.getByText("1.2K")).toHaveAttribute("data-tip", "1,234");
    expect(screen.queryByRole("region", { name: "Playlists" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /1 in common/ }));
    expect(within(await screen.findByRole("dialog")).getByRole("link", { name: "zoe" })).toHaveAttribute("href", "/u/zoe-zoecode");
    await userEvent.keyboard("{Escape}");
    await userEvent.click(await screen.findByRole("button", { name: "Add friend" }));
    expect(await screen.findByRole("button", { name: "Cancel request" })).toBeInTheDocument();
    expect(calls.find((c) => c.key === "POST /friends")?.body).toEqual({ code: "maxcode" });
  });

  test("a request without an answer is taken back", async () => {
    const { calls } = setup(profile({ relation: "sent" }));
    await userEvent.click(await screen.findByRole("button", { name: "Cancel request" }));
    expect(await screen.findByRole("button", { name: "Add friend" })).toBeInTheDocument();
    expect(calls.some((c) => c.key === `DELETE /friends/${max.user_id}`)).toBe(true);
  });

  test("private, shows a name and how to ask", async () => {
    setup({ hidden: true, user: max, relation: "none" });
    expect(await screen.findByText("Private profile")).toBeInTheDocument();
    expect(screen.getByText("max chooses who sees their rankings.")).toBeInTheDocument();
    expect(screen.queryByText("Duels")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add friend" }));
    expect(await screen.findByRole("button", { name: "Cancel request" })).toBeInTheDocument();
  });

  const song = (id: number, my_love: number, their_love: number) => ({ track: track(id), my_love, their_love, my_place: id, their_place: 19, nb_compared: 20 });

  test("shows the compatibility and the playlists", async () => {
    setup(
      profile({
        relation: "friends",
        compatibility: { score: 0.728, is_sure: true, nb_tracks: 20, both_love: [song(1, 2, 1)], disagreements: [song(2, 1, -1)] },
        nb_playlists: 1,
        playlists: [card(1, { title: "Road trip", placement_progress: 0.5, record_progress: 0.5, podium: [track(3)] })],
      }),
    );
    const compatibility = within(await screen.findByRole("region", { name: "Compatibility" }));
    expect(compatibility.getByText("72%")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Your friend" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Score" })).toHaveTextContent("pick the same song about 7 times. From 20 songs in common.");
    expect(screen.getByRole("link", { name: "20 songs in common" })).toHaveAttribute("href", "/how-it-works#friends");
    // The songs are in the tab of the comparison.
    expect(screen.queryByRole("region", { name: "You disagree on" })).not.toBeInTheDocument();
    const playlists = within(screen.getByRole("region", { name: "Playlists" }));
    expect(playlists.getByRole("link", { name: "Road trip" })).toHaveAttribute("href", "/playlists/1");
    expect(playlists.getByText("Song 3")).toBeInTheDocument();
    expect(playlists.getByRole("img", { name: "50% ranked" })).toBeInTheDocument();
    expect(playlists.queryByText("See all")).not.toBeInTheDocument();
  });

  test("without enough in common, says how to be compared", async () => {
    setup(profile({ nb_albums: 1, albums: [card(8, { kind: "album", title: "Discovery", artist: "Daft Punk" })] }));
    const panel = within(await screen.findByRole("region", { name: "Compatibility" }));
    expect(panel.getByRole("link", { name: "See Discovery" })).toHaveAttribute("href", "/playlists/8");
    expect(screen.queryByRole("link", { name: "Compatibility" })).not.toBeInTheDocument();
  });

  test("compares everything", async () => {
    const tracks = [song(1, 2, 1.5), { ...song(2, 1.5, -1), their_place: 1 }, ...[3, 4, 5, 6, 7].map((id) => song(id, 1.5, -1)), song(8, -1, -1.2)];
    const comparison: Comparison = {
      score: 0.728,
      is_sure: false,
      tracks,
      both_love: [1],
      only_i_love: [2, 3, 4, 5, 6, 7],
      only_they_love: [],
      neither_loves: [8],
      disagreements: [2, 3, 4, 5, 6, 7],
      rankings: [
        { kind: "album", title: "Discovery", artist: "Daft Punk", picture_med: null, my_playlist_id: 7, their_playlist_id: 8, score: 0.8, nb_compared: 8, my_first: track(1), their_first: track(1) },
        { kind: "album", title: "Brol", artist: "Angèle", picture_med: null, my_playlist_id: 9, their_playlist_id: 10, score: 0.5, nb_compared: 8, my_first: track(2), their_first: track(3) },
      ],
    };
    setup(profile({ nb_albums: 1, albums: [card(8)], compatibility: { score: 0.728, is_sure: false, nb_tracks: 8, both_love: [], disagreements: [] } }), [], "", comparison);
    await userEvent.click(await screen.findByRole("link", { name: "On the same wavelength" }));
    expect(await screen.findByRole("region", { name: "Map of your tastes" })).toBeInTheDocument();
    // In the header of a wide screen, or above the songs: the styles show one of them.
    const scores = screen.getAllByRole("region", { name: "Score" });
    expect(scores).toHaveLength(2);
    scores.forEach((score) => expect(score).toHaveTextContent("An early guess, from 8 songs in common."));
    expect(within(screen.getByRole("region", { name: "You both love" })).getByText("Song 1")).toBeInTheDocument();
    const apart = within(screen.getByRole("region", { name: "You disagree on" }));
    // Whoever places it higher comes first.
    expect(apart.getByText("max/é 1 #1, You #2 of 20")).toBeInTheDocument();
    expect(apart.getByText("You #3, max/é 1 #19 of 20")).toBeInTheDocument();
    expect(apart.getAllByRole("listitem")).toHaveLength(5);
    await userEvent.click(apart.getByRole("button", { name: "Show all 6" }));
    expect(apart.getAllByRole("listitem")).toHaveLength(6);

    const albums = within(screen.getByRole("region", { name: "Album by album" }));
    expect(albums.getByText("#1 for both of you: Song 1")).toBeInTheDocument();
    expect(albums.getByRole("link", { name: "Discovery" })).toHaveAttribute("href", "/playlists/8");
  });

  test("a full one shows a few of each kind, and leads to the rest", async () => {
    const albums = Array.from({ length: 30 }, (_, i) => card(i + 1, { kind: "album", title: `Album ${i + 1}`, artist: i === 7 ? "Beyoncé" : "Daft Punk", nb_comparisons: 100 - i }));
    const { router } = setup(profile({ nb_albums: 30, albums: albums.slice(0, 5), nb_playlists: 1, playlists: [card(50)] }), albums);
    const section = within(await screen.findByRole("region", { name: "Albums" }));
    expect(section.getAllByRole("listitem")).toHaveLength(5);
    expect(within(screen.getByRole("region", { name: "Playlists" })).queryByRole("link", { name: /See all/ })).not.toBeInTheDocument();
    await userEvent.click(section.getByRole("link", { name: "See all albums" }));
    expect(await screen.findByRole("link", { name: "Album 30" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Albums 30/ })).toHaveAttribute("aria-current", "page");
    expect(router.state.location.pathname).toMatch(/\/albums$/);

    const titles = () => screen.getAllByRole("link", { name: /^Album \d/ }).map((a) => a.textContent);
    expect(titles()[0]).toBe("Album 1");
    await userEvent.click(screen.getByRole("button", { name: "Newest" }));
    expect(titles()[0]).toBe("Album 30");
    // Artists too, without minding the accents. The address keeps both, for Back.
    await userEvent.type(screen.getByRole("searchbox", { name: "Search" }), "beyonce");
    await waitFor(() => expect(titles()).toEqual(["Album 8"]));
    expect(router.state.location.search).toBe("?q=beyonce&sort=recent");
  });

  test("one's own shows what is hidden", async () => {
    setup(profile({ user: lea, relation: "self", nb_playlists: 2, playlists: [card(1, { is_hidden: true }), card(2)] }));
    expect(await screen.findAllByText("Hidden")).toHaveLength(1);
  });

  test("one's own picture opens alone, and the account unfolds without losing the drawing", async () => {
    const { calls } = setup(profile({ user: lea, relation: "self" }));
    await userEvent.click(await screen.findByRole("button", { name: "Edit picture" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Your picture" }));
    await userEvent.click(dialog.getByRole("radio", { name: "waves" }));
    expect(dialog.queryByLabelText("Name")).not.toBeInTheDocument();
    await userEvent.click(dialog.getByRole("button", { name: "Account" }));
    expect(dialog.getByLabelText("Name")).toHaveValue("lea");
    expect(dialog.getByRole("radio", { name: "waves" })).toBeChecked();
    // Folded again, what was typed is kept, and not saved with the picture.
    await userEvent.type(dialog.getByLabelText("Name"), "h");
    await userEvent.click(dialog.getByRole("button", { name: "Account" }));
    expect(dialog.queryByLabelText("Name")).not.toBeInTheDocument();
    await userEvent.click(dialog.getByRole("button", { name: "Account" }));
    expect(dialog.getByLabelText("Name")).toHaveValue("leah");
    await userEvent.click(dialog.getByRole("button", { name: "Account" }));
    await userEvent.click(dialog.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(calls.map((c) => c.key)).toContain("PUT /users/me/avatar"));
    expect(calls.map((c) => c.key)).not.toContain("PATCH /users/me");
  });

  test.each([
    ["self", 1],
    ["friends", 0],
  ] as const)("%s: one only ranks from one's own", async (relation, buttons) => {
    setup(profile({ relation, nb_playlists: 1, playlists: [card(1, { title: "Road trip", nb_tracks: 10 })] }));
    expect(await screen.findByRole("link", { name: "Road trip" })).toBeInTheDocument();
    expect(screen.queryAllByRole("link", { name: "Rank Road trip" })).toHaveLength(buttons);
  });
});

test("a visitor only looks at a playlist, and can rank it on their side", async () => {
  const calls = fakeApi({
    "GET /users/me": () => lea,
    "GET /playlists": () => [],
    "GET /friends": () => ({ friends: [], received: [], sent: [] }),
    "GET /playlists/1": () => playlist({ owner: max, role: "viewer", nb_members: 1, nb_comparisons: 8 }),
    "GET /playlists/1/tracks": () => [{ track: track(1), elo_rating: 800, matches_played: 0, wins: 0, losses: 0, draws: 0 }],
    "POST /playlists/import": () => ({ status: "imported", playlist: playlist({ playlist_id: 2 }), skipped: [], without_preview: [] }),
    "GET /playlists/2": () => playlist({ playlist_id: 2 }),
    "GET /playlists/2/tracks": () => [],
  });
  const router = renderApp("/playlists/1");
  expect(await screen.findByRole("link", { name: "max" })).toHaveAttribute("href", "/u/max-maxcode");
  for (const name of [/^Remove/, /^Update/, /^Share/]) expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /ranking/ })).not.toBeInTheDocument();
  // Their menu only leads to Deezer.
  await userEvent.click(screen.getByRole("button", { name: "Options for Road trip" }));
  expect(await screen.findAllByRole("menuitem")).toHaveLength(1);
  expect(screen.getByRole("menuitem", { name: "Listen on Deezer" })).toHaveAttribute("href", "https://www.deezer.com/playlist/99");
  await userEvent.keyboard("{Escape}");
  expect(calls.some((c) => c.key.endsWith("/members"))).toBe(false);
  await userEvent.click(screen.getByRole("button", { name: "Rank it too" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/playlists/2"));
  expect(calls.find((c) => c.key === "POST /playlists/import")?.body).toEqual({ link: "https://www.deezer.com/playlist/99", overwrite: false });
});

test("from the ranking of someone else, one goes back to one's own", async () => {
  const mine = playlist({ playlist_id: 2 });
  const calls = fakeApi({
    "POST /playlists/2/invites": () => ({ token: "mine", answers: [] }),
    "GET /users/me": () => lea,
    "GET /playlists": () => [playlist({ playlist_id: 3, deezer_id: 98 }), mine],
    "GET /friends": () => ({ friends: [], received: [], sent: [] }),
    "GET /playlists/1": () => playlist({ owner: max, role: "viewer" }),
    "GET /playlists/1/tracks": () => [],
    "GET /playlists/2": () => mine,
    "GET /playlists/2/tracks": () => [],
  });
  const router = renderApp("/playlists/1");
  await userEvent.click(await screen.findByRole("button", { name: "Share" }));
  expect(await screen.findByRole("dialog", { name: "Share your ranking" })).toBeInTheDocument();
  await waitFor(() => expect(calls.some((c) => c.key === "POST /playlists/2/invites")).toBe(true));
  await userEvent.keyboard("{Escape}");
  await userEvent.click(await screen.findByRole("link", { name: "Back to mine" }));
  expect(router.state.location.pathname).toBe("/playlists/2");
  await waitFor(() => expect(screen.queryByRole("link", { name: "Back to mine" })).not.toBeInTheDocument());
  expect(screen.queryByRole("link", { name: "max" })).not.toBeInTheDocument();
});

test("from one ranking to another, the section stays", async () => {
  const album = { kind: "album", deezer_id: 302127 } as const;
  const theirs = playlist({ ...album, owner: max, role: "viewer" });
  const mine = playlist({ ...album, playlist_id: 2 });
  fakeApi({
    "GET /users/me": () => lea,
    "GET /playlists": () => [mine],
    "GET /friends": () => ({ friends: [max], received: [], sent: [] }),
    "GET /friends/rankings": () => [{ ...max, playlist_id: 1, nb_comparisons: 8, placement_progress: 1 }],
    "GET /playlists/1": () => theirs,
    "GET /playlists/1/tracks": () => [],
    "GET /playlists/2": () => mine,
    "GET /playlists/2/tracks": () => [],
  });
  const router = renderApp("/playlists/1/everyone");
  await userEvent.click(await screen.findByRole("link", { name: "Back to mine" }));
  expect(router.state.location.pathname).toBe("/playlists/2/everyone");
  await userEvent.click(await screen.findByRole("link", { name: "max's ranking" }));
  expect(router.state.location.pathname).toBe("/playlists/1/everyone");
});

test("one choice says who sees the profile", async () => {
  let me = lea;
  fakeApi({
    "GET /users/me": () => me,
    "PATCH /users/me": (body) => (me = { ...me, ...(body as object) }),
    "GET /playlists": () => [],
  });
  renderApp("/settings");
  const choices = within(await screen.findByRole("group", { name: "Who can see my profile" }));
  expect(choices.getByRole("radio", { name: "Public" })).toBeChecked();
  await userEvent.click(choices.getByRole("radio", { name: "Friends" }));
  await waitFor(() => expect(me.visibility).toBe("friends"));
  expect(choices.getByRole("radio", { name: "Friends" })).toBeChecked();
});

test("the owner keeps a playlist off their profile", async () => {
  let current = playlist();
  fakeApi({
    "GET /users/me": () => lea,
    "GET /playlists": () => [current],
    "GET /playlists/1": () => current,
    "GET /playlists/1/tracks": () => [],
    "PATCH /playlists/1": (body) => (current = { ...current, ...(body as object) }),
  });
  renderApp("/playlists/1");
  await userEvent.click(await screen.findByRole("button", { name: "Options for Road trip" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Hide from profile" }));
  expect(await screen.findByText("Hidden")).toBeInTheDocument();
  expect(current.is_hidden).toBe(true);
  await userEvent.click(screen.getByRole("button", { name: "Options for Road trip" }));
  expect(await screen.findByRole("menuitem", { name: "Show on profile" })).toBeInTheDocument();
});

test("a visitor does not duel", async () => {
  fakeApi({
    "GET /users/me": () => lea,
    "GET /playlists": () => [],
    "GET /playlists/1": () => playlist({ owner: max, role: "viewer" }),
    "GET /playlists/1/tracks": () => [],
  });
  const router = renderApp("/playlists/1/duel");
  await waitFor(() => expect(router.state.location.pathname).toBe("/playlists/1"));
});

test("the edit dialog closes once the new title is saved", async () => {
  let current = playlist();
  const calls = fakeApi({
    "GET /users/me": () => lea,
    "GET /playlists": () => [current],
    "GET /playlists/1": () => current,
    // Slower than the playlist, as for real: the page shows the new one before everything is fresh.
    "GET /playlists/1/tracks": () => new Promise((resolve) => setTimeout(() => resolve([]), 50)),
    "PATCH /playlists/1": () => (current = playlist({ title: "Holidays" })),
  });
  renderApp("/playlists/1");
  await userEvent.click(await screen.findByRole("button", { name: "Options for Road trip" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
  const title = await screen.findByRole("textbox", { name: "Title" });
  await userEvent.clear(title);
  await userEvent.type(title, "Holidays");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(calls.find((c) => c.key === "PATCH /playlists/1")?.body).toEqual({ title: "Holidays" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("the edit dialog forgets what was left without saving", async () => {
  fakeApi({
    "GET /users/me": () => lea,
    "GET /playlists": () => [playlist()],
    "GET /playlists/1": () => playlist(),
    "GET /playlists/1/tracks": () => [],
  });
  renderApp("/playlists/1");
  const open = async () => {
    await userEvent.click(await screen.findByRole("button", { name: "Options for Road trip" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
    return screen.findByRole("textbox", { name: "Title" });
  };
  await userEvent.type(await open(), " abandoned");
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(await open()).toHaveValue("Road trip");
});

test("another avatar is chosen in the settings, and shown everywhere", async () => {
  let me: Person = lea;
  const calls = fakeApi({
    "GET /users/me": () => me,
    "GET /playlists": () => [],
    "PUT /users/me/avatar": (body) => (me = { ...lea, avatar_design: (body as { design: string }).design }),
  });
  renderApp("/settings");
  const ground = (element: HTMLElement) => element.querySelector("svg")?.style.background;
  await userEvent.click(await screen.findByRole("button", { name: "Edit account" }));
  expect(await screen.findByRole("button", { name: "Save" })).toBeDisabled();
  await userEvent.click(screen.getByRole("radio", { name: "waves" }));
  await userEvent.click(screen.getByRole("radio", { name: "mono" }));
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  // The name and the email did not change: they are not sent.
  expect(calls.map((c) => c.key)).not.toContain("PATCH /users/me");
  expect(calls.find((c) => c.key === "PUT /users/me/avatar")?.body).toEqual({ design: expect.stringMatching(/^waves\.mono\.\d+$/) });
  expect(ground(screen.getAllByRole("button", { name: "Your account" })[0]!)).toBe("rgb(61, 58, 68)");
});

test("the picture and the name are saved together, and neither when the account is refused", async () => {
  let me: Person = lea;
  let refused = true;
  const calls = fakeApi({
    "GET /users/me": () => me,
    "GET /playlists": () => [],
    "PATCH /users/me": () => (refused ? Response.json({ detail: "No" }, { status: 422 }) : (me = { ...me, username: "leah" })),
    "PUT /users/me/avatar": (body) => (me = { ...me, avatar_design: (body as { design: string }).design }),
  });
  renderApp("/settings");
  await userEvent.click(await screen.findByRole("button", { name: "Edit account" }));
  await userEvent.click(await screen.findByRole("radio", { name: "waves" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Your account" }));
  await userEvent.type(dialog.getByLabelText("Name"), "h");
  await userEvent.click(dialog.getByRole("button", { name: "Save" }));
  expect(await dialog.findByRole("alert")).toBeInTheDocument();
  expect(calls.map((c) => c.key)).not.toContain("PUT /users/me/avatar");
  refused = false;
  await userEvent.click(dialog.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(calls.map((c) => c.key)).toContain("PUT /users/me/avatar");
  expect(within(screen.getByRole("main")).getByText("leah")).toBeInTheDocument();
});

test("the photo of someone is shown, or their drawing when it cannot be", async () => {
  fakeApi({
    "GET /users/me": () => lea,
    "GET /playlists": () => [],
    "GET /friends": () => ({ friends: [{ ...max, avatar_url: "/api/v1/photos/abc" }], received: [], sent: [] }),
  });
  renderApp("/friends");
  const row = (await screen.findByText("max")).closest("li")!;
  const photo = row.querySelector("img")!;
  expect(photo).toHaveAttribute("src", "/api/v1/photos/abc");
  fireEvent.error(photo);
  expect(row.querySelector("svg")).toBeInTheDocument();
});

describe("name and email", () => {
  function setup(save: (body: unknown) => unknown) {
    let me: object = lea;
    const calls = fakeApi({
      "GET /users/me": () => me,
      "GET /playlists": () => [],
      "POST /users/me/password": () => ({ access_token: "new" }),
      "PATCH /users/me": (body) => {
        const saved = save(body);
        if (!(saved instanceof Response)) me = saved as object;
        return saved;
      },
    });
    renderApp("/settings");
    return calls;
  }
  const open = async () => {
    await userEvent.click(await screen.findByRole("button", { name: "Edit account" }));
    return within(await screen.findByRole("dialog", { name: "Your account" }));
  };
  const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

  test("the name is shown as the server saved it", async () => {
    setup(() => ({ ...lea, username: "lea b" }));
    const dialog = await open();
    expect(dialog.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(dialog.queryByLabelText("Current password")).not.toBeInTheDocument();
    await userEvent.clear(dialog.getByLabelText("Name"));
    await userEvent.type(dialog.getByLabelText("Name"), "lea  b{Enter}");
    await closed();
    expect(within(screen.getByRole("main")).getByText("lea b")).toBeInTheDocument();
  });

  test("the password changes from there, without saving the rest", async () => {
    const calls = setup(() => lea);
    const dialog = await open();
    await userEvent.type(dialog.getByLabelText("Name"), "h");
    await userEvent.click(dialog.getByRole("button", { name: "Change password" }));
    const password = within(await screen.findByRole("dialog", { name: "Change your password" }));
    await userEvent.type(password.getByLabelText("Current password"), "password123");
    await userEvent.type(password.getByLabelText(/New password/), "password456{Enter}");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Change your password" })).not.toBeInTheDocument());
    expect(calls.map((c) => c.key)).toContain("POST /users/me/password");
    expect(calls.map((c) => c.key)).not.toContain("PATCH /users/me");
    expect(dialog.getByLabelText("Name")).toHaveValue("leah");
  });

  test("another email asks for the password, and a refusal stays in the dialog until it is closed", async () => {
    const calls = setup(() => Response.json({ detail: "The current password is wrong" }, { status: 403 }));
    const dialog = await open();
    await userEvent.clear(dialog.getByLabelText("Email"));
    await userEvent.type(dialog.getByLabelText("Email"), "new@example.com");
    await userEvent.type(dialog.getByLabelText("Current password"), "nope{Enter}");
    expect(await dialog.findByRole("alert")).toHaveTextContent("The current password is wrong");
    expect(calls.find((c) => c.key === "PATCH /users/me")?.body).toEqual({ username: "lea", email: "new@example.com", current_password: "nope" });
    await userEvent.keyboard("{Escape}");
    await closed();
    const again = await open();
    expect(again.getByLabelText("Email")).toHaveValue("lea@example.com");
    expect(again.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("shared playlist", () => {
  function setup({ owner = person(1, "lea"), others = [] as Person[] } = {}) {
    const members: Member[] = [owner, ...others].map((p) => ({ ...p, is_owner: p === owner, nb_comparisons: 5 }));
    const current = () => playlist({ owner, nb_members: members.length - 1, role: owner.user_id === lea.user_id ? "owner" : "member" });
    const calls = fakeApi({
      "GET /users/me": () => lea,
      "GET /friends": () => ({ friends: [max, zoe], received: [], sent: [] }),
      "GET /playlists": () => [current()],
      "GET /playlists/1": current,
      "GET /playlists/1/tracks": () => [{ track: track(1), elo_rating: 800, matches_played: 0, wins: 0, losses: 0, draws: 0 }],
      "GET /playlists/1/members": () => members,
      [`GET /playlists/1/members/${max.user_id}/tracks`]: () => [{ track: track(2), elo_rating: 900, matches_played: 5, wins: 5, losses: 0, draws: 0 }],
      "GET /playlists/1/members/1/tracks": () => [],
      "POST /playlists/1/members": (body) => {
        members.push({ ...[max, zoe].find((p) => p.user_id === (body as { user_id: number }).user_id)!, is_owner: false, nb_comparisons: 0 });
        return members;
      },
      "DELETE /playlists/1/members/1": () => ({ ok: true }),
      "POST /playlists/1/invites": () => ({ token: "mine", answers: [] }),
    });
    return { calls, router: renderApp("/playlists/1") };
  }

  test("the owner adds a friend", async () => {
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Share" }));
    await userEvent.click(await screen.findByRole("button", { name: /Rank together/ }));
    await userEvent.click(await screen.findByRole("button", { name: "Add max" }));
    expect(screen.getByRole("button", { name: "Remove Song 1", hidden: true })).toBeInTheDocument();
    const inside = screen.getByRole("list", { name: "In this playlist" });
    expect(await within(inside).findByText("max")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add max" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add zoe" })).toBeInTheDocument();
  });

  test("each person has a ranking of their own", async () => {
    const { calls, router } = setup({ owner: max, others: [person(1, "lea")] });
    const choose = async (name: RegExp) => {
      await userEvent.click(await screen.findByRole("button", { name: "Choose whose ranking to see" }));
      const people = within(await screen.findByRole("navigation", { name: "Whose ranking" }));
      await userEvent.click(people.getByRole("link", { name }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    };
    expect(await screen.findByText(/shared ranking/)).toHaveTextContent("max’s shared ranking");
    expect(screen.getByText("Average of 2 people")).toBeInTheDocument();
    await choose(/^max/);
    expect(await screen.findByText("Song 2")).toBeInTheDocument();
    expect(screen.queryByText("Song 1")).not.toBeInTheDocument();
    expect(screen.getByText(/own ranking/)).toHaveTextContent("max’s own ranking");
    expect(screen.getByText("From their 5 duels only")).toBeInTheDocument();
    expect(router.state.location.search).toBe(`?by=${max.user_id}`);
    expect(calls.some((c) => c.key === `GET /playlists/1/members/${max.user_id}/tracks`)).toBe(true);
    await choose(/Together/);
    expect(await screen.findByText("Song 1")).toBeInTheDocument();
  });

  test("the ranking of a person is compared with mine, or with another one", async () => {
    const rows = (...ids: number[]) => ids.map((id) => ({ track: track(id), elo_rating: 900, matches_played: 5, wins: 5, losses: 0, draws: 0 }));
    const members = [{ ...lea, is_owner: true, nb_comparisons: 5 }, { ...max, is_owner: false, nb_comparisons: 5 }, { ...zoe, is_owner: false, nb_comparisons: 0 }];
    const shared = playlist({ owner: person(1, "lea"), nb_members: 2, role: "owner", nb_comparisons: 10 });
    fakeApi({
      "GET /users/me": () => lea,
      "GET /friends": () => ({ friends: [max, zoe], received: [], sent: [] }),
      "GET /playlists": () => [shared],
      "GET /playlists/1": () => shared,
      "GET /playlists/1/tracks": () => rows(1, 2, 3),
      "GET /playlists/1/members": () => members,
      "GET /playlists/1/members/1/tracks": () => rows(3, 1, 2),
      [`GET /playlists/1/members/${max.user_id}/tracks`]: () => rows(1, 2),
    });
    const router = renderApp("/playlists/1");
    const row = async (name: string) => (await screen.findByText(name)).closest("li")!;
    const show = async (name: RegExp) => {
      await userEvent.click(await screen.findByRole("button", { name: "Choose whose ranking to see" }));
      await userEvent.click(within(await screen.findByRole("dialog")).getByRole("link", { name }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    };
    const compareWith = async (name: RegExp) => {
      await userEvent.click(await screen.findByRole("button", { name: /^Compared with|duels only$/ }));
      await userEvent.click(await screen.findByRole("menuitemradio", { name }));
      await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    };

    // The ranking of all is alone.
    expect(await screen.findByText("Average of 3 people")).toBeInTheDocument();
    expect(await row("Song 1")).not.toHaveTextContent("place");

    // The one of someone is next to mine at once, and mine next to the one of all.
    await show(/max/);
    expect(await screen.findByRole("button", { name: "Compared with you" })).toBeInTheDocument();
    await waitFor(async () => expect(await row("Song 1")).toHaveTextContent("1 place higher than in your ranking"));
    expect(router.state.location.search).toBe(`?by=${max.user_id}`);
    await show(/You/);
    expect(await screen.findByRole("button", { name: "Compared with the average" })).toBeInTheDocument();
    await waitFor(async () => expect(await row("Song 3")).toHaveTextContent("2 places higher than in the shared ranking"));

    // Another choice stays from one person to the next.
    await compareWith(/max/);
    await waitFor(async () => expect(await row("Song 1")).toHaveTextContent("1 place lower than in max’s ranking"));
    expect(await row("Song 3")).toHaveTextContent("No place in max’s ranking yet");
    await show(/Together/);
    expect(router.state.location.search).toBe(`?with=${max.user_id}`);
    await waitFor(async () => expect(await row("Song 1")).toHaveTextContent("The same place as in max’s ranking"));

    // Nobody: the ranking alone, until one asks again.
    await show(/You/);
    await compareWith(/Nobody/);
    expect(await screen.findByRole("button", { name: "From your 5 duels only" })).toBeInTheDocument();
    expect(await row("Song 1")).not.toHaveTextContent("place");
    await compareWith(/Together/);
    expect(router.state.location.search).toBe("?by=1");
  });

  test("a member sends their own ranking, but does not choose who ranks it", async () => {
    setup({ owner: max, others: [person(1, "lea")] });
    await userEvent.click(await screen.findByRole("button", { name: "Share" }));
    expect(await screen.findByText(/from your own duels only/)).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Copy the link" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Rank together/ })).not.toBeInTheDocument();
  });

  test("a member can only leave", async () => {
    const { calls, router } = setup({ owner: max, others: [person(1, "lea")] });
    expect(await screen.findByText("Song 1")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove Song 1" })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: "Options for Road trip" }));
    expect(screen.queryByRole("menuitem", { name: "Update from Deezer" })).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Delete" })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole("menuitem", { name: "Leave" }));
    await userEvent.click(await screen.findByRole("button", { name: "Leave" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(calls.some((c) => c.key === "DELETE /playlists/1/members/1")).toBe(true);
  });

  test("guests have no friends", async () => {
    fakeApi({
      "GET /users/me": () => ({ ...lea, is_guest: true }),
      "GET /playlists": () => [playlist()],
      "GET /playlists/1": () => playlist(),
      "GET /playlists/1/tracks": () => [],
    });
    renderApp("/playlists/1");
    expect(await screen.findByRole("button", { name: "Options for Road trip" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Friends/ })).not.toBeInTheDocument();
  });
});

describe("friends who rank the same music", () => {
  const ranking = (id: number, name: string) => ({ ...person(id, name), playlist_id: id * 10, nb_comparisons: 12, placement_progress: 0.8 });
  const setup = (rankings: unknown[], me: object = lea) =>
    fakeApi({
      "GET /users/me": () => me,
      "GET /friends": () => ({ friends: [max], received: [], sent: [] }),
      "GET /playlists": () => [],
      "GET /playlists/20": () => playlist({ playlist_id: 20, owner: max, role: "viewer" }),
      "GET /playlists/20/tracks": () => [],
      "GET /friends/rankings": () => rankings,
    });

  test("a few faces, then all of them in a window", async () => {
    setup(["max", "zoe", "tom", "ana", "leo", "eva", "sam"].map((name, i) => ranking(i + 2, name)));
    const router = renderApp("/playlists/20");
    // Max's ranking is the page itself.
    expect(await screen.findByText("6 other friends ranked it")).toBeInTheDocument();
    const faces = within(screen.getByRole("list", { name: "Friends who ranked it" }));
    expect(faces.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/playlists/30", "/playlists/40", "/playlists/50", "/playlists/60", "/playlists/70"]);
    await userEvent.click(faces.getByRole("button", { name: "See all the friends who ranked it" }));
    const all = within(await screen.findByRole("dialog"));
    expect(all.getAllByText("12 duels, 80% ranked")).toHaveLength(6);
    await userEvent.click(all.getByRole("link", { name: /sam/ }));
    expect(router.state.location.pathname).toBe("/playlists/80");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  test("the ranking of a friend is compared with mine", async () => {
    const rows = (...ids: number[]) => ids.map((id) => ({ track: track(id), elo_rating: 900, matches_played: 5, wins: 5, losses: 0, draws: 0 }));
    fakeApi({
      "GET /users/me": () => lea,
      "GET /friends": () => ({ friends: [max], received: [], sent: [] }),
      "GET /playlists": () => [playlist({ nb_comparisons: 5 })],
      "GET /playlists/20": () => playlist({ playlist_id: 20, owner: max, role: "viewer", nb_comparisons: 5 }),
      "GET /playlists/20/tracks": () => rows(1, 2, 3),
      "GET /playlists/1/tracks": () => rows(3, 2, 1),
      "GET /friends/rankings": () => [],
    });
    renderApp("/playlists/20");
    expect(await screen.findByRole("button", { name: "Compared with you" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Song 1").closest("li")).toHaveTextContent("2 places higher than in your ranking"));
    expect(screen.getByText("Song 2").closest("li")).toHaveTextContent("The same place as in your ranking");
  });

  test("nothing without any, and guests are not asked", async () => {
    const calls = setup([ranking(2, "max")], { ...lea, is_guest: true });
    renderApp("/playlists/20");
    await screen.findByRole("heading", { name: "Road trip" });
    expect(calls.map((c) => c.key)).not.toContain("GET /friends/rankings");
    expect(screen.queryByRole("list", { name: "Friends who ranked it" })).not.toBeInTheDocument();
  });
});
