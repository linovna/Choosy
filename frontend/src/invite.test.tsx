import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session, type InviteComparison } from "@choosy/shared/api";
import { FRENCH } from "@choosy/shared/fr/french";
import { speak } from "@choosy/shared/i18n";
import { pendingInvite } from "@/lib/invites";
import { contender, fakeApi, playlist, renderApp, track } from "@/test/render";

const lea = { user_id: 1, code: "leacode", username: "lea", avatar_url: null, avatar_design: null };
const account = { ...lea, user_id: 2, code: "maxcode", username: "max", email: "max@example.com", is_guest: false, is_suggested: true, visibility: "public", instagram: null, tiktok: null, snapchat: null };
const guest = { ...account, username: "guest-1", is_guest: true };
const invite = { sender: lea, befriends: true, kind: "album", title: "Discovery", artist: "Daft Punk", picture_med: null, picture_big: null, nb_tracks: 8 };
const comparison = (over: Partial<InviteComparison> = {}): InviteComparison => ({
  is_sender: false,
  has_joined: true,
  needs_name: false,
  person: { ...lea, record_skin: null },
  relation: "none",
  playlist_id: 7,
  waiting_for: null,
  is_brief: false,
  nb_people: 2,
  compatibility: { score: 0.78, is_sure: false, nb_tracks: 8, both_love: [], disagreements: [{ track: track(5), my_love: 1.5, their_love: -1.5, my_place: 1, their_place: 8, nb_compared: 8 }] },
  my_top: [track(5)],
  their_top: [track(6)],
  ...over,
});
const mine = playlist({ playlist_id: 7, kind: "album", title: "Discovery", artist: "Daft Punk", nb_comparisons: 8 });

beforeEach(() => localStorage.clear());
afterEach(() => {
  speak("en");
  vi.unstubAllGlobals();
});

