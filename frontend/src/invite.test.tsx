import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session, type InviteComparison } from "@/lib/api";
import { pendingInvite } from "@/lib/invites";
import { contender, fakeApi, playlist, renderApp, track } from "@/test/render";

const lea = { user_id: 1, username: "lea", avatar_url: null, avatar_design: null };
const account = { ...lea, user_id: 2, username: "max", email: "max@example.com", is_guest: false, is_suggested: true, visibility: "public", instagram: null, tiktok: null, snapchat: null };
const guest = { ...account, username: "guest-1", is_guest: true };
const invite = { sender: lea, befriends: true, kind: "album", title: "Discovery", artist: "Daft Punk", picture_med: null, picture_big: null, nb_tracks: 8 };
const comparison = (over: Partial<InviteComparison> = {}): InviteComparison => ({
  is_sender: false,
  relation: "none",
  playlist_id: 7,
  waiting_for: null,
  compatibility: { score: 0.78, is_sure: false, nb_tracks: 8, both_love: [], disagreements: [{ track: track(5), my_love: 1.5, their_love: -1.5, my_place: 1, their_place: 8, nb_compared: 8 }] },
  my_top: [track(5)],
  their_top: [track(6)],
  ...over,
});
const mine = playlist({ playlist_id: 7, kind: "album", title: "Discovery", artist: "Daft Punk", nb_comparisons: 8 });

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

