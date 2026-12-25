import { QueryClient } from "@tanstack/react-query";
import { api, ApiError, type Matchup, type MatchupResult, type Playlist, type RankedTrack } from "./api";
import { connect } from "./device";
import { DuelLine, rankingLine, type LineTools } from "./duel-line";
import { Outbox } from "./outbox";
import { playlistQuery, tracksQuery } from "./queries";

connect({ site: "", token: { read: () => "me", write: () => undefined, erase: () => undefined } });

const song = (track_id: number) => ({ track: { track_id, title: `Song ${track_id}`, artist: "", cover_url: null, preview_url: "https://sound" }, elo_rating: 800, matches_played: 3 }) as unknown as Matchup["track_a"];
const matchup = (a: number, b: number, dose_done = false): Matchup => ({ playlist_id: 7, track_a: song(a), track_b: song(b), dose_done });
const playlist = { playlist_id: 7, nb_tracks: 12, nb_comparisons: 10, placement_progress: 0.5, nb_rounds: 0, record_progress: 0.5 } as Playlist;

/** What the server knows, and how it answers. */
function setUp(line: Matchup[] = Array.from({ length: 20 }, (_, i) => matchup(2 * i + 1, 2 * i + 2))) {
  const left = [...line];
  const saved: Parameters<typeof api.submitResult>[0][] = [];
  const asked: string[][] = [];
  let id = 100;
  const next = vi.spyOn(api, "nextMatchup").mockImplementation(async (_, waiting = []) => {
    asked.push(waiting);
    return left.shift()!;
  });
  const submit = vi.spyOn(api, "submitResult").mockImplementation(async (body) => {
    saved.push(body);
    return result(id++, body.result);
  });
  const undo = vi.spyOn(api, "undoResult").mockResolvedValue({ ok: true });
  const result = (comparison_id: number, verdict: MatchupResult["result"]): MatchupResult => ({
    comparison_id, result: verdict, rating_a_before: 800, rating_b_before: 800, rating_a_after: 840, rating_b_after: 760,
    nb_comparisons: 11, placement_progress: 0.6, nb_rounds: 0, record_progress: 0.6, move: null, next: left.shift() ?? null,
  });

  const client = new QueryClient();
  client.setQueryData(playlistQuery(7).queryKey, playlist);
  client.setQueryData(tracksQuery(7).queryKey, [song(1), song(2)] as RankedTrack[]);
  let kept: string | null = null;
  const store = { read: () => kept, write: (text: string) => void (kept = text) };
  const tools: LineTools = {
    client,
    outbox: new Outbox(store),
    player: { stop: vi.fn(), getPlayingTrackId: () => null, subscribe: () => () => undefined },
    prepareCover: vi.fn(async () => undefined),
    findPreview: async () => null,
    showError: vi.fn(),
  };
  const it = new DuelLine(rankingLine(7), tools);
  return { it, tools, saved, asked, store, next, submit, undo, result, client };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const settle = () => vi.advanceTimersByTimeAsync(0);
const names = (duel: Matchup | object | undefined) => (duel ? [(duel as Matchup).track_a.track.track_id, (duel as Matchup).track_b.track.track_id] : undefined);

test("the next duels are there before they are needed", async () => {
  const { it, asked } = setUp();
  it.open();
  await settle();
  expect(asked).toEqual([[], ["1-2"], ["1-2", "3-4"]]);
  expect(names(it.get().duel)).toEqual([1, 2]);
  expect(names(it.get().behind)).toEqual([3, 4]);
});

test("a choice waits for nothing, and its answer tells which duels are on the device", async () => {
  const { it, saved, submit } = setUp();
  it.open();
  await settle();
  let arrive: (result: MatchupResult) => void = () => undefined;
  submit.mockImplementationOnce((body) => {
    saved.push(body);
    return new Promise((resolve) => (arrive = resolve));
  });
  it.decide("A");
  it.goOn();
  expect(names(it.get().duel)).toEqual([3, 4]);
  it.decide("B");
  it.goOn();
  expect(names(it.get().duel)).toEqual([5, 6]);
  expect(saved).toHaveLength(1);
  expect(saved[0]).toMatchObject({ playlist_id: 7, track_a_id: 1, track_b_id: 2, result: "A", waiting: ["3-4", "5-6"] });

  arrive({ comparison_id: 1, result: "A", rating_a_before: 800, rating_b_before: 800, rating_a_after: 840, rating_b_after: 760, nb_comparisons: 11, placement_progress: 0.6, nb_rounds: 0, record_progress: 0.6, move: null, next: null });
  await settle();
  expect(saved[1]).toMatchObject({ track_a_id: 3, result: "B", waiting: ["5-6"] });
  expect(saved[0]!.key).not.toBe(saved[1]!.key);
  expect(it.get().answers.map((a) => a.change?.comparison_id)).toEqual([1, 100]);
});

test("without the network, the answers wait on the device, then leave in order, each with its key", async () => {
  const { it, submit, saved, store } = setUp();
  it.open();
  await settle();
  submit.mockRejectedValueOnce(new ApiError("No network", 0)).mockRejectedValueOnce(new ApiError("Too busy", 503));
  it.decide("A");
  it.goOn();
  it.decide("D");
  it.goOn();
  await settle();
  expect(saved).toEqual([]);
  // The app closes there: another one takes over from what was kept.
  expect(JSON.parse(store.read()!).letters).toHaveLength(2);
  await vi.advanceTimersByTimeAsync(4000);
  expect(saved.map((body) => body.result)).toEqual(["A", "D"]);
  expect(submit.mock.calls[0]![0].key).toBe(submit.mock.calls[2]![0].key);
  expect(JSON.parse(store.read()!).letters).toEqual([]);

  store.write(JSON.stringify({ letters: [{ key: "from-before", answer: { to: "final", track_a_id: 1, track_b_id: 2, result: "A" } }], ids: [] }));
  const final = vi.spyOn(api, "submitFinalResult").mockResolvedValue({ comparison_id: 5, progress: 0.1, next: null } as never);
  new Outbox(store).wake();
  await settle();
  expect(final).toHaveBeenCalledWith(expect.objectContaining({ key: "from-before", result: "A" }));
});

test("an answer that has not left becomes much better on its own; one that has is replaced", async () => {
  const { it, submit, saved } = setUp();
  it.open();
  await settle();
  submit.mockRejectedValueOnce(new ApiError("No network", 0));
  it.decide("A");
  await settle();
  expect(it.insist()).toBe(true);
  expect(it.get().outcome?.verdict).toBe("A+");
  expect(it.insist()).toBe(false);
  await vi.advanceTimersByTimeAsync(1000);
  expect(saved.map(({ result, replaces }) => [result, replaces])).toEqual([["A+", undefined]]);

  it.goOn();
  it.decide("B");
  await settle();
  it.insist();
  await settle();
  expect(saved.map(({ result, replaces }) => [result, replaces])).toEqual([["A+", undefined], ["B", undefined], ["B+", 101]]);
  expect(it.get().answers).toHaveLength(2);
});

test("undo brings the duel back at once, whether its answer has left or not", async () => {
  const { it, submit, undo, client } = setUp();
  it.open();
  await settle();
  it.decide("A");
  await settle();
  it.goOn();
  expect(client.getQueryData(playlistQuery(7).queryKey)?.nb_comparisons).toBe(11);
  expect(client.getQueryData(tracksQuery(7).queryKey)?.[0]).toMatchObject({ elo_rating: 840, matches_played: 4 });
  it.undo();
  expect(names(it.get().duel)).toEqual([1, 2]);
  expect(client.getQueryData(playlistQuery(7).queryKey)?.nb_comparisons).toBe(10);
  expect(client.getQueryData(tracksQuery(7).queryKey)?.[0]).toMatchObject({ elo_rating: 800, matches_played: 3 });
  await settle();
  expect(undo).toHaveBeenCalledWith(100);

  submit.mockClear();
  submit.mockRejectedValueOnce(new ApiError("No network", 0));
  it.decide("B");
  await settle();
  it.undo();
  await vi.advanceTimersByTimeAsync(5000);
  expect(submit).toHaveBeenCalledTimes(1);
  expect(undo).toHaveBeenCalledTimes(1);
  expect(it.get().answers).toEqual([]);
});

test("a skipped song is not in the next duel", async () => {
  const { it } = setUp([matchup(1, 2), matchup(2, 3), matchup(4, 5), matchup(6, 7), matchup(8, 9)]);
  it.open();
  await settle();
  it.decide("S");
  expect(names(it.get().duel)).toEqual([4, 5]);
});

test("the pause comes before its duel, and one may go on", async () => {
  const { it } = setUp([matchup(1, 2), matchup(3, 4, true), matchup(5, 6)]);
  it.open();
  await settle();
  it.decide("A");
  it.goOn();
  expect(it.get().isPaused).toBe(true);
  it.decide("A");
  expect(it.get().outcome).toBeNull();
  it.keepGoing();
  expect(it.get().isPaused).toBe(false);
  expect(names(it.get().duel)).toEqual([3, 4]);
});

test("a record is told once, and not again for the same duel", async () => {
  const { it, submit, result } = setUp();
  submit.mockImplementationOnce(async (body) => ({ ...result(1, body.result), placement_progress: 1, nb_rounds: 5, record_progress: 0 }));
  it.open();
  await settle();
  it.decide("A");
  await settle();
  expect(it.get().won).toMatchObject({ record: "gold", playlist: { nb_rounds: 5 } });
  it.celebrated();
  expect(it.get().won).toBeNull();
});

test("an answer refused for good is told, and the others go on", async () => {
  const { it, submit, saved, tools } = setUp();
  it.open();
  await settle();
  submit.mockRejectedValueOnce(new ApiError("Track not found in playlist", 404));
  it.decide("A");
  it.goOn();
  it.decide("B");
  await settle();
  expect(tools.showError).toHaveBeenCalledWith("Track not found in playlist");
  expect(saved.map((body) => body.result)).toEqual(["B"]);
});

test("without the network nor any duel left, it says so and starts again by itself", async () => {
  const { it, next } = setUp();
  next.mockRejectedValueOnce(new ApiError("No network", 0));
  it.open();
  await settle();
  expect(it.get()).toMatchObject({ duel: undefined, error: { message: "No network" } });
  await vi.advanceTimersByTimeAsync(3000);
  expect(names(it.get().duel)).toEqual([1, 2]);
  expect(it.get().error).toBeNull();
});

test("a duel seen on the home screen comes first, without a pause, until it is answered", async () => {
  const { it } = setUp([matchup(1, 2, true), matchup(3, 4), matchup(5, 6), matchup(7, 8), matchup(9, 10)]);
  it.open();
  await settle();
  expect(it.get().isPaused).toBe(true);
  const seen = { ...matchup(3, 4), to: { playlist_id: 7 } };
  it.first(seen);
  expect(it.get().isPaused).toBe(false);
  expect([names(it.get().duel), names(it.get().behind)]).toEqual([[3, 4], [1, 2]]);
  it.decide("A");
  it.first(seen);
  expect(names(it.get().duel)).toEqual([1, 2]);
  // The same two songs, the other way round.
  it.first({ ...matchup(4, 3), to: { playlist_id: 7 } });
  expect(names(it.get().duel)).toEqual([1, 2]);
  it.close();
});

test("one can wait for the last answers to be saved, but not for ever", async () => {
  vi.useFakeTimers();
  const box = new Outbox({ read: () => null, write: () => undefined });
  await box.emptied();
  const submit = vi.spyOn(api, "submitResult").mockRejectedValue(new ApiError("Down", 503));
  box.add({ to: { playlist_id: 7 }, track_a_id: 1, track_b_id: 2, result: "A" });
  const first = box.emptied(500);
  await vi.advanceTimersByTimeAsync(500);
  await first;
  expect(box.isEmpty).toBe(false);
  submit.mockResolvedValue({ comparison_id: 1 } as MatchupResult);
  await box.emptied(500);
  expect(box.isEmpty).toBe(true);
  vi.useRealTimers();
});
