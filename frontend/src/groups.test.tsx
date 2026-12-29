import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session, type GroupPage } from "@choosy/shared/api";
import { fakeApi, playlist, renderApp, track } from "@/test/render";

const person = (user_id: number, username: string) => ({ user_id, code: `${username}code`, username, avatar_design: null, record_skin: null });
const lea = { ...person(1, "lea"), email: "lea@example.com", eyes_skin: null, is_guest: false, is_suggested: true, visibility: "public" };
const max = person(2, "max");
const zoe = person(3, "zoe");
const friends = (...people: object[]) => ({ friends: people, received: [], sent: [] });
const discovery = { kind: "album" as const, deezer_id: 302127, title: "Discovery", artist: "Daft Punk", picture_med: null, picture_big: null };
const group = (over: Partial<GroupPage> = {}): GroupPage => ({
  code: "coloc", name: "Les colocs", is_open: true, people: [max], nb_people: 3, is_full: false, role: "member", proposed: [], waiting: [],
  members: [{ ...max, is_manager: true, is_guest: false }, { ...lea, is_manager: false, is_guest: false }], rankings: [{ ...discovery, nb_people: 2, is_ranked: true }], ...over,
});
const base = {
  "GET /users/me": () => lea,
  "GET /friends": () => friends(),
  "GET /groups/invites": () => [],
  "GET /playlists": () => [],
  "GET /groups/coloc": () => group(),
  "GET /groups/coloc/podiums": () => [{ kind: "album", deezer_id: 302127, tracks: ["One More Time", "Aerodynamic", "Digital Love"].map((title, i) => ({ ...track(i + 1), title })), people: [max, lea] }],
  "GET /groups/coloc/ranking": () => ({ people: [lea, max], nb_people: 3, tracks: [1, 2].map((id) => ({ track: track(id), score: 1 - id / 4, matches_played: 4, tie_group: null })) }),
};

beforeEach(() => session.set("token"));
afterEach(() => vi.unstubAllGlobals());

