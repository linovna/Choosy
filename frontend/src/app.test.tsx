import { ownDay } from "@choosy/shared/daily";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session, type RankedTrack, type Verdict } from "@choosy/shared/api";
import { player } from "@/lib/player";
import { preferences } from "@/lib/preferences";
import { SONGS } from "@/lib/sample-duels";
import { contender, fakeApi, move, playlist, renderApp, track } from "@/test/render";

const me = { user_id: 1, code: "leacode", username: "lea", email: "lea@example.com", avatar_design: null, record_skin: null, eyes_skin: null, is_guest: false, visibility: "public", is_suggested: true };
const base = { "GET /users/me": () => me, "GET /auth/demo": () => ({ enabled: true }), "POST /auth/email-check": () => null };

beforeEach(() => {
  session.set("token");
  preferences.set({ autoplay: false });
});
afterEach(() => vi.unstubAllGlobals());

describe("duel", () => {
  /** The song on the left goes from the third place to the first. */
  const moveAfter = ({ track_a_id, track_b_id, result }: { track_a_id: number; track_b_id: number; result: Verdict }) =>
    result === "S"
      ? null
      : move(track_a_id, [
          [track_a_id, 3, 1, 800, 832],
          [91, 1, 2, 820, 820],
          [92, 2, 3, 810, 810],
          [track_b_id, 4, 4, 800, 768],
        ]);

  function setup(undone: () => unknown = () => ({ ok: true })) {
    let round = 0;
    const calls = fakeApi({
      ...base,
      "GET /playlists/1": () => playlist(),
      "GET /matchups/next": () => {
        round++;
        return { playlist_id: 1, track_a: contender(round * 10 + 1), track_b: contender(round * 10 + 2) };
      },
      "POST /matchups/result": (body) => ({
        comparison_id: round,
        result: "A",
        rating_a_before: 800,
        rating_b_before: 800,
        rating_a_after: 832,
        rating_b_after: 768,
        move: moveAfter(body as Parameters<typeof moveAfter>[0]),
      }),
      "DELETE /matchups/1": undone,
      "DELETE /matchups/2": undone,
    });
    renderApp("/playlists/1/duel");
    return {
      answers: () => calls.filter((c) => c.key === "POST /matchups/result").map((c) => c.body),
      undos: () => calls.map((c) => c.key).filter((key) => key.startsWith("DELETE /matchups/")),
    };
  }

  test("clicking a song saves the choice, brings the next pair, and shows what it changed in the ranking", async () => {
    const { answers } = setup();
    await userEvent.click(await screen.findByRole("button", { name: "Prefer Song 12 by Artist 12" }));
    expect(answers()).toEqual([{ playlist_id: 1, track_a_id: 11, track_b_id: 12, result: "B", day: ownDay() }]);
    expect(await screen.findByRole("button", { name: /Prefer Song 21/ }, { timeout: 3000 })).toBeInTheDocument();
    // Still there, under the next pair, until another choice.
    const ranking = screen.getByRole("region", { name: "Your ranking" });
    const places = within(ranking).getAllByRole("listitem").map((place) => place.textContent);
    expect(places).toEqual(["1Song 11832 +32▲ 2", "2Song 91820 ", "4Song 12768 −32"]);
    expect(within(ranking).getByRole("status")).toHaveTextContent("Song 11: number 1, 832 points");
    await userEvent.click(undoButton()!);
    await pairOf(11);
    expect(within(ranking).queryByRole("listitem")).not.toBeInTheDocument();
  });

  test.each([
    ["Left one is much better", "A+"],
    ["Right one is much better", "B+"],
  ])("the button under a cover, %s, answers %s in one click", async (name, result) => {
    const { answers } = setup();
    await pairOf(11);
    await userEvent.dblClick(screen.getByRole("button", { name }));
    await pairOf(21);
    expect(answers()).toMatchObject([{ result }]);
  });

  test("a record just earned takes the window, once, and the next pair waits behind it", async () => {
    let rounds = 4;
    let round = 0;
    const calls = fakeApi({
      ...base,
      "GET /skins": () => [],
      "GET /playlists": () => [playlist({ nb_rounds: rounds, placement_progress: 0.9 })],
      "GET /playlists/1": () => playlist({ nb_rounds: rounds, placement_progress: 0.9 }),
      "GET /matchups/next": () => (round++, { playlist_id: 1, track_a: contender(round * 10 + 1), track_b: contender(round * 10 + 2) }),
      "POST /matchups/result": () => {
        rounds = 5;
        return { comparison_id: round, result: "A", rating_a_before: 800, rating_b_before: 800, rating_a_after: 832, rating_b_after: 768, nb_comparisons: 9, placement_progress: 1, nb_rounds: 5, record_progress: 0, next: null };
      },
    });
    renderApp("/playlists/1/duel");
    await userEvent.click(await screen.findByRole("button", { name: /Prefer Song 11/ }));
    const won = await screen.findByRole("dialog", { name: "gold record" }, { timeout: 3000 });
    expect(within(won).getByText("Road trip")).toBeInTheDocument();
    const answers = () => calls.filter((call) => call.key === "POST /matchups/result");
    await userEvent.keyboard("{ArrowLeft}");
    expect(answers()).toHaveLength(1);
    await userEvent.click(within(won).getByRole("button", { name: "Keep going" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(await screen.findByRole("button", { name: /Prefer Song 21/ }));
    await screen.findByRole("button", { name: /Prefer Song 31/ }, { timeout: 3000 });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  test.each([
    ["{ArrowLeft}", "A"],
    ["{ArrowRight}", "B"],
    ["{ArrowDown}", "D"],
    ["[KeyA]", "A"],
    ["[KeyD]", "B"],
    ["[KeyS]", "D"],
    ["{Shift>}{ArrowLeft}{/Shift}", "A+"],
    ["{Shift>}{ArrowRight}{/Shift}", "B+"],
    ["{Shift>}[KeyD]{/Shift}", "B+"],
    ["{Shift>}{ArrowDown}{/Shift}", "D"],
  ])("key %s answers %s, even with the focus on a play button", async (key, result) => {
    const { answers } = setup();
    (await screen.findByRole("button", { name: "Play Song 11" })).focus();
    await userEvent.keyboard(key);
    expect(answers()).toMatchObject([{ result }]);
  });

  test.each(["click", "key"])("the same %s again says that the song is much better, and replaces the answer", async (way) => {
    const { answers, undos } = setup();
    const choose = async (name: RegExp) =>
      way === "key" ? userEvent.keyboard("{ArrowRight}") : userEvent.click(screen.getByRole("button", { name }));
    await pairOf(11);
    await choose(/Prefer Song 12/);
    await choose(/Song 12 is much better/);
    await pairOf(21);
    expect(answers()).toMatchObject([{ result: "B" }, { result: "B+", replaces: 1, track_b_id: 12 }]);

    // One duel, undone at once.
    await waitFor(() => expect(undoButton()).toHaveAttribute("aria-disabled", "false"));
    await userEvent.click(undoButton()!);
    await pairOf(11);
    expect(undos()).toHaveLength(1);
    await waitFor(() => expect(undoButton()).not.toBeInTheDocument());
  });

  test("the other song, or a third time, changes nothing once the choice is made", async () => {
    const { answers } = setup();
    await pairOf(11);
    await userEvent.keyboard("{ArrowLeft}{ArrowRight}{ArrowDown}");
    expect(answers()).toHaveLength(1);
    await pairOf(21);
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}{ArrowLeft}");
    await pairOf(31);
    expect(answers().map((answer) => (answer as { result: string }).result)).toEqual(["A", "A", "A+"]);
  });

  test("when \"much better\" cannot be saved, the first answer stays", async () => {
    let sent = 0;
    fakeApi({
      ...base,
      "GET /playlists/1": () => playlist(),
      "GET /matchups/next": () => ({ playlist_id: 1, track_a: contender(sent * 10 + 11), track_b: contender(sent * 10 + 12) }),
      "POST /matchups/result": () =>
        sent++
          ? Response.json({ detail: "No luck" }, { status: 500 })
          : { comparison_id: 1, result: "A", rating_a_before: 800, rating_b_before: 800, rating_a_after: 832, rating_b_after: 768 },
    });
    renderApp("/playlists/1/duel");
    await pairOf(11);
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    await waitFor(() => expect(screen.queryByRole("button", { name: /Prefer Song 11/ })).not.toBeInTheDocument());
    expect(sent).toBe(2);
    expect(undoButton()).toBeInTheDocument();
  });

  test("a skipped duel shows no rating, brings the next pair, and can be undone", async () => {
    const { answers, undos } = setup();
    await userEvent.click(await screen.findByRole("button", { name: /Skip/ }));
    expect(answers()).toMatchObject([{ result: "S" }]);
    expect(await screen.findByRole("button", { name: /Prefer Song 21/ })).toBeInTheDocument();
    expect(screen.queryByText("+32")).not.toBeInTheDocument();
    await waitFor(() => expect(undoButton()).toHaveAttribute("aria-disabled", "false"));
    await userEvent.click(undoButton()!);
    await pairOf(11);
    expect(undos()).toHaveLength(1);
  });

  test("the side heard first is sent with the answer", async () => {
    const { answers } = setup();
    vi.spyOn(player, "getPlayingTrackId").mockReturnValue(12);
    await userEvent.click(await screen.findByRole("button", { name: "Play Song 12" }));
    vi.spyOn(player, "getPlayingTrackId").mockReturnValue(11);
    await userEvent.click(screen.getByRole("button", { name: "Play Song 11" }));
    vi.restoreAllMocks();
    await userEvent.keyboard("{ArrowLeft}");
    expect(answers()).toMatchObject([{ first_heard: "B" }]);
  });

  test("keys are read by their place: Q on a French keyboard answers like the left arrow", async () => {
    const { answers } = setup();
    await screen.findByRole("button", { name: /Prefer Song 11/ });
    fireEvent.keyDown(document.body, { key: "q", code: "KeyA" });
    await waitFor(() => expect(answers()).toMatchObject([{ result: "A" }]));
  });

  test("two tracks with the same cover: the one not being heard is darker, and the artist is written once", async () => {
    const twin = (id: number) => ({
      ...contender(id),
      track: { ...contender(id).track, artist: "Daft Punk", cover_url: "https://c.test/same.jpg" },
    });
    fakeApi({
      ...base,
      "GET /playlists/1": () => playlist(),
      "GET /matchups/next": () => ({ playlist_id: 1, track_a: twin(11), track_b: twin(12) }),
    });
    renderApp("/playlists/1/duel");
    const cover = (name: RegExp) => screen.getByRole("button", { name }).firstElementChild;
    await userEvent.click(await screen.findByRole("button", { name: "Play Song 11" }));
    expect(cover(/Prefer Song 11/)).not.toHaveClass("brightness-60");
    expect(cover(/Prefer Song 12/)).toHaveClass("brightness-60");
    await userEvent.click(screen.getByRole("button", { name: "Play Song 12" }));
    expect(cover(/Prefer Song 11/)).toHaveClass("brightness-60");
    expect(cover(/Prefer Song 12/)).not.toHaveClass("brightness-60");
    expect(screen.getAllByText(/Daft Punk/)).toHaveLength(1);
  });

  /** A server that gives the next pair with each answer. */
  function setupWhole() {
    let duels = 0;
    // What is asked, which a test may hold back: the server answers with what it knew when it was asked.
    const held: Record<string, Promise<void>> = {};
    const answerOf = async (key: string, answer: unknown) => {
      await held[key];
      return answer;
    };
    const pair = () => ({ playlist_id: 1, track_a: contender(duels * 10 + 11), track_b: contender(duels * 10 + 12), dose_done: false });
    const figures = () => ({ nb_comparisons: 7 + duels, placement_progress: 0.5 + duels / 10, nb_rounds: 1, record_progress: 0.5 + duels / 10 });
    const calls = fakeApi({
      ...base,
      "GET /playlists": () => [playlist(figures())],
      "GET /playlists/1": () => answerOf("playlist", playlist(figures())),
      "GET /playlists/1/tracks": () => [{ track: track(duels ? 92 : 91), elo_rating: 800, matches_played: 1, wins: 1, losses: 0, draws: 0 }],
      "GET /matchups/next": pair,
      "POST /matchups/result": async () => {
        await held.result;
        duels++;
        return {
          comparison_id: duels, result: "A", rating_a_before: 800, rating_b_before: 800, rating_a_after: 832, rating_b_after: 768,
          ...figures(), next: pair(),
        };
      },
      "DELETE /matchups/1": () => {
        duels--;
        return { ok: true };
      },
    });
    /** Holds back the answers of one kind until the returned function is called. */
    const hold = (what: "result" | "playlist") => {
      let release = () => {};
      held[what] = new Promise((resolve) => (release = resolve));
      return () => act(async () => release());
    };
    return { calls, hold };
  }

  test("the next pair and the figures come with the answer, without another request", async () => {
    const { calls } = setupWhole();
    const router = renderApp("/playlists/1");
    await waitFor(() => expect(calls.map((c) => c.key)).toContain("GET /playlists/1/tracks"));
    await act(() => router.navigate("/playlists/1/duel"));
    await pairOf(11);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
    calls.length = 0;

    await answerThen(21);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "60");
    expect(calls.map((c) => c.key)).toEqual(["POST /matchups/result"]);

    await userEvent.keyboard("{Backspace}");
    await pairOf(11);
    await waitFor(() => expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50"));

    await answerThen(21);
    calls.length = 0;
    await act(() => router.navigate("/playlists/1"));
    // The ranking has changed, even though it was read a moment ago.
    await waitFor(() => expect(calls.map((c) => c.key)).toContain("GET /playlists/1/tracks"));
  });

  test("leaving before the answer is saved still brings the new ranking", async () => {
    const { calls, hold } = setupWhole();
    const router = renderApp("/playlists/1");
    await screen.findAllByText("Song 91");
    await act(() => router.navigate("/playlists/1/duel"));
    await pairOf(11);
    const release = hold("result");
    await userEvent.keyboard("{ArrowLeft}");
    await act(() => router.navigate("/playlists/1"));
    await screen.findAllByText("Song 91");
    await release();
    expect((await screen.findAllByText("Song 92")).length).toBeGreaterThan(0);
    expect(calls.filter((c) => c.key === "POST /matchups/result")).toHaveLength(1);
  });

  test("a playlist asked for before the answer does not put the old count back", async () => {
    const { calls, hold } = setupWhole();
    renderApp("/playlists/1/duel");
    await pairOf(11);
    await answerThen(21);
    const release = hold("playlist");
    await userEvent.keyboard("{Backspace}");
    await pairOf(11);
    await waitFor(() => expect(undoButton()).not.toBeInTheDocument());
    await answerThen(21);
    expect(calls.filter((c) => c.key === "GET /playlists/1")).toHaveLength(3);
    await release();
    await waitFor(() => expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "60"));
  });

  test("Escape leaves the duels for the ranking, unless it closes something first", async () => {
    setupWhole();
    const router = renderApp("/playlists/1/duel");
    await pairOf(11);
    await userEvent.click(screen.getByRole("button", { name: "Keyboard shortcuts" }));
    await screen.findByText("Leave");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByText("Leave")).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe("/playlists/1/duel");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(router.state.location.pathname).toBe("/playlists/1"));
  });

  const undoButton = () => screen.queryByRole("button", { name: "Undo your last choice" });
  const pairOf = (song: number) => screen.findByRole("button", { name: `Prefer Song ${song} by Artist ${song}` }, { timeout: 3000 });
  /** Answers the pair on screen, then waits for the one that starts with this song. */
  async function answerThen(next: number) {
    await userEvent.keyboard("{ArrowLeft}");
    await pairOf(next);
    await waitFor(() => expect(undoButton()).toHaveAttribute("aria-disabled", "false"));
  }

  test.each(["the button", "Backspace"])("%s goes back pair by pair, up to the first one", async (way) => {
    const { answers, undos } = setup();
    const back = () => (way === "Backspace" ? userEvent.keyboard("{Backspace}") : userEvent.click(undoButton()!));
    await pairOf(11);
    expect(undoButton()).not.toBeInTheDocument();
    await answerThen(21);
    await answerThen(31);

    await back();
    await pairOf(21);
    await back();
    await pairOf(11);
    await waitFor(() => expect(undoButton()).not.toBeInTheDocument());
    await userEvent.keyboard("{Backspace}");
    expect(undos()).toEqual(["DELETE /matchups/2", "DELETE /matchups/1"]);

    await userEvent.keyboard("{ArrowRight}");
    expect(answers().at(-1)).toMatchObject({ track_a_id: 11, result: "B" });
  });

  test("an undo that is refused keeps the current pair and says why", async () => {
    setup(() => Response.json({ detail: "Too late to undo" }, { status: 409 }));
    await pairOf(11);
    await answerThen(21);
    await userEvent.click(undoButton()!);
    expect(await screen.findByText("Too late to undo")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Prefer Song 21/ })).toBeInTheDocument();
    expect(undoButton()).not.toBeInTheDocument();
  });
});