test("a new visitor plays at once, sees the agreement at the first pause, and the others with an account", async () => {
  // As on the server: nothing to compare before the first duels.
  let played = false;
  fakeApi({
    "GET /invites/abc": () => invite,
    "POST /invites/abc/guest": () => ({ playlist_id: 7, access_token: "guest-token" }),
    "GET /invites/abc/comparison": () =>
      played
        ? comparison({ is_brief: true })
        : comparison({ waiting_for: "me", compatibility: null }),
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
  expect(await screen.findByRole("heading", { name: "Sharing headphones?" })).toBeInTheDocument();
  expect(screen.getByText("78%")).toBeInTheDocument();
  expect(session.get()).toBe("guest-token");
  await waitFor(() => expect(pendingInvite.of(7)).toBeUndefined());
  expect(screen.getByRole("button", { name: "See everything" })).toBeInTheDocument();
  // Both tops and where they disagree; the rest behind a lock.
  expect(screen.getByRole("region", { name: "lea's top 3" })).toBeInTheDocument();
  expect(screen.getByText("You #1, lea #8 of 8")).toBeInTheDocument();
  expect(screen.getByText("Every song, side by side")).toBeInTheDocument();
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

test("someone who ranked it before agrees first to be compared", async () => {
  session.set("token");
  let joined = false;
  fakeApi({
    "GET /invites/abc": () => invite,
    "GET /invites/abc/comparison": () => (joined ? comparison() : comparison({ has_joined: false, compatibility: null })),
    "POST /invites/abc/start": () => {
      joined = true;
      return { playlist_id: 7 };
    },
    "GET /users/me": () => account,
    "GET /playlists": () => [mine],
    "GET /playlists/7": () => mine,
  });
  renderApp("/i/abc");
  await userEvent.click(await screen.findByRole("button", { name: "See how much you agree" }));
  expect(await screen.findByText("78%")).toBeInTheDocument();
});

test("a guest says who they are before the result", async () => {
  session.set("guest-token");
  let name: unknown;
  fakeApi({
    "GET /invites/abc": () => invite,
    "GET /invites/abc/comparison": () => (name ? comparison() : comparison({ needs_name: true, compatibility: null })),
    "PUT /invites/abc/name": (body) => {
      name = (body as { name: string }).name;
      return null;
    },
    "GET /users/me": () => guest,
    "GET /playlists": () => [mine],
    "GET /playlists/7": () => mine,
  });
  renderApp("/i/abc");
  await userEvent.type(await screen.findByRole("textbox", { name: "What does lea call you?" }), " Max ");
  await userEvent.click(screen.getByRole("button", { name: "See how much you agree" }));
  expect(await screen.findByText("78%")).toBeInTheDocument();
  expect(name).toBe("Max");
});

describe("everyone who answered", () => {
  const person = (id: number, username: string, compatibility: number) => ({ user_id: id, username, avatar_url: null, avatar_design: null, record_skin: null, compatibility, is_sender: false });
  const group = { token: "plain", people: [person(3, "zoe", 0.81), person(4, "tom", 0.4)], closest: { people: [person(2, "max", 1), person(3, "zoe", 1)], compatibility: 0.81 }, favourite: track(5), divides: track(6) };

  test("the sender hears of the answers on Home, then sees who agrees", async () => {
    session.set("token");
    let seen = false;
    fakeApi({
      "GET /users/me": () => account,
      "GET /playlists": () => [mine],
      "GET /friends": () => ({ friends: [], received: [], sent: [] }),
      "GET /invites/asks": () => ({ received: [], sent: [] }),
      "GET /groups/invites": () => [],
      "GET /invites": () => (seen ? [] : [{ token: "abc", kind: "album", title: "Discovery", picture_med: null, people: group.people }]),
      "GET /invites/abc": () => ({ ...invite, sender: { ...lea, user_id: 2, code: "maxcode", username: "max" } }),
      "GET /invites/abc/comparison": () => comparison({ is_sender: true, relation: "self", compatibility: null }),
      "GET /invites/abc/group": () => {
        seen = true;
        return group;
      },
    });
    const router = renderApp("/");
    await userEvent.click(await screen.findByRole("link", { name: /answered you/ }));
    expect(await screen.findByRole("heading", { name: "zoe agrees with you most" })).toBeInTheDocument();
    expect(screen.getByText("3 people ranked Discovery.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "tom" })).toHaveAttribute("href", "/i/abc?with=4");
    expect(screen.getByText("What divides you").nextSibling).toHaveTextContent("Song 6");
    await router.navigate("/");
    await screen.findByRole("heading", { name: "Home" });
    await waitFor(() => expect(screen.queryByRole("link", { name: /answered you/ })).not.toBeInTheDocument());
  });

  test("a friend asks to rank an album: their link answers, or it is put away", async () => {
    session.set("token");
    const ask = { token: "abc", sender: lea, deezer_id: 302127, title: "Discovery", artist: "Daft Punk", picture_med: null, playlist_id: null, is_ready: false };
    let isAway = false;
    const asks = () => ({ received: isAway ? [] : [ask], sent: [] });
    fakeApi({
      "GET /users/me": () => account,
      "GET /playlists": () => [mine],
      "GET /invites": () => [],
      "GET /friends": () => ({ friends: [], received: [], sent: [] }),
      "GET /invites/asks": asks,
      "GET /groups/invites": () => [],
      "DELETE /invites/abc/ask": () => {
        isAway = true;
        return asks();
      },
    });
    renderApp("/friends/add");
    expect(await screen.findByRole("link", { name: /lea asks you to rank ?Discovery, Daft Punk/ })).toHaveAttribute("href", "/i/abc");
    // On a phone, the account button says it, and its menu says what: a dot without a number, for only one.
    expect(await screen.findByLabelText("1 waiting for you")).toBeEmptyDOMElement();
    await userEvent.click(screen.getAllByRole("button", { name: /Your account/ }).at(-1)!);
    expect(within(await screen.findByRole("menuitem", { name: /^Friends/ })).getByLabelText("1 from your friends")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(await screen.findByRole("button", { name: "Not now, Discovery" }));
    await waitFor(() => expect(screen.queryByRole("link", { name: /asks you to rank/ })).not.toBeInTheDocument());
  });

  test("the page of a link nobody answered yet is the ranking", async () => {
    session.set("token");
    fakeApi({
      "GET /users/me": () => account,
      "GET /playlists": () => [mine],
      "GET /playlists/7": () => mine,
      "GET /playlists/7/tracks": () => [],
      "GET /invites/abc": () => invite,
      "GET /invites/abc/comparison": () => comparison({ is_sender: true, relation: "self", compatibility: null }),
      "GET /invites/abc/group": () => ({ ...group, people: [], closest: null, favourite: null, divides: null }),
    });
    const router = renderApp("/i/abc");
    await waitFor(() => expect(router.state.location.pathname).toBe("/playlists/7"));
  });

  test("someone who did not answer is sent to the invitation", async () => {
    session.set("token");
    fakeApi({
      "GET /users/me": () => account,
      "GET /playlists": () => [],
      "GET /invites/abc": () => invite,
      "GET /invites/abc/comparison": () => comparison({ has_joined: false, playlist_id: null, waiting_for: null, compatibility: null }),
    });
    const router = renderApp("/i/abc/everyone");
    expect(await screen.findByRole("button", { name: "Start" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/i/abc");
  });
});

describe("sharing", () => {
  const setup = (over: Record<string, (body: unknown) => unknown> = {}, me: object = account) => {
    session.set("token");
    const calls = fakeApi({
      "GET /users/me": () => me,
      "GET /playlists": () => [mine],
      "GET /playlists/7": () => mine,
      "GET /playlists/7/tracks": () => [],
      "GET /friends": () => ({ friends: [], received: [], sent: [] }),
      "POST /playlists/7/invites": (body) => ({ token: (body as { befriends: boolean }).befriends ? "friend" : "plain", answers: [] }),
      ...over,
    });
    renderApp("/playlists/7");
    return calls;
  };

  test("copies a link on a computer, with or without the friendship", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(await screen.findByRole("button", { name: "Share" }));
    await user.click(await screen.findByRole("button", { name: "Link" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Send a link" }));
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

  test("the window opens again on who to ask", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(await screen.findByRole("button", { name: "Share" }));
    await user.click(await screen.findByRole("button", { name: "Story" }));
    expect(await screen.findByRole("dialog", { name: "Your story" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await user.click(await screen.findByRole("button", { name: "Share" }));
    expect(await screen.findByRole("dialog", { name: "Who else should rank it?" })).toBeInTheDocument();
  });

  test("a guest is offered an account first", async () => {
    const calls = setup({}, guest);
    await userEvent.click(await screen.findByRole("button", { name: "Share" }));
    await userEvent.click(await screen.findByRole("button", { name: "Create an account" }));
    expect(await screen.findByText("Stay with us?")).toBeInTheDocument();
    expect(calls.some((c) => c.key === "POST /playlists/7/invites")).toBe(false);
  });

  test("a story is made from the same window", async () => {
    const row = (id: number) => ({ track: track(id), position: id, elo_rating: 1100 - id, doubt: 50, tie_group: null, one_in: null, matches_played: 4, wins: 2, losses: 2, draws: 0 });
    const calls = setup({ "GET /playlists/7/tracks": () => [row(1), row(2)] });
    await userEvent.click(await screen.findByRole("button", { name: "Share" }));
    await userEvent.click(await screen.findByRole("button", { name: "Story" }));
    const choices = within(await screen.findByRole("group", { name: "Which image" }));
    expect(choices.getAllByRole("button").map((b) => b.textContent)).toEqual(["Your top", "A duel"]);
    // Anyone may see a story: its link never offers my friendship.
    expect(calls.filter((c) => c.key === "POST /playlists/7/invites").at(-1)?.body).toEqual({ befriends: false });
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

test("in French, how much we agree is said with the names and the numbers", async () => {
  speak("fr", FRENCH);
  session.set("token");
  fakeApi({
    "GET /invites/abc": () => invite,
    "GET /invites/abc/comparison": () => comparison({ person: { ...lea, username: "Ana", record_skin: null } }),
    "GET /invites/abc/group": () => ({ token: "abc", people: [], favourite: null, divides: null, closest: null }),
    "GET /users/me": () => account,
    "GET /playlists": () => [mine],
    "GET /playlists/7": () => mine,
  });
  renderApp("/i/abc");
  expect(await screen.findByText("Avec Ana, sur Discovery. Sur 10 duels, vous choisiriez le même titre environ 8 fois.")).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Le top 3 d’Ana" })).toBeInTheDocument();
  expect(screen.getByText("Moi n° 1, Ana n° 8 sur 8")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Ajouter Ana" })).toBeInTheDocument();
});
