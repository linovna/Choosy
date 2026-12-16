import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { api, ApiError, type Matchup, type MatchupResult, type Verdict } from "@/lib/api";
import { blurCover } from "@/lib/cover-blur";
import { player } from "@/lib/player";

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

/** The next pair, once its covers are ready to be drawn and blurred. */
async function loadMatchup(playlistId: number): Promise<Matchup> {
  const matchup = await api.nextMatchup(playlistId);
  const covers = [matchup.track_a, matchup.track_b].flatMap(({ cover_image_url: url }) => [preloadImage(url), blurCover(url)]);
  await Promise.race([Promise.all(covers), wait(COVER_TIMEOUT_MS)]);
  return matchup;
}

export interface Outcome {
  verdict: Verdict;
  /** Null until the server has answered. */
  result: MatchupResult | null;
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
        });
        setOutcome({ verdict, result });
        setAnswered((duels) => [...duels, { matchup, comparisonId: result.comparison_id }]);
        void client.invalidateQueries({ queryKey: ["playlists"] });
        try {
          const [next] = await Promise.all([loadMatchup(playlistId), wait(RESULT_MS)]);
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
