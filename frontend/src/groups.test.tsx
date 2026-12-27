import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session, type GroupPage } from "@choosy/shared/api";
import { fakeApi, playlist, renderApp, track } from "@/test/render";

const person = (user_id: number, username: string) => ({ user_id, code: `${username}code`, username, avatar_url: null, avatar_design: null, record_skin: null });
const lea = { ...person(1, "lea"), email: "lea@example.com", eyes_skin: null, is_guest: false, is_suggested: true, visibility: "public" };
const max = person(2, "max");
const discovery = { kind: "album" as const, deezer_id: 302127, title: "Discovery", artist: "Daft Punk", picture_med: null, picture_big: null };
const group = (over: Partial<GroupPage> = {}): GroupPage => ({
  code: "coloc", name: "Les colocs", is_open: true, music: null, people: [max], nb_people: 3, is_full: false, role: "member",
  members: [{ ...max, is_manager: true, is_guest: false }, { ...lea, is_manager: false, is_guest: false }], rankings: [{ ...discovery, nb_people: 2 }], ...over,
});
const base = {
  "GET /users/me": () => lea,
  "GET /friends": () => ({ friends: [], received: [], sent: [] }),
  "GET /playlists": () => [],
  "GET /groups/coloc": () => group(),
  "GET /groups/coloc/ranking": () => ({ people: [lea, max], nb_people: 3, tracks: [1, 2].map((id) => ({ track: track(id), score: 1 - id / 4, matches_played: 4, tie_group: null })) }),
};

beforeEach(() => session.set("token"));
afterEach(() => vi.unstubAllGlobals());

test("a group is made from the friends, and its page opens", async () => {
  const calls = fakeApi({ ...base, "GET /groups": () => [], "POST /groups": () => group() });
  const router = renderApp("/friends/groups");
  await userEvent.click(await screen.findByRole("button", { name: "New group" }));
  const dialog = within(await screen.findByRole("dialog", { name: "New group" }));
  await userEvent.type(dialog.getByLabelText("Name"), " Les colocs ");
  await userEvent.click(dialog.getByRole("switch", { name: "Open to everyone" }));
  await userEvent.click(dialog.getByRole("button", { name: "Create the group" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/groups/coloc"));
  expect(calls.find((c) => c.key === "POST /groups")?.body).toEqual({ name: "Les colocs", is_open: false });
});

test("a group says who is in it, and leads to each ranking they have in common", async () => {
  fakeApi(base);
  const router = renderApp("/groups/coloc");
  expect(await screen.findByRole("heading", { name: "Les colocs" })).toBeInTheDocument();
  const members = within(screen.getByRole("region", { name: "Members" }));
  expect(members.getByText("Manager")).toBeInTheDocument();
  expect(members.getByText("And 1 other")).toBeInTheDocument();
  expect(members.queryByRole("button", { name: /^Options/ })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("link", { name: "Discovery" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/groups/coloc/album/302127"));
  expect(await screen.findByText("Song 1")).toBeInTheDocument();
});

test("someone who only looks joins with one button", async () => {
  let role: GroupPage["role"] = null;
  fakeApi({ ...base, "GET /groups/coloc": () => group({ role }), "POST /groups/coloc/join": () => ((role = "member"), { ok: true }) });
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
  renderApp("/groups/coloc");
  await userEvent.click(await screen.findByRole("button", { name: "Options for Les colocs" }));
  expect(await screen.findByRole("menuitem", { name: "Leave" })).toBeInTheDocument();
  expect(screen.queryByRole("menuitem", { name: "Delete" })).not.toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Members", hidden: true })).queryByRole("link", { hidden: true })).not.toBeInTheDocument();
});

test("a manager removes someone", async () => {
  const calls = fakeApi({ ...base, "GET /groups/coloc": () => group({ role: "manager" }), "DELETE /groups/coloc/members/2": () => ({ ok: true }) });
  renderApp("/groups/coloc");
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
  renderApp("/groups/coloc");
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
    "GET /groups/coloc/preview": () => group({ music: discovery }),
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
