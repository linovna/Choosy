import { hashKey, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api, ApiError, type Matchup, type MatchupResult, type Verdict } from "@/lib/api";
import { blurCover } from "@/lib/cover-blur";
import { player } from "@/lib/player";
import { playlistQuery } from "@/lib/queries";

/** How long the result stays on screen; the next duel loads meanwhile. */
const RESULT_MS = 600;
const COVER_TIMEOUT_MS = 1500;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function preloadImage(url: string | null) {
  if (!url) return Promise.resolve();
  const image = new Image();
  image.src = url;
  return image.decode?.().catch(() => undefined) ?? Promise.resolve();
}

/** The next pair, once its covers are ready to be drawn and blurred. Asked for, unless it came with an answer. */
async function loadMatchup(playlistId: number, received?: Matchup | null): Promise<Matchup> {
  const matchup = received ?? (await api.nextMatchup(playlistId));
  const covers = [matchup.track_a, matchup.track_b].flatMap(({ track: { cover_url: url } }) => [preloadImage(url), blurCover(url)]);
  await Promise.race([Promise.all(covers), wait(COVER_TIMEOUT_MS)]);
  return matchup;
}

export interface Outcome {
  verdict: Verdict;
  /** Null until the server has answered. */
  result: MatchupResult | null;
}

/**
 * The figures of the playlist are known: it is not asked for again. Everything else the duel changed is out of date,
 * and loads again if it is on screen, for someone who left before the answer was saved.
 */
function showProgress(client: QueryClient, playlistId: number, { nb_comparisons, placement_progress, nb_rounds }: MatchupResult) {
  const { queryKey } = playlistQuery(playlistId);
  // One already on its way would bring the old figures back: it is started again instead.
  const known = nb_comparisons != null && placement_progress != null && nb_rounds != null && !client.isFetching({ queryKey, exact: true });
  if (known) client.setQueryData(queryKey, (shown) => shown && { ...shown, nb_comparisons, placement_progress, nb_rounds });
  void client.invalidateQueries({ queryKey: ["profile"] });
  void client.invalidateQueries({ queryKey: ["playlists"], predicate: (q) => !known || q.queryHash !== hashKey(queryKey) });
}

export function useDuel(playlistId: number) {
  const client = useQueryClient();
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  /** The duels answered since the page opened, oldest first: undo goes back through them. */
  const [answered, setAnswered] = useState<{ matchup: Matchup; comparisonId: number }[]>([]);
  const [undoing, setUndoing] = useState(false);
  /** An answer or an undo is running: ignore everything else. */
  const busy = useRef(false);

  const queryKey = ["matchup", playlistId];
  const query = useQuery({
    queryKey,
    queryFn: () => loadMatchup(playlistId),
    // A duel stays until it is answered, and a new visit gets a new one.
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  // The next pair is ready, but that is enough of this playlist for now: it waits behind a suggestion to stop.
  const doseDone = query.data?.dose_done ?? false;
  const matchup = doseDone ? undefined : query.data;

  /** The side heard first, sent along with the answer: it may have an advantage, which has to be measured. */
  const firstHeard = useRef<"A" | "B" | undefined>(undefined);
  useEffect(() => {
    firstHeard.current = undefined;
    if (!matchup) return;
    const sides = { [matchup.track_a.track.track_id]: "A", [matchup.track_b.track.track_id]: "B" } as const;
    return player.subscribe(() => {
      firstHeard.current ??= sides[player.getPlayingTrackId() ?? -1];
    });
  }, [matchup]);

  /** Goes on with this playlist anyway. */
  const keepGoing = () =>
    client.setQueryData<Matchup>(queryKey, (waiting) => waiting && { ...waiting, dose_done: false });

  const decide = useCallback(
    async (verdict: Verdict) => {
      if (!matchup || busy.current) return;
      busy.current = true;
      player.stop();
      setOutcome({ verdict, result: null });
      try {
        const result = await api.submitResult({
          playlist_id: playlistId,
          track_a_id: matchup.track_a.track.track_id,
          track_b_id: matchup.track_b.track.track_id,
          result: verdict,
          first_heard: firstHeard.current,
        });
        setOutcome({ verdict, result });
        setAnswered((duels) => [...duels, { matchup, comparisonId: result.comparison_id }]);
        showProgress(client, playlistId, result);
        try {
          const [next] = await Promise.all([loadMatchup(playlistId, result.next), verdict === "S" ? null : wait(RESULT_MS)]);
          client.setQueryData(["matchup", playlistId], next);
        } catch {
          // The answer is saved: drop this pair so it cannot be answered twice.
          void client.resetQueries({ queryKey: ["matchup", playlistId] });
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Your choice was not saved");
      } finally {
        busy.current = false;
        setOutcome(null);
      }
    },
    [client, matchup, playlistId],
  );

  /** Erases the last answer and brings its pair back, to choose again. */
  const undo = useCallback(async () => {
    const last = answered.at(-1);
    if (!last || busy.current) return;
    busy.current = true;
    setUndoing(true);
    try {
      await api.undoResult(last.comparisonId);
      player.stop();
      client.setQueryData(["matchup", playlistId], last.matchup);
      setAnswered((duels) => duels.slice(0, -1));
      void client.invalidateQueries({ queryKey: ["profile"] });
      void client.invalidateQueries({ queryKey: ["playlists"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Your choice was not undone");
      // Refused for good, unlike a lost connection or a server problem; the duels before it would be too.
      if (error instanceof ApiError && error.status >= 400 && error.status < 500) setAnswered([]);
    } finally {
      busy.current = false;
      setUndoing(false);
    }
  }, [answered, client, playlistId]);

  return {
    matchup,
    doseDone,
    keepGoing,
    outcome,
    decide,
    undo,
    canUndo: answered.length > 0,
    undoing,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
