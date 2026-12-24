import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session, type Playlist } from "@choosy/shared/api";
import { formatTrackDuration } from "@choosy/shared/format";
import { preferences } from "@/lib/preferences";
import { fakeApi, playlist, renderApp, renderWithClient, track } from "@/test/render";

/** What an action costs: requests to the server, and rows drawn again. */

// Called once by each row of the track list.
vi.mock("@choosy/shared/format", { spy: true });

const lea = { user_id: 1, code: "leacode", username: "lea", email: "lea@example.com", avatar_url: null, avatar_design: null, record_skin: null, eyes_skin: null, is_guest: false, is_suggested: true, visibility: "public" };
const max = { user_id: 2, code: "maxcode", username: "max", avatar_url: null, avatar_design: null, record_skin: null };
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const row = (id: number) => ({ track: track(id), elo_rating: 900 - id, matches_played: 6, wins: 3, losses: 2, draws: 1 });

beforeEach(() => {
  session.set("token");
  preferences.set({ autoplay: false });
});
afterEach(() => vi.unstubAllGlobals());

function setup(path: string, { tracks = 3, over = {} as Partial<Playlist> } = {}) {
  let current = playlist({ nb_comparisons: 6, ...over });
  let rows = Array.from({ length: tracks }, (_, i) => row(i + 1));
  let gone = false;
  const missing = () => Response.json({ detail: "Playlist not found" }, { status: 404 });
  const members = [{ user_id: 1, code: "leacode", username: "lea", avatar_url: null, avatar_design: null, record_skin: null, is_owner: true, nb_comparisons: 6 }];
  const calls = fakeApi({
    "GET /users/me": () => lea,
    "GET /friends": () => ({ friends: [max], received: [], sent: [] }),
    "GET /playlists": () => (gone ? [] : [current]),
    "GET /playlists/1": () => (gone ? missing() : current),
    "GET /playlists/1/tracks": () => (gone ? missing() : rows),
    "GET /playlists/1/members": () => members,
    "POST /playlists/1/members": () => {
      members.push({ ...max, is_owner: false, nb_comparisons: 0 });
      current = { ...current, nb_members: 1 };
      return members;
    },
    "PATCH /playlists/1": (body) => (current = { ...current, ...(body as object) }),
    "DELETE /playlists/1": () => {
      gone = true;
      return { ok: true };
    },
    "DELETE /playlists/1/tracks/2": () => {
      rows = rows.filter((r) => r.track.track_id !== 2);
      return (current = { ...current, nb_tracks: 2 });
    },
    "POST /playlists/1/sync": () => ({ playlist: current, added: [], returned: [], gone: [] }),
    "POST /playlists/import": () => ({ status: "imported", playlist: current, skipped: [], without_preview: [] }),
  });
  const { router, client } = renderWithClient(path);
  /** Until that long brings no new request, and none is on its way: on a busy computer, a page takes longer to settle. */
  const quiet = async (ms: number) => {
    let before;
    do {
      before = calls.length;
      await act(() => wait(ms));
    } while (calls.length > before || client.isFetching() > 0 || client.isMutating() > 0);
  };
  /** The requests made by an action, once everything is quiet. */
  const during = async (action: () => Promise<unknown>) => {
    await quiet(50);
    calls.length = 0;
    await action();
    await quiet(300);
    return calls.map((c) => c.key);
  };
  return { router, during };
}
const menu = async (item: string, title = "Road trip") => {
  await userEvent.click(await screen.findByRole("button", { name: `Options for ${title}` }));
  await userEvent.click(await screen.findByRole("menuitem", { name: item }));
};

const confirm = async (label: string) =>
  userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: label }));

test("a playlist of the list opens with what is known, and asks for its tracks and the friends who rank it", async () => {
  const { during } = setup("/");
  await screen.findAllByRole("link", { name: "Road trip" });
  const open = () => userEvent.click(screen.getAllByRole("link", { name: "Road trip" })[0]!);
  // Sent together: either can come first.
  expect((await during(open)).sort()).toEqual(["GET /friends/rankings", "GET /playlists/1/tracks"]);
  expect(screen.getByText("Song 1")).toBeInTheDocument();
});

