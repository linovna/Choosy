import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session, type Friends, type Member, type Person } from "@/lib/api";
import { fakeApi, playlist, renderApp, track } from "@/test/render";

const person = (user_id: number, username: string): Person => ({ user_id, username, avatar_url: null });
const lea = { ...person(1, "lea"), email: "lea@example.com", is_guest: false };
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

describe("shared playlist", () => {
  function setup({ owner = person(1, "lea"), others = [] as Person[] } = {}) {
    const members: Member[] = [owner, ...others].map((p) => ({ ...p, is_owner: p === owner, nb_comparisons: 5 }));
    const current = () => playlist({ owner, nb_members: members.length - 1 });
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
