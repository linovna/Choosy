import { hashKey, useQuery, useQueryClient, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, type Change, type MatchupResult, type Pair, type Verdict } from "./api";
import { withPreviews, type FindPreview } from "./previews";
import { finalQuery, playlistQuery } from "./queries";
import { LATE_CLICK_MS, RESULT_MS } from "./result-pause";

const COVER_TIMEOUT_MS = 1500;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** A pair to choose between. `isPause`: it waits behind something else, until one asks to go on. `playlist_id`: of the final, it has none. */
export type Duel = Pair & { isPause: boolean; playlist_id?: number };

interface Answer {
  track_a_id: number;
  track_b_id: number;
  result: Verdict;
  /** The side heard first: it may have an advantage, which has to be measured. */
  first_heard: "A" | "B" | undefined;
  /** The answer just given to this pair, which this one takes the place of. */
  replaces?: number;
}

/** Where the duels come from and where the answers go: a playlist, a mix, or the final. Must stay the same from one render to the next. */
export interface DuelSource {
  queryKey: QueryKey;
  next: () => Promise<Duel>;
  /** The next duel may come along, or not. Also puts out of date what the answer changed. */
  answer: (client: QueryClient, answer: Answer, duel: Duel) => Promise<{ change: Change; next: Duel | null }>;
  undo: (client: QueryClient, comparisonId: number) => Promise<unknown>;
}

/** What the duels ask to the device. Must stay the same from one render to the next. */
export interface DuelTools {
  player: {
    stop: () => void;
    /** The track being heard right now, if any. */
    getPlayingTrackId: () => number | null;
    /** Told of each change of the above. Returns what ends it. */
    subscribe: (listener: () => void) => () => void;
  };
  /** Makes a cover ready to be drawn at once. */
  prepareCover: (url: string | null) => Promise<unknown>;
  findPreview: FindPreview;
  /** Shows why something was not done. */
  showError: (message: string) => void;
}

/** Once the covers are ready to be drawn. */
export const prepareCovers = ({ track_a, track_b }: Pair, prepareCover: DuelTools["prepareCover"]) =>
  Promise.all([track_a, track_b].map(({ track }) => prepareCover(track.cover_url)));

/** The next pair, once its covers are ready, and its previews known. Asked for, unless it came with an answer. */
async function loadDuel(source: DuelSource, tools: DuelTools, received?: Duel | null): Promise<Duel> {
  const duel = received ?? (await source.next());
  const [audible] = await Promise.all([withPreviews(duel, tools.findPreview), Promise.race([prepareCovers(duel, tools.prepareCover), wait(COVER_TIMEOUT_MS)])]);
  return audible;
}

export interface Outcome {
  verdict: Verdict;
  /** Null until the server has answered. */
  result: Change | null;
}

/**
 * The figures of the playlist are known: it is not asked for again. Everything else the duel changed is out of date,
 * and loads again if it is on screen, for someone who left before the answer was saved.
 */
export function showProgress(
  client: QueryClient,
  playlistId: number,
  { nb_comparisons, placement_progress, nb_rounds }: Pick<MatchupResult, "nb_comparisons" | "placement_progress" | "nb_rounds">,
) {
  const { queryKey } = playlistQuery(playlistId);
  // One already on its way would bring the old figures back: it is started again instead.
  const known = nb_comparisons != null && placement_progress != null && nb_rounds != null && !client.isFetching({ queryKey, exact: true });
  if (known) client.setQueryData(queryKey, (shown) => shown && { ...shown, nb_comparisons, placement_progress, nb_rounds });
  void client.invalidateQueries({ queryKey: ["profile"] });
  void client.invalidateQueries({ queryKey: finalQuery.queryKey });
  void client.invalidateQueries({ queryKey: ["playlists"], predicate: (q) => !known || q.queryHash !== hashKey(queryKey) });
}

export async function undoInPlaylist(client: QueryClient, comparisonId: number) {
  await api.undoResult(comparisonId);
  for (const queryKey of [["profile"], finalQuery.queryKey, ["playlists"]]) void client.invalidateQueries({ queryKey });
}

/** `goOn`: the visitor has just chosen to continue after a pause, elsewhere than here. */
export function playlistDuels(playlistId: number, goOn = false): DuelSource {
  return {
    queryKey: ["matchup", playlistId],
    async next() {
      const { dose_done, ...pair } = await api.nextMatchup(playlistId);
      return { ...pair, isPause: dose_done && !goOn };
    },
    async answer(client, answer) {
      const result = await api.submitResult({ playlist_id: playlistId, ...answer });
      showProgress(client, playlistId, result);
      return { change: result, next: result.next && { ...result.next, isPause: result.next.dose_done } };
    },
    undo: undoInPlaylist,
  };
}

