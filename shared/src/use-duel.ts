import { hashKey, useQuery, useQueryClient, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, type Change, type MatchupResult, type Pair, type RankingMove, type Verdict } from "./api";
import { t } from "./i18n";
import { withPreviews, type FindPreview } from "./previews";
import { finalQuery, playlistQuery } from "./queries";
import { sinceBefore } from "./ranking-move";
import { LAST_RESULT_MS, LATE_CLICK_MS, RESULT_MS } from "./result-pause";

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
}

/** The last choice, once the next pair has taken its place: the second of two quick clicks still makes it "much better". */
interface LastChoice {
  duel: Duel;
  verdict: Verdict;
  change: Change;
  firstHeard: Answer["first_heard"];
}

/** The side of the preferred track, if there is one. */
export function sideOf(verdict: Verdict): "A" | "B" | null {
  return verdict === "A" || verdict === "A+" ? "A" : verdict === "B" || verdict === "B+" ? "B" : null;
}

const reason = (error: unknown) => (error instanceof Error ? error.message : t("\"Much better\" was not saved"));

/**
 * The figures of the playlist are known: it is not asked for again. Everything else the duel changed is out of date,
 * and loads again if it is on screen, for someone who left before the answer was saved.
 */
export function showProgress(
  client: QueryClient,
  playlistId: number,
  { nb_comparisons, placement_progress, nb_rounds, record_progress }: Pick<MatchupResult, "nb_comparisons" | "placement_progress" | "nb_rounds" | "record_progress">,
) {
  const { queryKey } = playlistQuery(playlistId);
  // One already on its way would bring the old figures back: it is started again instead.
  const known = nb_comparisons != null && placement_progress != null && nb_rounds != null && record_progress != null && !client.isFetching({ queryKey, exact: true });
  if (known) client.setQueryData(queryKey, (shown) => shown && { ...shown, nb_comparisons, placement_progress, nb_rounds, record_progress });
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
  const [last, setLast] = useState<LastChoice | null>(null);
  /** What the last answer changed in its ranking. It stays until another one changes something. */
  const [moved, setMoved] = useState<{ duel: Duel; move: RankingMove } | null>(null);
  /** The duels answered since the page opened, oldest first: undo goes back through them. */
  const answered = useRef<{ matchup: Duel; comparisonId: number }[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [undoing, setUndoing] = useState(false);
  /** An answer or an undo is running: ignore everything else. */
  const busy = useRef(false);
  /** Makes the answer on screen "much better". Only while it can be. */
  const insist = useRef<(() => void) | null>(null);
  /**
   * The last choice being made stronger while the next pair is on screen: whatever follows is sent after it. Says whether
   * the duels then have to pause.
   */
  const strengthening = useRef(Promise.resolve(false));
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

  const remember = (duels: typeof answered.current) => {
    answered.current = duels;
    setCanUndo(duels.length > 0);
  };

  const save = useCallback(
    async (duel: Duel, result: Verdict, first_heard: Answer["first_heard"], replaces?: number) => {
      const answer = { track_a_id: duel.track_a.track.track_id, track_b_id: duel.track_b.track.track_id, result, first_heard, replaces };
      const saved = await source.answer(client, answer, duel);
      remember([
        ...answered.current.filter(({ comparisonId }) => comparisonId !== replaces),
        { matchup: duel, comparisonId: saved.change.comparison_id },
      ]);
      const { move } = saved.change;
      if (move) setMoved((shown) => ({ duel, move: replaces && shown?.duel === duel ? sinceBefore(shown.move, move) : move }));
      return saved;
    },
    [client, source],
  );

  /** Without leaving the pair on screen. */
  const strengthenLast = useCallback(() => {
    if (!last || busy.current || (last.verdict !== "A" && last.verdict !== "B")) return;
    const { duel, verdict, change, firstHeard: heard } = last;
    /** Unless another choice has taken its place. */
    const show = (choice: Partial<LastChoice>) => setLast((shown) => (shown?.duel === duel ? { ...shown, ...choice } : shown));
    const strong = `${verdict}+` as const;
    show({ verdict: strong });
    strengthening.current = save(duel, strong, heard, change.comparison_id).then(
      ({ change: stronger, next }) => {
        show({ change: stronger });
        if (!next?.isPause) return false;
        // It was the answer that ends the final. If the next one is already on its way, the pause comes after it.
        if (busy.current) return true;
        setLast(null);
        client.setQueryData(source.queryKey, next);
        return false;
      },
      (error: unknown) => {
        // The first answer stays.
        show({ verdict });
        showError(reason(error));
        return false;
      },
    );
  }, [client, last, save, source, showError]);

  const decide = useCallback(
    async (verdict: Verdict) => {
      if (!matchup || busy.current) return;
      const side = sideOf(verdict);
      if (performance.now() < readyAt.current) {
        // The second of two quick clicks, which the next pair overtook.
        if (side && last && side === sideOf(last.verdict)) strengthenLast();
        return;
      }
      busy.current = true;
      player.stop();
      setOutcome({ verdict });

      const chosenAt = performance.now();
      const heard = firstHeard.current;
      const strong = verdict === "A" ? "A+" : verdict === "B" ? "B+" : null;
      const insisted =
        strong &&
        new Promise<true>((resolve) => {
          insist.current = () => {
            insist.current = null;
            setOutcome({ verdict: strong });
            resolve(true);
          };
        });
      const send = (result: Verdict, replaces?: number) => save(matchup, result, heard, replaces);
      /** The next pair, once the choice has been seen. */
      const follow = async (received: Duel | null) => {
        const next = await loadDuel(source, tools, received);
        if (verdict !== "S") await wait(Math.max(0, chosenAt + (next.isPause ? LAST_RESULT_MS : RESULT_MS) - performance.now()));
        return next;
      };

      try {
        const mustPause = await strengthening.current;
        strengthening.current = Promise.resolve(false);
        const first = await send(verdict);
        try {
          const following = follow(first.next && { ...first.next, isPause: first.next.isPause || mustPause });
          // It may come after the person has insisted: nobody waits for it any more.
          following.catch(() => undefined);
          let next = await (insisted ? Promise.race([following, insisted]) : following);
          let choice = { verdict, change: first.change };
          if (next === true) {
            const replaced = await send(strong!, first.change.comparison_id).catch((error: unknown) => {
              // The first answer stays.
              showError(reason(error));
              return null;
            });
            if (replaced) choice = { verdict: strong!, change: replaced.change };
            // A pair already on its way is as good as one that would have to be asked for.
            [next] = await Promise.all([replaced?.next ? loadDuel(source, tools, replaced.next) : following, replaced && wait(RESULT_MS)]);
          }
          readyAt.current = performance.now() + LATE_CLICK_MS;
          setLast(side && !next.isPause ? { duel: matchup, ...choice, firstHeard: heard } : null);
          client.setQueryData(source.queryKey, next);
        } catch {
          // The answer is saved: drop this pair so it cannot be answered twice.
          setLast(null);
          void client.resetQueries({ queryKey: source.queryKey });
        }
      } catch (error) {
        showError(error instanceof Error ? error.message : t("Your choice was not saved"));
      } finally {
        busy.current = false;
        insist.current = null;
        setOutcome(null);
      }
    },
    [client, last, matchup, save, source, strengthenLast, tools, player, showError],
  );

  /** Erases the last answer and brings its pair back, to choose again. */
  const undo = useCallback(async () => {
    if (!answered.current.length || busy.current) return;
    busy.current = true;
    setUndoing(true);
    try {
      await strengthening.current;
      const { matchup: undone, comparisonId } = answered.current.at(-1)!;
      await source.undo(client, comparisonId);
      player.stop();
      setLast(null);
      setMoved(null);
      client.setQueryData(source.queryKey, undone);
      remember(answered.current.slice(0, -1));
    } catch (error) {
      showError(error instanceof Error ? error.message : t("Your choice was not undone"));
      // Refused for good, unlike a lost connection or a server problem; the duels before it would be too.
      if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
        setLast(null);
        remember([]);
      }
    } finally {
      busy.current = false;
      setUndoing(false);
    }
  }, [client, source, player, showError]);

  return {
    matchup,
    paused,
    keepGoing,
    outcome,
    decide,
    insist: useCallback(() => insist.current?.(), []),
    undo,
    canUndo,
    moved,
    undoing,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