describe("the dose", () => {
  /** The pair after the first answer would repeat tracks too much. */
  function setup(others = [playlist({ playlist_id: 2, title: "Discovery" })]) {
    let round = 0;
    const calls = fakeApi({
      ...base,
      "GET /playlists": () => [playlist(), ...others],
      "GET /playlists/1": () => playlist(),
      "GET /playlists/2": () => playlist({ playlist_id: 2, title: "Discovery" }),
      "GET /matchups/next": () => {
        round++;
        return { playlist_id: 1, track_a: contender(round * 10 + 1), track_b: contender(round * 10 + 2), dose_done: round === 2 };
      },
      "POST /matchups/result": () => ({
        comparison_id: round, result: "A", rating_a_before: 800, rating_b_before: 800, rating_a_after: 832, rating_b_after: 768,
      }),
      "DELETE /matchups/1": () => ({ ok: true }),
    });
    const router = renderApp("/playlists/1/duel");
    const answers = () => calls.filter((c) => c.key === "POST /matchups/result").length;
    return { router, answers };
  }
  async function reachTheEnd() {
    await screen.findByRole("button", { name: /Prefer Song 11/ });
    await userEvent.keyboard("{ArrowLeft}");
    await screen.findByRole("heading", { name: "Time for something else?" }, { timeout: 3000 });
  }

  test("once done, something else is suggested and the next pair waits in silence", async () => {
    const play = vi.spyOn(player, "play").mockResolvedValue();
    const { router, answers } = setup();
    await reachTheEnd();
    preferences.set({ autoplay: true });
    expect(screen.queryByRole("button", { name: /^Prefer/ })).not.toBeInTheDocument();
    await userEvent.keyboard("{ArrowLeft} {ArrowUp}");
    expect(answers()).toBe(1);
    expect(play).not.toHaveBeenCalled();

    await userEvent.click(await screen.findByRole("link", { name: "Rank Discovery" }));
    expect(router.state.location.pathname).toBe("/playlists/2/duel");
    expect(await screen.findByRole("button", { name: /Prefer Song 31/ })).toBeInTheDocument();
  });

  test("one can keep going, with the pair that was waiting", async () => {
    const { answers } = setup([]);
    await reachTheEnd();
    expect(await screen.findByRole("link", { name: "Your music" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Keep going" }));
    await screen.findByRole("button", { name: /Prefer Song 21/ });
    await userEvent.keyboard("{ArrowLeft}");
    expect(answers()).toBe(2);
    expect(await screen.findByRole("button", { name: /Prefer Song 31/ }, { timeout: 3000 })).toBeInTheDocument();
  });

  test("the last choice can still be undone", async () => {
    setup();
    await reachTheEnd();
    await userEvent.keyboard("{Backspace}");
    expect(await screen.findByRole("button", { name: /Prefer Song 11/ })).toBeInTheDocument();
  });
});

describe("autoplay", () => {
  const spy = () => vi.spyOn(player, "play").mockResolvedValue();

  function open() {
    fakeApi({
      ...base,
      "GET /playlists/1": () => playlist(),
      "GET /matchups/next": () => ({ playlist_id: 1, track_a: contender(11), track_b: contender(12) }),
    });
    renderApp("/playlists/1/duel");
    return screen.findByRole("button", { name: /Prefer Song 11/ });
  }

  test("a duel starts one of its two previews", async () => {
    const play = spy();
    preferences.set({ autoplay: true });
    await open();
    await waitFor(() => expect(play).toHaveBeenCalledOnce());
    expect([11, 12]).toContain(play.mock.calls[0]![0]);
  });

  test("turned off, a duel opens in silence", async () => {
    const play = spy();
    await open();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(play).not.toHaveBeenCalled();
  });

  test("it is set in the sound panel, or with one button on a touch screen", async () => {
    await open();
    await userEvent.click(screen.getByRole("button", { name: "Sound" }));
    const autoplay = await screen.findByRole("switch", { name: "Autoplay" });
    expect(autoplay).not.toBeChecked();
    await userEvent.click(autoplay);
    expect(autoplay).toBeChecked();
    expect(preferences.get().autoplay).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Autoplay previews", hidden: true }));
    expect(preferences.get().autoplay).toBe(false);
  });

  test("the shortcuts still answer while their list is open", async () => {
    await open();
    await userEvent.click(screen.getByRole("button", { name: "Keyboard shortcuts" }));
    expect(await screen.findByText("Other preview")).toBeInTheDocument();
    const play = spy();
    await userEvent.keyboard("{ArrowUp}");
    expect(play).toHaveBeenCalledOnce();
  });

  /** The app's audio element, once it has been asked to play. */
  async function audioElement() {
    const play = vi.spyOn(window.HTMLMediaElement.prototype, "play").mockResolvedValue();
    await open();
    return { play, audio: () => play.mock.contexts.at(-1) as HTMLAudioElement };
  }
  const end = (audio: HTMLAudioElement) => audio.dispatchEvent(new Event("ended"));

  test("a preview that ends starts the other one, back and forth", async () => {
    preferences.set({ autoplay: true });
    const { play, audio } = await audioElement();
    await waitFor(() => expect(play).toHaveBeenCalledOnce());
    const first = player.getState().trackId!;
    const other = first === 11 ? 12 : 11;

    end(audio());
    await waitFor(() => expect(play).toHaveBeenCalledTimes(2));
    expect(player.getState().trackId).toBe(other);
    expect(audio().src).toBe(`https://p.test/${other}.mp3`);

    end(audio());
    await waitFor(() => expect(play).toHaveBeenCalledTimes(3));
    expect(player.getState().trackId).toBe(first);
  });

  test("Space pauses the preview and brings the same one back", async () => {
    preferences.set({ autoplay: true });
    const { play } = await audioElement();
    const pause = vi.spyOn(window.HTMLMediaElement.prototype, "pause");
    await waitFor(() => expect(play).toHaveBeenCalledOnce());
    const first = player.getState().trackId;
    pause.mockClear();

    await userEvent.keyboard(" ");
    expect(pause).toHaveBeenCalledOnce();
    expect(play).toHaveBeenCalledOnce();
    expect(player.getState()).toMatchObject({ trackId: first, status: "paused" });

    await userEvent.keyboard(" ");
    expect(play).toHaveBeenCalledTimes(2);
    expect(player.getState().trackId).toBe(first);
  });

  test.each(["Sound", "Keyboard shortcuts"])("Space pauses the preview, whatever was done with the %s button", async (name) => {
    preferences.set({ autoplay: true });
    const { play } = await audioElement();
    await waitFor(() => expect(play).toHaveBeenCalledOnce());
    const button = screen.getByRole("button", { name });
    const panel = () => screen.queryByRole("dialog", { name });
    const pause = vi.spyOn(window.HTMLMediaElement.prototype, "pause");
    /** How many times the preview was paused or brought back. */
    const toggles = () => pause.mock.calls.length + play.mock.calls.length - 1;
    pause.mockClear();

    await userEvent.click(button);
    expect(await screen.findByRole("dialog", { name })).toBeInTheDocument();
    await userEvent.keyboard(" ");
    expect(toggles()).toBe(1);
    expect(panel()).toBeInTheDocument();

    await userEvent.click(button);
    await waitFor(() => expect(panel()).not.toBeInTheDocument());
    await userEvent.keyboard(" ");
    expect(toggles()).toBe(2);
    // Even with the focus on it, as with Tab: Enter is what opens it.
    button.focus();
    await userEvent.keyboard(" ");
    expect(toggles()).toBe(3);
    expect(panel()).not.toBeInTheDocument();
    await userEvent.keyboard("{Enter}");
    expect(await screen.findByRole("dialog", { name })).toBeInTheDocument();
    if (name !== "Sound") return;
    const autoplay = screen.getByRole("switch");
    autoplay.focus();
    await userEvent.keyboard(" ");
    expect(toggles()).toBe(4);
    expect(autoplay).toBeChecked();
  });

  test("Space held plays at twice the speed until released, without pausing", async () => {
    preferences.set({ autoplay: true });
    const { play, audio } = await audioElement();
    await waitFor(() => expect(play).toHaveBeenCalledOnce());

    await userEvent.keyboard("{ >}");
    expect(await screen.findByText("×2")).toBeInTheDocument();
    expect(audio().playbackRate).toBe(2);
    // The same key, repeated by the keyboard, must not scroll the page.
    expect(fireEvent.keyDown(document.body, { code: "Space", repeat: true })).toBe(false);

    fireEvent.keyUp(document.body, { code: "Space" });
    expect(audio().playbackRate).toBe(1);
    expect(screen.queryByText("×2")).not.toBeInTheDocument();
    expect(player.getState().status).toBe("loading");
    expect(play).toHaveBeenCalledOnce();
  });

  test("Space held stays fast through an answer, and its release does not pause the next duel", async () => {
    preferences.set({ autoplay: true });
    const play = vi.spyOn(window.HTMLMediaElement.prototype, "play").mockResolvedValue();
    let round = 0;
    fakeApi({
      ...base,
      "GET /playlists/1": () => playlist(),
      "GET /matchups/next": () => {
        round++;
        return { playlist_id: 1, track_a: contender(round * 10 + 1), track_b: contender(round * 10 + 2) };
      },
      "POST /matchups/result": () => ({
        comparison_id: 1, result: "A", rating_a_before: 800, rating_b_before: 800, rating_a_after: 832, rating_b_after: 768,
      }),
    });
    renderApp("/playlists/1/duel");
    await waitFor(() => expect(play).toHaveBeenCalledOnce());

    fireEvent.keyDown(document.body, { code: "Space" });
    await screen.findByText("×2");
    fireEvent.keyDown(document.body, { code: "ArrowLeft" });
    await waitFor(() => expect([21, 22]).toContain(player.getState().trackId), { timeout: 3000 });
    const audio = play.mock.contexts.at(-1) as HTMLAudioElement;
    expect(audio.playbackRate).toBe(2);

    fireEvent.keyUp(document.body, { code: "Space" });
    expect(audio.playbackRate).toBe(1);
    expect(player.getState().status).toBe("loading");
  });

  test("Space held brings a paused preview back, and leaving the window ends the speed", async () => {
    const { play, audio } = await audioElement();
    fireEvent.keyDown(document.body, { code: "Space" });
    await waitFor(() => expect(play).toHaveBeenCalledOnce());
    expect(audio().playbackRate).toBe(2);
    fireEvent.blur(window);
    expect(audio().playbackRate).toBe(1);
    fireEvent.keyUp(document.body, { code: "Space" });
    expect(player.getState().status).toBe("loading");
  });

  test.each(["{ArrowUp}", "[KeyW]"])("key %s plays the other preview", async (key) => {
    preferences.set({ autoplay: true });
    const { play } = await audioElement();
    await waitFor(() => expect(play).toHaveBeenCalledOnce());
    const first = player.getState().trackId;
    await userEvent.keyboard(key);
    await waitFor(() => expect(play).toHaveBeenCalledTimes(2));
    expect(player.getState().trackId).toBe(first === 11 ? 12 : 11);
  });

  test("turned off, Space starts a preview", async () => {
    const { play } = await audioElement();
    await userEvent.keyboard(" ");
    await waitFor(() => expect(play).toHaveBeenCalledOnce());
    expect(player.getState().trackId).toBe(11);
  });

  test("turned off, a preview that ends leaves silence", async () => {
    const { play, audio } = await audioElement();
    await userEvent.click(screen.getByRole("button", { name: "Play Song 11" }));
    await waitFor(() => expect(play).toHaveBeenCalledOnce());
    end(audio());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(play).toHaveBeenCalledOnce();
    expect(player.getState()).toMatchObject({ trackId: 11, status: "paused" });
  });
});

test("Space is for the sound on every page, and never presses the button that has the focus", async () => {
  const play = vi.spyOn(window.HTMLMediaElement.prototype, "play").mockResolvedValue();
  player.stop();
  fakeApi({ ...base, "GET /playlists": () => [] });
  renderApp("/");
  const button = await screen.findByRole("button", { name: "Import music" });
  button.focus();
  // In silence, there is nothing to bring back.
  await userEvent.keyboard(" ");
  expect(play).not.toHaveBeenCalled();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

  void player.play(11, "https://p.test/11.mp3");
  await userEvent.keyboard(" ");
  expect(player.getState()).toMatchObject({ trackId: 11, status: "paused" });
  const before = play.mock.calls.length;
  await userEvent.keyboard(" ");
  expect(play).toHaveBeenCalledTimes(before + 1);

  await userEvent.keyboard("{Enter}");
  const link = within(await screen.findByRole("dialog")).getByLabelText("Deezer link");
  await userEvent.type(link, "a b");
  expect(link).toHaveValue("a b");
  expect(play).toHaveBeenCalledTimes(before + 1);
  player.stop();
});

describe("import", () => {
  test("lists the tracks that were left out", async () => {
    fakeApi({
      ...base,
      "GET /playlists": () => [],
      "POST /playlists/link": () => ({ kind: "playlist", deezer_id: 123 }),
      "POST /playlists/import": () => ({
        status: "imported",
        playlist: playlist(),
        skipped: [{ title: "My own mp3", artist: "Me", reason: "Not in Deezer's public catalog" }],
        without_preview: [],
      }),
    });
    renderApp("/");
    await userEvent.click(await screen.findByRole("button", { name: "Import from Deezer" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Deezer link"), "123");
    await userEvent.click(within(dialog).getByRole("button", { name: "Import" }));
    expect(await screen.findByText("My own mp3")).toBeInTheDocument();
  });

  test("asks before replacing a ranked playlist", async () => {
    const calls = fakeApi({
      ...base,
      "GET /playlists": () => [],
      "GET /playlists/1": () => playlist(),
      "GET /playlists/1/tracks": () => [],
      "POST /playlists/link": () => ({ kind: "playlist", deezer_id: 123 }),
      "POST /playlists/import": (body) => ({
        status: (body as { overwrite: boolean }).overwrite ? "imported" : "exists",
        playlist: playlist({ nb_comparisons: 12 }),
        skipped: [],
        without_preview: [],
      }),
    });
    const router = renderApp("/");
    await userEvent.click(await screen.findByRole("button", { name: "Import from Deezer" }));
    await userEvent.type(await screen.findByLabelText("Deezer link"), "123{Enter}");
    await userEvent.click(await screen.findByRole("button", { name: "Start over" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/playlists/1"));
    expect(calls.filter((c) => c.key === "POST /playlists/import").map((c) => c.body)).toMatchObject([
      { link: "https://www.deezer.com/playlist/123", overwrite: false },
      { link: "https://www.deezer.com/playlist/123", overwrite: true },
    ]);
  });
});

describe("precision of a ranking", () => {
  const rows = (over: Partial<RankedTrack>[]): RankedTrack[] =>
    over.map((patch, i) => ({
      track: track(i + 1), position: i + 1, elo_rating: 1000 - 100 * i, doubt: 45, tie_group: null, one_in: null,
      matches_played: 6, wins: 3, losses: 2, draws: 1, ...patch,
    }));
  const show = (tracks: RankedTrack[]) => {
    fakeApi({ ...base, "GET /playlists/1": () => playlist({ nb_comparisons: 12 }), "GET /playlists/1/tracks": () => tracks });
    renderApp("/playlists/1");
  };

  test("tracks tied for now are marked, the others are not", async () => {
    show(rows([{}, { tie_group: 1 }, { tie_group: 1 }]));
    const tied = (title: string) => within(screen.getByText(title).closest("li")!).queryByText("Tied for now");
    await screen.findByText("Song 1");
    expect(tied("Song 1")).not.toBeInTheDocument();
    expect(tied("Song 2")).toBeInTheDocument();
    expect(tied("Song 3")).toBeInTheDocument();
    expect(screen.getByText(/more duels will tell them apart/)).toBeInTheDocument();
  });

  test("the margin of each rating only shows for those who ask for it", async () => {
    show(rows([{}, {}]));
    await screen.findByText("Song 1");
    expect(screen.queryByText("±90")).not.toBeInTheDocument();
    act(() => preferences.set({ showMargins: true }));
    expect(screen.getAllByText("±90")).toHaveLength(2);
    act(() => preferences.set({ showMargins: false }));
  });

  test("a favourite far ahead is announced", async () => {
    show(rows([{ one_in: 40, elo_rating: 1400 }, { elo_rating: 900 }, { elo_rating: 800 }]));
    expect(await screen.findByText(/stands out, 550 points above the average/)).toHaveTextContent("Only one playlist in 40");
  });
});

describe("playlist", () => {
  const row = (id: number, over: Partial<RankedTrack> = {}): RankedTrack => ({
    track: track(id),
    position: id,
    elo_rating: 900 - id,
    doubt: 45,
    tie_group: null,
    one_in: null,
    matches_played: 6,
    wins: 3,
    losses: 2,
    draws: 1,
    ...over,
  });

  function setup() {
    const rows = [row(1, { track: track(1, { title: "Été indien" }) }), row(2)];
    const calls = fakeApi({
      ...base,
      "GET /playlists": () => [playlist({ nb_comparisons: 6, nb_tracks: 40 })],
      "GET /playlists/1": () => playlist({ nb_comparisons: 6, nb_tracks: 40 }),
      "GET /playlists/1/tracks": () => rows,
      "DELETE /playlists/1/tracks/2": () => {
        rows.pop();
        return playlist();
      },
    });
    renderApp("/playlists/1");
    return calls;
  }

  test("a large counter is shortened and keeps its exact figure on hover", async () => {
    fakeApi({
      ...base,
      "GET /playlists": () => [playlist({ nb_tracks: 1_234_567 })],
      "GET /playlists/1": () => playlist({ nb_tracks: 1_234_567 }),
      "GET /playlists/1/tracks": () => [],
    });
    renderApp("/playlists/1");
    expect(await screen.findByText("1.2M tracks")).toHaveAttribute("data-tip", "1,234,567 tracks");
  });

  test("search ignores accents and case", async () => {
    setup();
    await userEvent.type(await screen.findByRole("searchbox"), "ETE");
    await waitFor(() => expect(screen.queryByText("Song 2")).not.toBeInTheDocument());
    expect(screen.getByText("Été indien")).toBeInTheDocument();
  });

  test("updating from Deezer lists what changed", async () => {
    const update = async () => {
      await userEvent.click(await screen.findByRole("button", { name: "Options for Road trip" }));
      await userEvent.click(await screen.findByRole("menuitem", { name: "Update from Deezer" }));
    };
    let changes = { added: [track(3)], returned: [], gone: [track(2)] } as Record<string, unknown>;
    fakeApi({
      ...base,
      "GET /playlists": () => [playlist()],
      "GET /playlists/1": () => playlist(),
      "GET /playlists/1/tracks": () => [row(1)],
      "POST /playlists/1/sync": () => ({ playlist: playlist(), ...changes }),
    });
    renderApp("/playlists/1");
    await update();
    const dialog = await screen.findByRole("dialog", { name: "Updated from Deezer" });
    expect(within(dialog).getByRole("heading", { name: "New (1)" })).toBeInTheDocument();
    expect(within(dialog).getByRole("heading", { name: "No longer on Deezer (1)" })).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Done" }));

    changes = { added: [], returned: [], gone: [] };
    await update();
    expect(await screen.findByText("Already up to date")).toBeInTheDocument();
  });

  test("the halo takes the cover of the track being heard, then the playlist's again", async () => {
    const halo = () => [...document.querySelectorAll<HTMLElement>("[data-slot=halo]")].find((image) => image.style.opacity !== "0")?.getAttribute("src");
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(async function (this: HTMLMediaElement) {
      this.dispatchEvent(new Event("playing"));
    });
    fakeApi({
      ...base,
      "GET /playlists": () => [playlist({ picture_med: "https://c.test/playlist.jpg" })],
      "GET /playlists/1": () => playlist({ picture_med: "https://c.test/playlist.jpg" }),
      "GET /playlists/1/tracks": () => [row(1, { track: track(1, { cover_url: "https://c.test/1.jpg" }) }), row(2)],
      "GET /tracks/1/preview": () => ({ preview_url: "https://p.test/1.mp3" }),
    });
    renderApp("/playlists/1");
    await userEvent.click(await screen.findByRole("button", { name: "Play Song 1" }));
    await waitFor(() => expect(halo()).toBe("https://c.test/1.jpg"));
    await userEvent.click(screen.getByRole("button", { name: "Pause Song 1" }));
    await waitFor(() => expect(halo()).toBe("https://c.test/playlist.jpg"));
    player.stop();
  });

  test("removing a track asks first, and a double click removes it once", async () => {
    const calls = setup();
    const removals = () => calls.filter((c) => c.key.startsWith("DELETE"));
    await userEvent.click(await screen.findByRole("button", { name: "Remove Song 2" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(removals()).toHaveLength(0);
    const confirm = within(dialog).getByRole("button", { name: "Remove" });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() => expect(screen.queryByText("Artist 2")).not.toBeInTheDocument());
    expect(removals()).toHaveLength(1);
  });

  test("the volume is kept from one page to the next, and unmuting goes back to it", async () => {
    preferences.set({ volume: 0.3 });
    fakeApi({
      ...base,
      "GET /playlists": () => [playlist()],
      "GET /playlists/1": () => playlist(),
      "GET /matchups/next": () => ({ playlist_id: 1, track_a: contender(1), track_b: contender(2), dose_done: false }),
    });
    renderApp("/playlists/1/duel");
    const openSound = async () => userEvent.click(await screen.findByRole("button", { name: "Sound" }));
    await openSound();
    await userEvent.click(await screen.findByRole("button", { name: "Mute" }));
    cleanup();
    renderApp("/playlists/1/duel");
    await openSound();
    expect(await screen.findByRole("slider", { name: "Volume" })).toHaveValue("0");
    await userEvent.click(screen.getByRole("button", { name: "Unmute" }));
    expect(screen.getByRole("slider", { name: "Volume" })).toHaveValue("30");
  });
});

describe("session", () => {
  test("an expired session leads to the sign-in page", async () => {
    fakeApi({ "GET /auth/demo": () => ({ enabled: true }) });
    vi.stubGlobal("fetch", async (url: string) =>
      url.endsWith("/auth/demo") ? Response.json({ enabled: true }) : Response.json({ detail: "expired" }, { status: 401 }),
    );
    renderApp("/settings");
    expect(await screen.findByRole("region", { name: "Sign up" })).toBeInTheDocument();
    expect(session.get()).toBeNull();
  });

  test("a click on a cover of the landing page answers, then brings another pair", async () => {
    session.clear();
    fakeApi({ "GET /auth/demo": () => ({ enabled: false }) });
    renderApp("/");
    const [left, right, ...next] = SONGS.map((song) => `Prefer ${song.title} by ${song.artist}`);
    await userEvent.click(await screen.findByRole("button", { name: right }));
    expect(await screen.findByRole("button", { name: next[0] }, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: next[1] })).toBeInTheDocument();
    for (const name of [left, right]) expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
  });

  test("signing in from the landing page opens the playlists", async () => {
    session.clear();
    const calls = fakeApi({ ...base, "GET /playlists": () => [playlist()], "POST /auth/login": () => ({ access_token: "mine" }) });
    renderApp("/");
    // One link for each layout: without CSS, both are there.
    await userEvent.click((await screen.findAllByRole("button", { name: "Sign in" }))[0]!);
    const account = within(await screen.findByRole("region", { name: "Sign in" }));
    await userEvent.type(account.getByLabelText("Email"), "lea@example.com");
    await userEvent.type(account.getByLabelText("Password"), "password123{Enter}");
    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument();
    expect(calls.find((c) => c.key === "POST /auth/login")?.body).toEqual({ email: "lea@example.com", password: "password123" });
  });

  test("signing up asks one thing at a time, then opens the app", async () => {
    session.clear();
    const calls = fakeApi({
      ...base,
      "GET /playlists": () => [playlist()],
      "POST /auth/register": () => ({ access_token: "mine" }),
      "PATCH /users/me": () => me,
    });
    renderApp("/");
    await userEvent.click(await screen.findByRole("button", { name: "Sign up" }));

    expect(screen.getByLabelText("What's your email?")).toHaveFocus();
    await userEvent.keyboard("lea@example.com{Enter}");
    expect(await screen.findByLabelText("Choose a password")).toHaveFocus();
    await userEvent.keyboard("short{Enter}");
    expect(await screen.findByText("Use 8 characters or more.")).toBeInTheDocument();
    expect(calls.some((c) => c.key === "POST /auth/register")).toBe(false);

    await userEvent.keyboard("-no-more{Enter}");
    expect(await screen.findByLabelText("What's your name?")).toHaveFocus();
    expect(calls.find((c) => c.key === "POST /auth/register")?.body).toEqual({ email: "lea@example.com", password: "short-no-more" });
    expect(session.get()).toBeNull();

    await userEvent.keyboard("lea{Enter}");
    // One last question, and the answer opens the app.
    expect(await screen.findByRole("heading", { name: /^Nice to meet you/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show the ratings" }));
    expect(preferences.get().showRatings).toBe(true);
    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument();
    expect(calls.filter((c) => c.key === "PATCH /users/me").at(-1)?.body).toEqual({ username: "lea" });
    expect(session.get()).toBe("mine");
  });

  test("a guest creates an account from the menu", async () => {
    let user = { ...me, username: "guest-1", email: "guest-1@guest.invalid", is_guest: true };
    const calls = fakeApi({
      ...base,
      "GET /users/me": () => user,
      "GET /playlists": () => [playlist()],
      "POST /auth/convert": () => {
        // A real account from here on, before it has the name of its owner.
        user = { ...me, username: "Velvet Encore" };
        return { access_token: "mine" };
      },
      "PATCH /users/me": () => (user = me),
    });
    renderApp("/");
    await userEvent.click((await screen.findAllByRole("button", { name: "Your account" }))[0]!);
    await userEvent.click(await screen.findByRole("menuitem", { name: "Create an account" }));
    expect(await screen.findByRole("dialog", { name: "Stay with us?" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Your email")).toHaveFocus());
    await userEvent.keyboard("lea@example.com{Enter}");
    expect(await screen.findByLabelText("Your password")).toHaveFocus();
    await userEvent.keyboard("password123{Enter}");
    expect(await screen.findByLabelText("Your name")).toHaveFocus();
    await userEvent.keyboard("lea{Enter}");
    expect(await screen.findByRole("dialog", { name: "Nice to meet you, lea" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Just the order" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(preferences.get().showRatings).toBe(false);
    preferences.set({ showRatings: true });
    expect(screen.getAllByText("lea@example.com")[0]).toBeInTheDocument();
    expect(session.get()).toBe("mine");
    expect(calls.find((c) => c.key === "POST /auth/convert")?.body).toEqual({ email: "lea@example.com", password: "password123" });
  });

  test("an account made with Apple says how to enter here", async () => {
    session.clear();
    const detail = "You made this account with Apple: it opens in the iPhone app.";
    fakeApi({ ...base, "POST /auth/login": () => Response.json({ detail }, { status: 403 }) });
    renderApp("/");
    await userEvent.click((await screen.findAllByRole("button", { name: "Sign in" }))[0]!);
    await userEvent.type(screen.getByLabelText("Email"), "lea@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "password123{Enter}");
    expect(await screen.findByText(detail)).toBeInTheDocument();
  });

  test("a guest whose address has an account signs in to it, and their session goes along", async () => {
    let user = { ...me, username: "guest-1", email: "guest-1@guest.invalid", is_guest: true };
    session.set("guest");
    const answers = [
      () => Response.json({ detail: "Invalid credentials" }, { status: 401 }),
      () => {
        user = me;
        return { access_token: "mine", guest_came_along: true };
      },
    ];
    const calls = fakeApi({
      ...base,
      "GET /users/me": () => user,
      "GET /playlists": () => [playlist()],
      "POST /auth/email-check": () => Response.json({ detail: "Email already in use" }, { status: 409 }),
      "POST /auth/login": () => answers.shift()!(),
    });
    const router = renderApp("/settings");
    await userEvent.click(await screen.findByRole("button", { name: "Create an account" }));
    await userEvent.type(await screen.findByLabelText("Your email"), "lea@example.com{Enter}");
    await userEvent.click(await screen.findByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("dialog", { name: "Welcome back" })).toHaveTextContent("What you ranked here comes with you.");
    await userEvent.type(screen.getByLabelText("Password"), "wrong{Enter}");
    expect(await screen.findByText("Wrong email or password.")).toBeInTheDocument();
    expect(session.get()).toBe("guest");
    await userEvent.type(screen.getByLabelText("Password"), "{Enter}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(session.get()).toBe("mine");
    expect(router.state.location.pathname).toBe("/");
    expect(calls.findLast((c) => c.key === "POST /auth/login")?.body).toEqual({ email: "lea@example.com", password: "wrong", guest: "guest" });
    expect((await screen.findAllByText("lea@example.com"))[0]).toBeInTheDocument();
  });

  test("a guest who leaves before giving a name has an account all the same", async () => {
    let user = { ...me, username: "guest-1", email: "guest-1@guest.invalid", is_guest: true };
    fakeApi({
      ...base,
      "GET /users/me": () => user,
      "POST /auth/convert": () => {
        user = { ...me, username: "Velvet Encore" };
        return { access_token: "mine" };
      },
    });
    renderApp("/settings");
    await userEvent.click(await screen.findByRole("button", { name: "Create an account" }));
    const email = await screen.findByLabelText("Your email");
    // Only the cross leaves before the account exists.
    expect(within(screen.getByRole("dialog")).getAllByRole("button").map((button) => button.textContent || button.ariaLabel)).toEqual(["Continue", "Close"]);
    await userEvent.click(document.querySelector("[class*='bg-black/70']")!);
    expect(email).toBeInTheDocument();
    await userEvent.type(email, "lea@example.com{Enter}");
    await userEvent.type(await screen.findByLabelText("Your password"), "password123{Enter}");
    await screen.findByLabelText("Your name");
    await userEvent.click(screen.getByRole("button", { name: "Later" }));
    expect(await screen.findByRole("heading", { name: "Account" })).toBeInTheDocument();
    expect(within(screen.getByRole("main")).getByText("Velvet Encore")).toBeInTheDocument();
  });

  test("an address already used is refused before the password, and signing in keeps it", async () => {
    session.clear();
    fakeApi({ ...base, "POST /auth/email-check": () => Response.json({ detail: "Email already in use" }, { status: 409 }) });
    renderApp("/");
    await userEvent.click(await screen.findByRole("button", { name: "Sign up" }));
    await userEvent.keyboard("lea@example.com{Enter}");
    expect(await screen.findByText("This email already has an account.")).toBeInTheDocument();
    expect(screen.getByLabelText("What's your email?")).toHaveFocus();
    await userEvent.click(within(screen.getByRole("region", { name: "Sign up" })).getByRole("button", { name: "Sign in" }));
    expect(screen.getByLabelText("Email")).toHaveValue("lea@example.com");
    expect(screen.getByLabelText("Password")).toHaveFocus();
  });

  test("an address taken while the password was chosen leads back to it", async () => {
    session.clear();
    fakeApi({ ...base, "POST /auth/register": () => Response.json({ detail: "Email already in use" }, { status: 409 }) });
    renderApp("/");
    await userEvent.click(await screen.findByRole("button", { name: "Sign up" }));
    await userEvent.keyboard("lea@example.com{Enter}");
    await userEvent.type(await screen.findByLabelText("Choose a password"), "password123{Enter}");
    expect(await screen.findByText("This email already has an account.")).toBeInTheDocument();
    expect(screen.getByLabelText("What's your email?")).toHaveFocus();
  });

  test("the demo signs a visitor in", async () => {
    session.clear();
    fakeApi({ ...base, "GET /playlists": () => [playlist()], "POST /auth/demo": () => ({ access_token: "guest" }) });
    renderApp("/");
    await userEvent.click(await screen.findByRole("button", { name: "Try it without an account" }));
    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument();
    expect(session.get()).toBe("guest");
  });

  test("in test mode, one click signs in to a test account", async () => {
    session.clear();
    const calls = fakeApi({
      ...base,
      "GET /auth/demo": () => ({ enabled: true, test_accounts: ["Alice", "Bob"] }),
      "GET /playlists": () => [playlist()],
      "POST /auth/test-login": () => ({ access_token: "bob" }),
    });
    renderApp("/");
    await userEvent.click(await screen.findByRole("button", { name: "Bob" }));
    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument();
    expect(session.get()).toBe("bob");
    expect(calls.find((c) => c.key === "POST /auth/test-login")?.body).toEqual({ username: "Bob" });
  });
});