test("the mouse resting on a playlist loads it ahead", async () => {
  const { during } = setup("/");
  const link = (await screen.findAllByRole("link", { name: "Road trip" }))[0]!;
  expect(await during(() => userEvent.hover(link))).toEqual(["GET /playlists/1/tracks"]);
  await userEvent.unhover(link);
  // The faces of friends come after: the page does not wait for them.
  expect(await during(() => userEvent.click(link))).toEqual(["GET /friends/rankings"]);
  expect(screen.getByText("Song 1")).toBeInTheDocument();
});

test("the mouse passing over a playlist, or resting on one never ranked, asks for nothing", async () => {
  const { during } = setup("/", { over: { nb_comparisons: 0 } });
  const link = (await screen.findAllByRole("link", { name: "Road trip" }))[0]!;
  expect(await during(() => userEvent.hover(link))).toEqual([]);
  await userEvent.unhover(link);
  cleanup();

  const ranked = setup("/");
  const other = (await screen.findAllByRole("link", { name: "Road trip" }))[0]!;
  expect(await ranked.during(async () => {
    await userEvent.hover(other);
    await userEvent.unhover(other);
  })).toEqual([]);
});

describe("a change shows what the server answered, and reloads only the list", () => {
  async function page() {
    const { router, during } = setup("/playlists/1");
    await screen.findByText("Song 1");
    return { router, during };
  }

  test("hiding from the profile", async () => {
    const { during } = await page();
    expect(await during(() => menu("Hide from profile"))).toEqual(["PATCH /playlists/1", "GET /playlists"]);
    expect(screen.getByText("Hidden")).toBeInTheDocument();
  });

  test("removing a track", async () => {
    const { during } = await page();
    const requests = await during(async () => {
      await userEvent.click(screen.getByRole("button", { name: "Remove Song 2" }));
      await confirm("Remove");
    });
    expect(requests).toEqual(["DELETE /playlists/1/tracks/2", "GET /playlists"]);
    expect(screen.queryByText("Song 2")).not.toBeInTheDocument();
    expect(screen.getByText("2 tracks", { exact: false })).toBeInTheDocument();
  });

  test("updating from Deezer, which also changes the tracks", async () => {
    const { during } = await page();
    const requests = await during(() => menu("Update from Deezer"));
    expect(requests).toEqual(["POST /playlists/1/sync", "GET /playlists/1/tracks", "GET /playlists"]);
  });

  test("adding a friend", async () => {
    const { during } = await page();
    await userEvent.click(screen.getByRole("button", { name: "Share" }));
    await userEvent.click(await screen.findByRole("button", { name: /Rank together/ }));
    const add = await screen.findByRole("button", { name: "Add max" });
    expect(await during(() => userEvent.click(add))).toEqual(["POST /playlists/1/members", "GET /playlists"]);
    expect(screen.getByRole("button", { name: "Choose whose ranking to see", hidden: true })).toBeInTheDocument();
  });

  test("deleting, without asking again for what is gone", async () => {
    const { router, during } = await page();
    const requests = await during(async () => {
      await menu("Delete");
      await confirm("Delete");
    });
    expect(requests).toEqual(["DELETE /playlists/1", "GET /playlists", "GET /suggestions"]);
    expect(router.state.location.pathname).toBe("/");
    expect(screen.getByText("Road trip deleted")).toBeInTheDocument();
  });
});

test("deleting from the list says so", async () => {
  const { during } = setup("/music", { over: { title: "Beach" } });
  await screen.findAllByRole("link", { name: "Beach" });
  await during(async () => {
    await menu("Delete", "Beach");
    await confirm("Delete");
  });
  expect(screen.queryByRole("link", { name: "Beach" })).not.toBeInTheDocument();
  expect(screen.getByText("Beach deleted")).toBeInTheDocument();
});

test("a search or a dialog does not draw the rows of a long list again", async () => {
  const { during } = setup("/playlists/1", { tracks: 200 });
  // Counted, not looked for: each failed search through so many rows delays those still to be drawn.
  await waitFor(() => expect(document.querySelectorAll("[aria-label=Tracks] li").length).toBe(200));
  const search = screen.getByRole("searchbox");
  const remove = screen.getByRole("button", { name: "Remove Song 2" });
  vi.mocked(formatTrackDuration).mockClear();
  await during(async () => {
    fireEvent.change(search, { target: { value: "s" } });
    fireEvent.click(remove);
  });
  expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  expect(formatTrackDuration).not.toHaveBeenCalled();
});

