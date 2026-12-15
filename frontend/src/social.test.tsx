import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session, type Friends, type HiddenProfile, type Member, type Person, type Profile } from "@/lib/api";
import { fakeApi, playlist, renderApp, track } from "@/test/render";

const person = (user_id: number, username: string): Person => ({ user_id, username, avatar_url: null });
const lea = { ...person(1, "lea"), email: "lea@example.com", is_guest: false, is_suggested: true, is_private: false };
const max = person(2, "max");
const zoe = person(3, "zoe");

beforeEach(() => session.set("token"));
afterEach(() => vi.unstubAllGlobals());

describe("friends", () => {
  function setup(start: Partial<Friends> = {}) {
    let lists: Friends = { friends: [], received: [], sent: [], ...start };
    const calls = fakeApi({
      "GET /users/me": () => lea,
      "GET /playlists": () => [],
      "GET /friends": () => lists,
      "POST /friends": (body) => {
        if ((body as { username: string }).username !== "max") return Response.json({ detail: "Nobody has this username" }, { status: 404 });
        return (lists = { ...lists, sent: [max] });
      },
      "POST /friends/2/accept": () => (lists = { ...lists, received: [], friends: [max] }),
    });
    renderApp("/friends");
    return calls;
  }

  test("a request is sent by username, and an unknown one is refused", async () => {
    setup();
    await userEvent.type(await screen.findByLabelText("Add a friend"), "nobody{Enter}");
    expect(await screen.findByText("Nobody has this username")).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("Add a friend"));
    await userEvent.type(screen.getByLabelText("Add a friend"), " max {Enter}");
    expect(within(await screen.findByRole("region", { name: "Waiting for an answer" })).getByText("max")).toBeInTheDocument();
  });

  test("accepting a request clears the badge", async () => {
    setup({ received: [max] });
    expect((await screen.findAllByLabelText("1 friend request")).length).toBeGreaterThan(0);
    await userEvent.click(await screen.findByRole("button", { name: "Accept max" }));
    expect(within(await screen.findByRole("region", { name: "Your friends" })).getByText("max")).toBeInTheDocument();
    expect(screen.queryByLabelText("1 friend request")).not.toBeInTheDocument();
  });
});

test("a friend of a friend is suggested, then asked", async () => {
  let suggestions = [{ ...zoe, nb_mutual_friends: 1 }];
  const calls = fakeApi({
    "GET /users/me": () => lea,
    "GET /playlists": () => [],
    "GET /friends": () => ({ friends: [max], received: [], sent: [] }),
    "GET /friends/suggestions": () => suggestions,
    "POST /friends": () => {
      suggestions = [];
      return { friends: [max], received: [], sent: [zoe] };
    },
  });
  renderApp("/friends");
  expect(await screen.findByText("1 friend in common")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Add zoe" }));
  expect(within(await screen.findByRole("region", { name: "Waiting for an answer" })).getByText("zoe")).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole("region", { name: "People you may know" })).not.toBeInTheDocument());
  expect(calls.find((c) => c.key === "POST /friends")?.body).toEqual({ username: "zoe" });
});