export function useDuel(source: DuelSource, tools: DuelTools) {
  const { player, showError } = tools;
  const client = useQueryClient();
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  /** The duels answered since the page opened, oldest first: undo goes back through them. */
  const [answered, setAnswered] = useState<{ matchup: Duel; comparisonId: number }[]>([]);
  const [undoing, setUndoing] = useState(false);
  /** An answer or an undo is running: ignore everything else. */
  const busy = useRef(false);
  /** Makes the answer on screen "much better". Only while it can be. */
  const insist = useRef<(() => void) | null>(null);
  /** Until when clicks are still for the duel before. */
  const readyAt = useRef(0);

  const { queryKey } = source;
  const query = useQuery({
    queryKey,
    queryFn: () => loadDuel(source, tools),
    // A duel stays until it is answered, and a new visit gets a new one.
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const paused = query.data?.isPause ?? false;
  const matchup = paused ? undefined : query.data;

  const firstHeard = useRef<"A" | "B" | undefined>(undefined);
  useEffect(() => {
    firstHeard.current = undefined;
    if (!matchup) return;
    const sides = { [matchup.track_a.track.track_id]: "A", [matchup.track_b.track.track_id]: "B" } as const;
    return player.subscribe(() => {
      firstHeard.current ??= sides[player.getPlayingTrackId() ?? -1];
    });
  }, [matchup, player]);

  /** Goes on anyway. */
  const keepGoing = () => client.setQueryData<Duel>(queryKey, (waiting) => waiting && { ...waiting, isPause: false });

  const decide = useCallback(
    async (verdict: Verdict) => {
      if (!matchup || busy.current || performance.now() < readyAt.current) return;
      busy.current = true;
      player.stop();
      setOutcome({ verdict, result: null });

      const strong = verdict === "A" ? "A+" : verdict === "B" ? "B+" : null;
      const insisted =
        strong &&
        new Promise<true>((resolve) => {
          insist.current = () => {
            insist.current = null;
            setOutcome((shown) => shown && { ...shown, verdict: strong });
            resolve(true);
          };
        });
      const send = async (result: Verdict, replaces?: number) => {
        const answer = {
          track_a_id: matchup.track_a.track.track_id,
          track_b_id: matchup.track_b.track.track_id,
          result,
          first_heard: firstHeard.current,
          replaces,
        };
        const { change, next } = await source.answer(client, answer, matchup);
        setOutcome((shown) => shown && { ...shown, result: change });
        setAnswered((duels) => [
          ...duels.filter((duel) => duel.comparisonId !== replaces),
          { matchup, comparisonId: change.comparison_id },
        ]);
        return { id: change.comparison_id, next };
      };
      /** The next pair, once the result has been seen. */
      const follow = async (received: Duel | null) => {
        const [next] = await Promise.all([loadDuel(source, tools, received), verdict === "S" ? null : wait(RESULT_MS)]);
        return next;
      };

      try {
        const { id, next: received } = await send(verdict);
        try {
          const following = follow(received);
          // It may come after the person has insisted: nobody waits for it any more.
          following.catch(() => undefined);
          let next = await (insisted ? Promise.race([following, insisted]) : following);
          if (next === true) {
            const replaced = await send(strong!, id).catch((error: unknown) => {
              // The first answer stays.
              showError(error instanceof Error ? error.message : "\"Much better\" was not saved");
              return null;
            });
            // A pair already on its way is as good as one that would have to be asked for.
            [next] = await Promise.all([replaced?.next ? loadDuel(source, tools, replaced.next) : following, replaced && wait(RESULT_MS)]);
          }
          if (strong) readyAt.current = performance.now() + LATE_CLICK_MS;
          client.setQueryData(source.queryKey, next);
        } catch {
          // The answer is saved: drop this pair so it cannot be answered twice.
          void client.resetQueries({ queryKey: source.queryKey });
        }
      } catch (error) {
        showError(error instanceof Error ? error.message : "Your choice was not saved");
      } finally {
        busy.current = false;
        insist.current = null;
        setOutcome(null);
      }
    },
    [client, matchup, source, tools, player, showError],
  );

  /** Erases the last answer and brings its pair back, to choose again. */
  const undo = useCallback(async () => {
    const last = answered.at(-1);
    if (!last || busy.current) return;
    busy.current = true;
    setUndoing(true);
    try {
      await source.undo(client, last.comparisonId);
      player.stop();
      client.setQueryData(source.queryKey, last.matchup);
      setAnswered((duels) => duels.slice(0, -1));
    } catch (error) {
      showError(error instanceof Error ? error.message : "Your choice was not undone");
      // Refused for good, unlike a lost connection or a server problem; the duels before it would be too.
      if (error instanceof ApiError && error.status >= 400 && error.status < 500) setAnswered([]);
    } finally {
      busy.current = false;
      setUndoing(false);
    }
  }, [answered, client, source, player, showError]);

  return {
    matchup,
    paused,
    keepGoing,
    outcome,
    decide,
    insist: useCallback(() => insist.current?.(), []),
    undo,
    canUndo: answered.length > 0,
    undoing,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