describe("a change made while something else moves", () => {
  const noFriend = () => ({ friends: [], received: [], sent: [] });
  const base = { "GET /users/me": () => lea, "GET /friends": noFriend };

  test("removing a track does not stop the ranking from being loaded again", async () => {
    let duel = false;
    let removed = false;
    const current = () => playlist({ nb_comparisons: 6, nb_tracks: removed ? 2 : 3 });
    fakeApi({
      ...base,
      "GET /playlists": () => [current()],
      "GET /playlists/1": current,
      "GET /playlists/1/tracks": async () => {
        const rows = [{ ...row(1), elo_rating: duel ? 1111 : 900 }, row(2), row(3)].filter((r) => !removed || r.track.track_id !== 2);
        if (duel) await wait(400);
        return rows;
      },
      "DELETE /playlists/1/tracks/2": () => {
        removed = true;
        return current();
      },
    });
    const { client } = renderWithClient("/playlists/1");
    await screen.findByText("Song 1");
    duel = true;
    void client.invalidateQueries({ queryKey: ["playlists", 1, "tracks"] });
    await userEvent.click(screen.getByRole("button", { name: "Remove Song 2" }));
    await confirm("Remove");
    expect(await screen.findByText("1111", undefined, { timeout: 2000 })).toBeInTheDocument();
    expect(screen.queryByText("Song 2")).not.toBeInTheDocument();
  });

  test("adding a friend does not make an old number of duels look fresh", async () => {
    let duels = 6;
    const members = [{ user_id: 1, code: "leacode", username: "lea", avatar_url: null, avatar_design: null, record_skin: null, is_owner: true, nb_comparisons: 6 }];
    const current = () => playlist({ nb_comparisons: duels, placement_progress: duels / 10, nb_members: members.length - 1 });
    fakeApi({
      ...base,
      "GET /friends": () => ({ ...noFriend(), friends: [max] }),
      "GET /playlists": () => [current()],
      "GET /playlists/1": async () => {
        const answer = current();
        if (duels > 6) await wait(400);
        return answer;
      },
      "GET /playlists/1/tracks": () => [row(1)],
      "GET /playlists/1/members": () => members,
      "POST /playlists/1/members": () => {
        members.push({ ...max, is_owner: false, nb_comparisons: 0 });
        return members;
      },
    });
    const { client } = renderWithClient("/playlists/1");
    await userEvent.click(await screen.findByRole("button", { name: "Share" }));
    await userEvent.click(await screen.findByRole("button", { name: /Rank together/ }));
    const add = await screen.findByRole("button", { name: "Add max" });
    duels = 7;
    void client.invalidateQueries({ queryKey: ["playlists", 1], exact: true });
    await userEvent.click(add);
    expect(await screen.findByRole("img", { name: "70% ranked", hidden: true }, { timeout: 2000 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose whose ranking to see", hidden: true })).toBeInTheDocument();
  });

  test("two quick removals leave the right number of tracks, even when the first is slower", async () => {
    const gone = new Set<number>();
    const current = () => playlist({ nb_comparisons: 6, nb_tracks: 3 - gone.size });
    const remove = (id: number, ms: number) => async () => {
      gone.add(id);
      const answer = current();
      await wait(ms);
      return answer;
    };
    fakeApi({
      ...base,
      "GET /playlists": () => [current()],
      "GET /playlists/1": current,
      "GET /playlists/1/tracks": () => [1, 2, 3].filter((id) => !gone.has(id)).map(row),
      "DELETE /playlists/1/tracks/2": remove(2, 300),
      "DELETE /playlists/1/tracks/3": remove(3, 50),
    });
    renderApp("/playlists/1");
    await userEvent.click(await screen.findByRole("button", { name: "Remove Song 2" }));
    await confirm("Remove");
    // The dialog waits for the answer, unless it is closed.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(screen.getByText("Song 2")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Remove Song 3" }));
    await confirm("Remove");
    await act(() => wait(800));
    expect(screen.getByText("1 track", { exact: false })).toBeInTheDocument();
    expect(screen.queryByText("Song 3")).not.toBeInTheDocument();
  });
});