test("a group is made of people, then of a name, and its page opens", async () => {
  const calls = fakeApi({ ...base, "GET /friends": () => friends(max, zoe), "GET /groups": () => [], "POST /groups": () => group() });
  const router = renderApp("/friends/groups");
  await userEvent.click(await screen.findByRole("button", { name: "New group" }));
  const people = within(await screen.findByRole("dialog", { name: "Who is in the group?" }));
  expect(people.getByRole("button", { name: "Create without inviting" })).toBeInTheDocument();
  for (const name of ["max", "zoe"]) await userEvent.click(await people.findByRole("button", { name }));
  await userEvent.click(people.getByRole("button", { name: "Continue" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Name of the group" }));
  await userEvent.type(dialog.getByLabelText("Name"), " Les colocs ");
  await userEvent.click(dialog.getByRole("switch", { name: "Open to everyone" }));
  await userEvent.click(dialog.getByRole("button", { name: "Create and invite max and zoe" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/groups/coloc"));
  expect(calls.find((c) => c.key === "POST /groups")?.body).toEqual({ name: "Les colocs", is_open: false, invite: [2, 3] });
});

test("without a friend, a group starts with its name", async () => {
  const calls = fakeApi({ ...base, "GET /groups": () => [], "POST /groups": () => group() });
  renderApp("/friends/groups");
  await userEvent.click(await screen.findByRole("button", { name: "New group" }));
  await userEvent.type(await screen.findByLabelText("Name"), "Les colocs");
  await userEvent.click(screen.getByRole("button", { name: "Create the group" }));
  await waitFor(() => expect(calls.find((c) => c.key === "POST /groups")?.body).toEqual({ name: "Les colocs", is_open: true }));
});

test("friends who are not in it are invited, and it can be taken back", async () => {
  let waiting: GroupPage["waiting"] = [];
  const calls = fakeApi({
    ...base,
    "GET /friends": () => friends(max, zoe),
    "GET /groups/coloc": () => group({ waiting }),
    "POST /groups/coloc/invites": () => group({ waiting: (waiting = [{ ...zoe, is_declined: false }]) }),
    "DELETE /groups/coloc/invites/3": () => group({ waiting: (waiting = []) }),
  });
  renderApp("/groups/coloc");
  await userEvent.click(await screen.findByRole("link", { name: "Members" }));
  await userEvent.click(await screen.findByRole("button", { name: "Invite" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Invite to Les colocs" }));
  expect(dialog.getByRole("button", { name: /^Send a link/ })).toBeInTheDocument();
  expect(dialog.queryByRole("button", { name: "max" })).not.toBeInTheDocument();
  await userEvent.click(dialog.getByRole("button", { name: "zoe" }));
  await userEvent.click(dialog.getByRole("button", { name: "Invite zoe" }));
  expect(await dialog.findByRole("button", { name: "zoe, Invitation sent" })).toBeDisabled();
  expect(calls.find((c) => c.key === "POST /groups/coloc/invites")?.body).toEqual({ user_ids: [3] });
  await userEvent.keyboard("{Escape}");
  await userEvent.click(await screen.findByRole("button", { name: "Take back the invitation of zoe" }));
  await waitFor(() => expect(screen.queryByText("Invitation sent")).not.toBeInTheDocument());
});

test("its page shows a few rankings, and leads to all of them", async () => {
  fakeApi({ ...base, "GET /groups/coloc": () => group({ rankings: [1, 2, 3, 4, 5, 6, 7].map((id) => ({ ...discovery, deezer_id: id, title: `Album ${id}`, nb_people: 2, is_ranked: id !== 7 })) }) });
  renderApp("/groups/coloc");
  expect(await screen.findByRole("link", { name: "Album 6" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Album 7" })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("link", { name: "See all 7" }));
  expect(await screen.findByRole("link", { name: "Album 7" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Les colocs" })).toHaveAttribute("href", "/groups/coloc");
  await userEvent.click(screen.getByRole("button", { name: /^Everything/ }));
  await userEvent.click(await screen.findByRole("menuitem", { name: /^Not ranked by you/ }));
  await waitFor(() => expect(screen.queryByRole("link", { name: "Album 1" })).not.toBeInTheDocument());
  expect(screen.getByRole("link", { name: "Album 7" })).toBeInTheDocument();
});

test("my groups show what they rank, and what waits for me", async () => {
  const music = { ...discovery, deezer_id: 5 };
  fakeApi({ ...base, "GET /groups": () => [{ ...group(), covers: [], to_rank: [music, { ...music, deezer_id: 6 }] }] });
  renderApp("/friends/groups");
  expect(await screen.findByRole("link", { name: "Les colocs" })).toHaveAttribute("href", "/groups/coloc");
  expect(screen.getByText("Nothing in common yet")).toBeInTheDocument();
  expect(screen.getByText("To rank: Discovery, and 1 more")).toBeInTheDocument();
});

test("a music is proposed to the group, ranked, and withdrawn", async () => {
  const theirs = { ...discovery, by: max, nb_people: 1, is_ranked: false, can_remove: false };
  const mine = { ...discovery, deezer_id: 9, title: "Homework", by: lea, nb_people: 0, is_ranked: true, can_remove: true };
  let proposed = [theirs];
  const calls = fakeApi({
    ...base,
    "GET /playlists": () => [playlist({ playlist_id: 4, kind: "album", deezer_id: 9, title: "Homework" }), playlist({ playlist_id: 5, kind: "album", deezer_id: 302127, title: "Discovery" })],
    "GET /playlists/5": () => playlist({ playlist_id: 5 }),
    "GET /groups/coloc": () => group({ proposed, rankings: [] }),
    "POST /groups/coloc/music": () => group({ proposed: (proposed = [mine, theirs]), rankings: [] }),
    "DELETE /groups/coloc/music": () => group({ proposed: (proposed = [theirs]), rankings: [] }),
    "GET /albums": () => [],
    "GET /albums/deezer": () => [{ album_id: 77, title: "Discofied", artist: "Someone", picture_med: null, picture_big: null, nb_people: 0, nb_friends: 0 }],
  });
  const router = renderApp("/groups/coloc");
  const section = within(await screen.findByRole("region", { name: "Rank together" }));
  expect(section.getByText("1 of 3 ranked it")).toBeInTheDocument();
  await userEvent.click(await section.findByRole("button", { name: "Propose an album" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Propose to Les colocs" }));
  // The group has the other one already, which only a search shows.
  expect(dialog.queryByRole("button", { name: /Discovery/ })).not.toBeInTheDocument();
  await userEvent.click(dialog.getByRole("button", { name: /Homework/ }));
  expect(await section.findByText("Proposed by you")).toBeInTheDocument();
  expect(calls.find((c) => c.key === "POST /groups/coloc/music")?.body).toEqual({ playlist_id: 4 });
  await userEvent.click(section.getByRole("button", { name: "Propose an album" }));
  const again = within(await screen.findByRole("dialog", { name: "Propose to Les colocs" }));
  await userEvent.type(again.getByRole("searchbox", { name: "Search an album" }), "disc");
  expect(await again.findByRole("button", { name: /Discovery.*Already in the group/ })).toBeDisabled();
  await userEvent.click(await again.findByRole("button", { name: /Discofied/ }));
  await waitFor(() => expect(calls.filter((c) => c.key === "POST /groups/coloc/music").at(-1)?.body).toEqual({ album_id: 77 }));
  await userEvent.click(await screen.findByRole("button", { name: "Stop proposing it, Homework" }));
  await waitFor(() => expect(section.queryByText("Homework")).not.toBeInTheDocument());
  await userEvent.click(section.getByRole("button", { name: "Rank it, Discovery" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/playlists/5/duel"));
});

test("an invitation waits among my friends, and joins or goes away", async () => {
  const card = (code: string, name: string) => ({ sender: max, group: { code, name, is_open: false, people: [max], nb_people: 2 } });
  let invites = [card("coloc", "Les colocs"), card("lycee", "Lycée")];
  fakeApi({
    ...base,
    "GET /groups/invites": () => invites,
    "DELETE /groups/lycee/invite": () => (invites = invites.slice(0, 1)),
    "POST /groups/coloc/join": () => group(),
  });
  const router = renderApp("/friends");
  await userEvent.click(await screen.findByRole("button", { name: "Decline Lycée" }));
  await waitFor(() => expect(screen.queryByText("Invites you to Lycée")).not.toBeInTheDocument());
  await userEvent.click(screen.getByRole("button", { name: "Join Les colocs" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/groups/coloc"));
});

test("an invitation is told on Home, and opens the group", async () => {
  fakeApi({
    ...base,
    "GET /playlists": () => [playlist({ nb_comparisons: 6 })],
    "GET /invites": () => [],
    "GET /invites/asks": () => ({ received: [], sent: [] }),
    "GET /groups/invites": () => [{ sender: max, group: { code: "coloc", name: "Les colocs", is_open: false, people: [max], nb_people: 2 } }],
  });
  renderApp("/");
  expect(await screen.findByRole("link", { name: /Invites you to Les colocs/ }, { timeout: 4000 })).toHaveAttribute("href", "/groups/coloc");
});

test("my ranking is proposed to a group from its window", async () => {
  let codes: string[] = [];
  const calls = fakeApi({
    ...base,
    "GET /playlists/1": () => playlist({ title: "Discovery" }),
    "GET /playlists/1/tracks": () => [],
    "GET /groups": () => [group()],
    "GET /groups/proposed": () => codes,
    "POST /playlists/1/invites": () => ({ token: "abc", answers: [] }),
    "POST /groups/coloc/music": () => ((codes = ["coloc"]), group()),
  });
  renderApp("/playlists/1");
  await userEvent.click(await screen.findByRole("button", { name: "Share" }));
  await userEvent.click(await screen.findByRole("button", { name: "Group" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Which group should rank it?" }));
  await waitFor(() => expect(dialog.getByRole("button", { name: /Les colocs/ })).toBeEnabled());
  await userEvent.click(dialog.getByRole("button", { name: /Les colocs/ }));
  expect(await dialog.findByText("Proposed")).toBeInTheDocument();
  expect(calls.find((c) => c.key === "POST /groups/coloc/music")?.body).toEqual({ playlist_id: 1 });
  expect(dialog.getByRole("button", { name: /New group/ })).toHaveTextContent("With your friends");
});

test("a group says who is in it, and leads to each ranking they have in common", async () => {
  fakeApi(base);
  const router = renderApp("/groups/coloc");
  expect(await screen.findByRole("heading", { name: "Les colocs" })).toBeInTheDocument();
  expect(await screen.findByText("One More Time")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("link", { name: "Members" }));
  const members = within(await screen.findByRole("region", { name: "Members" }));
  expect(members.getByText("Manager")).toBeInTheDocument();
  expect(members.getByText("And 1 other")).toBeInTheDocument();
  expect(members.getByRole("link", { name: "max" })).toBeInTheDocument();
  expect(members.queryByRole("button", { name: /^Options/ })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("link", { name: "Rankings" }));
  await userEvent.click(await screen.findByRole("link", { name: "Discovery" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/groups/coloc/album/302127"));
  expect(await screen.findByText("Song 1")).toBeInTheDocument();
});

test("someone who only looks joins with one button", async () => {
  let role: GroupPage["role"] = null;
  fakeApi({ ...base, "GET /groups/coloc": () => group({ role }), "POST /groups/coloc/join": () => group({ role: (role = "member") }) });
  renderApp("/groups/coloc");
  await userEvent.click(await screen.findByRole("button", { name: "Join" }));
  expect(await screen.findByRole("button", { name: "Options for Les colocs" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Join" })).not.toBeInTheDocument();
});

test("a guest alone in a group can leave it, and opens no profile", async () => {
  fakeApi({
    ...base,
    "GET /users/me": () => ({ ...lea, is_guest: true }),
    "GET /groups": () => [group()],
    "GET /groups/coloc": () => group({ nb_people: 1, members: [{ ...lea, is_manager: false, is_guest: true }] }),
  });
  renderApp("/groups/coloc?tab=members");
  await userEvent.click(await screen.findByRole("button", { name: "Options for Les colocs" }));
  expect(await screen.findByRole("menuitem", { name: "Leave" })).toBeInTheDocument();
  expect(screen.queryByRole("menuitem", { name: "Delete" })).not.toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Members", hidden: true })).queryByRole("link", { hidden: true })).not.toBeInTheDocument();
});

test("a manager removes someone", async () => {
  const calls = fakeApi({ ...base, "GET /groups/coloc": () => group({ role: "manager" }), "DELETE /groups/coloc/members/2": () => ({ ok: true }) });
  renderApp("/groups/coloc?tab=members");
  await userEvent.click(await screen.findByRole("button", { name: "Options for max" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Remove" }));
  await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Remove" }));
  await waitFor(() => expect(calls.some((c) => c.key === "DELETE /groups/coloc/members/2")).toBe(true));
});

test("a manager names another one, and only then may stop", async () => {
  let members = [{ ...lea, is_guest: false, is_manager: true }, { ...max, is_guest: false, is_manager: false }];
  const calls = fakeApi({
    ...base,
    "GET /groups/coloc": () => group({ role: "manager", members }),
    "PUT /groups/coloc/managers/2": () => group({ role: "manager", members: (members = members.map((m) => ({ ...m, is_manager: true }))) }),
  });
  renderApp("/groups/coloc?tab=members");
  const list = within(await screen.findByRole("region", { name: "Members" }));
  await waitFor(() => expect(list.getByText("You, manager")).toBeInTheDocument());
  expect(list.queryByRole("button", { name: "Options for lea" })).not.toBeInTheDocument();
  await userEvent.click(list.getByRole("button", { name: "Options for max" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: /^Make manager/ }));
  await userEvent.click(await list.findByRole("button", { name: "Options for lea" }));
  expect(await screen.findByRole("menuitem", { name: "Stop managing" })).toBeInTheDocument();
  expect(calls.some((c) => c.key === "PUT /groups/coloc/managers/2")).toBe(true);
});

test("the link lets someone without an account in, straight to the duels", async () => {
  session.clear();
  fakeApi({
    ...base,
    "GET /groups/coloc/preview": () => ({ ...group(), music: discovery }),
    "POST /groups/coloc/guest": () => ({ access_token: "guest", playlist_id: 4 }),
    "GET /playlists/4": () => playlist({ playlist_id: 4 }),
  });
  const router = renderApp("/g/coloc");
  expect(await screen.findByRole("heading", { name: "Rank Discovery with Les colocs" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Start" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/playlists/4/duel"));
  expect(session.get()).toBe("guest");
});

test("the page of a ranking has a tab for each group that ranks it", async () => {
  fakeApi({
    ...base,
    "GET /playlists/1": () => playlist({ kind: "album", deezer_id: 302127, title: "Discovery", nb_comparisons: 6 }),
    "GET /playlists/1/tracks": () => [],
    "GET /groups/about": () => [group()],
  });
  const router = renderApp("/playlists/1");
  await userEvent.click(await screen.findByRole("link", { name: "Les colocs" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/playlists/1/groups/coloc"));
  expect(await screen.findByText("Song 2")).toBeInTheDocument();
});

test("what is proposed opens on its songs, in the order of the playlist", async () => {
  const theirs = { ...discovery, kind: "playlist" as const, title: "Road trip", artist: null, by: max, nb_people: 0, is_ranked: false, can_remove: false };
  fakeApi({
    ...base,
    "GET /groups/coloc": () => group({ proposed: [theirs], rankings: [] }),
    "GET /groups/coloc/ranking": () => ({ people: [], nb_people: 0, tracks: [] }),
    "GET /playlists/deezer/302127": () => [2, 1].map((id) => ({ ...track(id), title: `Song ${id}` })),
  });
  renderApp("/groups/coloc");
  await userEvent.click(await screen.findByRole("link", { name: "Road trip" }));
  expect(await screen.findByText("The songs are in the order of the playlist")).toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: /^Song \d/ }).map((b) => b.textContent)).toEqual([expect.stringContaining("Song 2"), expect.stringContaining("Song 1")]);
  expect(screen.getByRole("button", { name: "Rank it" })).toBeInTheDocument();
});