test("a new visitor plays at once, then sees the agreement at the first pause", async () => {
  // As on the server: nothing to compare before the first duels.
  let played = false;
  fakeApi({
    "GET /invites/abc": () => invite,
    "POST /invites/abc/guest": () => ({ playlist_id: 7, access_token: "guest-token" }),
    "GET /invites/abc/comparison": () => (played ? comparison() : comparison({ waiting_for: "me", compatibility: null })),
    "GET /users/me": () => guest,
    "GET /playlists": () => [mine],
    "GET /playlists/7": () => mine,
    "GET /matchups/next": () => {
      played = true;
      return { playlist_id: 7, track_a: contender(5), track_b: contender(6), dose_done: true };
    },
  });
  renderApp("/i/abc");
  expect(await screen.findByRole("heading", { name: "I ranked Discovery. Would you agree?" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Start" }));
  expect(await screen.findByRole("heading", { name: "On the same wavelength" })).toBeInTheDocument();
  expect(screen.getByText("78%")).toBeInTheDocument();
  expect(screen.getByText("You #1, lea #8 of 8")).toBeInTheDocument();
  expect(session.get()).toBe("guest-token");
  await waitFor(() => expect(pendingInvite.of(7)).toBeUndefined());
  expect(screen.getByRole("button", { name: "Be friends with lea" })).toBeInTheDocument();
});

test("too early to compare: the duels go on past the pause", async () => {
  session.set("token");
  pendingInvite.remember(7, "abc");
  const calls = fakeApi({
    "GET /invites/abc": () => invite,
    "GET /invites/abc/comparison": () => comparison({ waiting_for: "me", compatibility: null }),
    "POST /invites/abc/start": () => ({ playlist_id: 7 }),
    "GET /users/me": () => account,
    "GET /playlists": () => [mine],
    "GET /playlists/7": () => mine,
    "GET /matchups/next": () => ({ playlist_id: 7, track_a: contender(5), track_b: contender(6), dose_done: true }),
  });
  renderApp("/i/abc");
  await userEvent.click(await screen.findByRole("button", { name: "Keep ranking" }));
  expect(await screen.findByRole("heading", { name: "Which do you prefer?" })).toBeInTheDocument();
  expect(pendingInvite.of(7)).toBe("abc");
  expect(calls.some((c) => c.key === "POST /invites/abc/guest")).toBe(false);
});

test("the friendship of the link is accepted with one button, then another friend can be asked", async () => {
  session.set("token");
  let relation: InviteComparison["relation"] = "none";
  fakeApi({
    "GET /invites/abc": () => invite,
    "GET /invites/abc/comparison": () => comparison({ relation }),
    "POST /invites/abc/friend": () => {
      relation = "friends";
      return null;
    },
    "GET /users/me": () => account,
    "GET /playlists": () => [mine],
    "GET /playlists/7": () => mine,
  });
  renderApp("/i/abc");
  await userEvent.click(await screen.findByRole("button", { name: "Be friends with lea" }));
  expect(await screen.findByRole("button", { name: "Ask another friend" })).toBeInTheDocument();
});

test("without the offer, nothing speaks of friendship", async () => {
  session.set("token");
  fakeApi({
    "GET /invites/abc": () => ({ ...invite, befriends: false }),
    "GET /invites/abc/comparison": () => comparison(),
    "GET /users/me": () => account,
    "GET /playlists": () => [mine],
    "GET /playlists/7": () => mine,
  });
  renderApp("/i/abc");
  expect(await screen.findByRole("button", { name: "Ask another friend" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Be friends/ })).not.toBeInTheDocument();
});

test("a link that is gone", async () => {
  fakeApi({});
  renderApp("/i/gone");
  expect(await screen.findByText("This link leads nowhere")).toBeInTheDocument();
});

describe("sharing", () => {
  const setup = (over: Record<string, (body: unknown) => unknown> = {}, me: object = account) => {
    session.set("token");
    const calls = fakeApi({
      "GET /users/me": () => me,
      "GET /playlists": () => [mine],
      "GET /playlists/7": () => mine,
      "GET /playlists/7/tracks": () => [],
      "GET /playlists/7/members": () => [],
      "GET /friends": () => ({ friends: [], received: [], sent: [] }),
      "POST /playlists/7/invites": (body) => ({ token: (body as { befriends: boolean }).befriends ? "friend" : "plain" }),
      ...over,
    });
    renderApp("/playlists/7");
    return calls;
  };

  test("copies a link on a computer, with or without the friendship", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(await screen.findByRole("button", { name: "Share" }));
    const dialog = within(await screen.findByRole("dialog"));
    await waitFor(() => expect(dialog.getByRole("button", { name: "Copy the link" })).toBeEnabled());
    await user.click(dialog.getByRole("button", { name: "Copy the link" }));
    expect(await navigator.clipboard.readText()).toBe(`I ranked Discovery by Daft Punk. Would you agree? ${location.origin}/i/friend`);
    expect(dialog.getByRole("status")).toHaveTextContent("Link copied");
    await user.click(dialog.getByRole("switch", { name: "Offer to be friends" }));
    await waitFor(() => expect(dialog.getByRole("button", { name: "Copy the link" })).toBeEnabled());
    await user.click(dialog.getByRole("button", { name: "Copy the link" }));
    expect(await navigator.clipboard.readText()).toContain("/i/plain");
  });

  test("says what is missing before there is something to compare", async () => {
    setup({ "POST /playlists/7/invites": () => Response.json({ detail: "Play 2 more duels first" }, { status: 409 }) });
    await userEvent.click(await screen.findByRole("button", { name: "Share" }));
    expect(await screen.findByText("Play 2 more duels first.")).toBeInTheDocument();
  });

  test("ranking together is a second view, and the window opens again on the link", async () => {
    const user = userEvent.setup();
    setup({ "GET /friends": () => ({ friends: [lea], received: [], sent: [] }), "GET /playlists/7/members": () => [{ ...account, is_owner: true, nb_comparisons: 8 }] });
    await user.click(await screen.findByRole("button", { name: "Share" }));
    await user.click(await screen.findByRole("button", { name: /Rank together/ }));
    expect(await screen.findByRole("button", { name: "Add lea" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Copy the link" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByRole("button", { name: "Copy the link" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Rank together/ }));
    await user.keyboard("{Escape}");
    await user.click(await screen.findByRole("button", { name: "Share" }));
    expect(await screen.findByRole("button", { name: "Copy the link" })).toBeInTheDocument();
  });

  test("a guest is offered an account first", async () => {
    const calls = setup({}, guest);
    await userEvent.click(await screen.findByRole("button", { name: "Share" }));
    await userEvent.click(await screen.findByRole("button", { name: "Create an account" }));
    expect(await screen.findByText("Stay with us?")).toBeInTheDocument();
    expect(calls.some((c) => c.key === "POST /playlists/7/invites")).toBe(false);
  });
});

test("the names on other networks are saved from the settings", async () => {
  session.set("token");
  const calls = fakeApi({
    "GET /users/me": () => account,
    "GET /playlists": () => [],
    "GET /friends": () => ({ friends: [], received: [], sent: [] }),
    "PATCH /users/me": (body) => ({ ...account, instagram: (body as { instagram: string }).instagram.replace("@", "") || null }),
  });
  renderApp("/settings");
  await userEvent.click(await screen.findByRole("button", { name: "Add Instagram" }));
  await userEvent.type(screen.getByLabelText("Instagram"), "@max.m{Enter}");
  expect(await screen.findByText("max.m")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Add Instagram" })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Open Instagram" })).toHaveAttribute("href", "https://www.instagram.com/max.m/");
  expect(calls.find((c) => c.key === "PATCH /users/me")?.body).toEqual({ instagram: "@max.m" });

  await userEvent.click(screen.getByRole("button", { name: "Remove Instagram" }));
  expect(await screen.findByRole("button", { name: "Add Instagram" })).toBeInTheDocument();
  expect(calls.filter((c) => c.key === "PATCH /users/me").at(-1)?.body).toEqual({ instagram: "" });
});
