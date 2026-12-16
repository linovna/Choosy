import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { api, type Matchup, type MatchupResult, type Verdict } from "@/lib/api";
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

/** The next pair, once its covers are ready to be drawn. */
async function loadMatchup(playlistId: number): Promise<Matchup> {
  const matchup = await api.nextMatchup(playlistId);
  const covers = [matchup.track_a, matchup.track_b].map((c) => preloadImage(c.cover_image_url));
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
  const deciding = useRef(false);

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
  const matchup = query.data;

  const decide = useCallback(
    async (verdict: Verdict) => {
      if (!matchup || deciding.current) return;
      deciding.current = true;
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
        deciding.current = false;
        setOutcome(null);
      }
    },
    [client, matchup, playlistId],
  );

  return { matchup, outcome, decide, error: query.error, retry: () => void query.refetch() };
}