describe("profile", () => {
  const profile = (over: Partial<Profile> = {}): Profile => ({
    hidden: false,
    user: { ...max, username: "max/é 1" },
    relation: "none",
    member_since: "2026-12-15T12:00:00Z",
    nb_friends: 2,
    nb_comparisons: 1234,
    nb_playlists: 3,
    mutual_friends: [zoe],
    playlists: [],
    favourites: [],
    agreement: null,
    ...over,
  });
  function setup(start: Profile | HiddenProfile) {
    let current = start;
    const calls = fakeApi({
      "GET /users/me": () => lea,
      "GET /playlists": () => [],
      "GET /friends": () => ({ friends: [], received: [], sent: [] }),
      "GET /profiles": () => current,
      "POST /friends": () => {
        current = { ...current, relation: "sent" };
        return { friends: [], received: [], sent: [max] };
      },
    });
    renderApp(`/u/${encodeURIComponent(start.user.username)}`);
    return calls;
  }

  test("shows the figures, and asks to be friends", async () => {
    const calls = setup(profile());
    expect(await screen.findByRole("heading", { name: "max/é 1" })).toBeInTheDocument();
    expect(screen.getByText("1,234")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Playlists" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /1 in common/ }));
    expect(within(await screen.findByRole("dialog")).getByRole("link", { name: "zoe" })).toHaveAttribute("href", "/u/zoe");
    await userEvent.keyboard("{Escape}");
    await userEvent.click(await screen.findByRole("button", { name: "Add friend" }));
    expect(await screen.findByRole("link", { name: "Request sent" })).toBeInTheDocument();
    expect(calls.find((c) => c.key === "POST /friends")?.body).toEqual({ username: "max/é 1" });
  });

  test("private, shows a name and how to ask", async () => {
    setup({ hidden: true, user: max, relation: "none" });
    expect(await screen.findByText("Private profile")).toBeInTheDocument();
    expect(screen.queryByText("Duels")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add friend" }));
    expect(await screen.findByRole("link", { name: "Request sent" })).toBeInTheDocument();
  });

  test("shows the agreement and the playlists", async () => {
    const { playlist_id, kind, title, artist, picture_med, picture_big, nb_tracks } = playlist();
    setup(
      profile({
        relation: "friends",
        agreement: { share: 0.728, nb_tracks: 20, both_love: [track(1)], disagreements: [{ track: track(2), my_rank: 1, their_rank: 19 }] },
        playlists: [
          { playlist_id, kind, title, artist, picture_med, picture_big, nb_tracks, visibility: "friends", nb_members: 0, nb_comparisons: 9, placement_progress: 0.5, podium: [track(3)] },
        ],
      }),
    );
    const agreement = within(await screen.findByRole("region", { name: "Agreement" }));
    expect(agreement.getByText("72%")).toBeInTheDocument();
    expect(agreement.getByText("You #1, max/é 1 #19")).toBeInTheDocument();
    const playlists = within(screen.getByRole("region", { name: "Playlists" }));
    expect(playlists.getByRole("link", { name: "Road trip" })).toHaveAttribute("href", "/playlists/1");
    expect(playlists.getByText("Song 3")).toBeInTheDocument();
    expect(playlists.queryByTitle("Friends")).not.toBeInTheDocument();
  });

  test("one's own says who sees each playlist", async () => {
    const { playlist_id, kind, title, artist, picture_med, picture_big, nb_tracks } = playlist();
    setup(
      profile({
        user: lea,
        relation: "self",
        playlists: [
          { playlist_id, kind, title, artist, picture_med, picture_big, nb_tracks, visibility: "private", nb_members: 0, nb_comparisons: 9, placement_progress: 0.5, podium: [] },
        ],
      }),
    );
    expect(await screen.findByTitle("Private")).toBeInTheDocument();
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
  expect(await screen.findByRole("link", { name: "max" })).toHaveAttribute("href", "/u/max");
  for (const name of [/^Remove/, /^Options/, /^Update/, /^Share/]) expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /ranking/ })).not.toBeInTheDocument();
  expect(calls.some((c) => c.key.endsWith("/members"))).toBe(false);
  await userEvent.click(screen.getByRole("button", { name: "Rank it too" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/playlists/2"));
  expect(calls.find((c) => c.key === "POST /playlists/import")?.body).toEqual({ playlist_url_or_id: "https://www.deezer.com/playlist/99", overwrite: false });
});

test("with a private profile, a public playlist is for friends", async () => {
  let me = lea;
  const calls = fakeApi({
    "GET /users/me": () => me,
    "PATCH /users/me": (body) => (me = { ...me, ...(body as object) }),
    "GET /playlists": () => [playlist({ visibility: "public" })],
    "GET /playlists/1": () => playlist({ visibility: "public" }),
    "GET /playlists/1/tracks": () => [],
    "PATCH /playlists/1": () => playlist({ visibility: "public" }),
  });
  const router = renderApp("/settings");
  const toggle = await screen.findByRole("switch", { name: "Private profile" });
  expect(toggle).not.toBeChecked();
  await userEvent.click(toggle);
  await waitFor(() => expect(me.is_private).toBe(true));
  expect(toggle).toBeChecked();

  await act(() => router.navigate("/playlists/1"));
  expect(await screen.findByTitle("Who can see it")).toHaveTextContent("Friends");
  await userEvent.click(screen.getByRole("button", { name: "Options for Road trip" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
  expect(await screen.findByRole("radio", { name: "Friends" })).toBeChecked();
  expect(screen.getByRole("radio", { name: "Public" })).toBeDisabled();
  // Another change keeps the choice for the day the profile opens again.
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(calls.find((c) => c.key === "PATCH /playlists/1")?.body).toMatchObject({ visibility: "public" }));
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

test("the owner chooses who sees a playlist", async () => {
  let current = playlist();
  const calls = fakeApi({
    "GET /users/me": () => lea,
    "GET /playlists": () => [current],
    "GET /playlists/1": () => current,
    // Slower than the playlist, as for real: the page shows the new one before everything is fresh.
    "GET /playlists/1/tracks": () => new Promise((resolve) => setTimeout(() => resolve([]), 50)),
    "PATCH /playlists/1": () => (current = playlist({ visibility: "public" })),
  });
  renderApp("/playlists/1");
  await userEvent.click(await screen.findByRole("button", { name: "Options for Road trip" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
  expect(await screen.findByRole("radio", { name: "Friends" })).toBeChecked();
  await userEvent.click(screen.getByRole("radio", { name: "Public" }));
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(calls.find((c) => c.key === "PATCH /playlists/1")?.body).toEqual({ title: "Road trip", visibility: "public" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(screen.getByTitle("Who can see it")).toHaveTextContent("Public");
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
      "POST /playlists/1/members": (body) => {
        members.push({ ...[max, zoe].find((p) => p.user_id === (body as { user_id: number }).user_id)!, is_owner: false, nb_comparisons: 0 });
        return members;
      },
      "DELETE /playlists/1/members/1": () => ({ ok: true }),
    });
    return { calls, router: renderApp("/playlists/1") };
  }

  test("the owner adds a friend", async () => {
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Share with friends" }));
    await userEvent.click(await screen.findByRole("button", { name: "Add max" }));
    expect(screen.getByRole("button", { name: "Remove Song 1", hidden: true })).toBeInTheDocument();
    const inside = screen.getByRole("list", { name: "In this playlist" });
    expect(await within(inside).findByText("max")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add max" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add zoe" })).toBeInTheDocument();
  });

  test("a member sees who is in, and can only leave", async () => {
    const { calls, router } = setup({ owner: max, others: [person(1, "lea")] });
    await userEvent.click(await screen.findByRole("button", { name: "Shared: 2 people" }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("Owner, 5 duels")).toBeInTheDocument();
    expect(within(dialog).queryByText("Your friends")).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Close" }));

    expect(screen.getByText("Song 1")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove Song 1" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Update from Deezer" })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: "Options for Road trip" }));
    expect(screen.queryByRole("menuitem", { name: "Delete" })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole("menuitem", { name: "Leave" }));
    await userEvent.click(await screen.findByRole("button", { name: "Leave" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(calls.some((c) => c.key === "DELETE /playlists/1/members/1")).toBe(true);
  });

  test("guests do not share", async () => {
    fakeApi({
      "GET /users/me": () => ({ ...lea, is_guest: true }),
      "GET /playlists": () => [playlist()],
      "GET /playlists/1": () => playlist(),
      "GET /playlists/1/tracks": () => [],
    });
    renderApp("/playlists/1");
    expect(await screen.findByRole("button", { name: "Options for Road trip" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Share with friends" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Friends/ })).not.toBeInTheDocument();
  });
});
