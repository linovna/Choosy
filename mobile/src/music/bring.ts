import { api, session, type Playlist } from "@choosy/shared/api";
import { deezerLink } from "@choosy/shared/kinds";
import { finalQuery, keep, playlistsQuery, playlistQuery } from "@choosy/shared/queries";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { say } from "@/design/message";
import { queries } from "@/device/queries";
import { goHome } from "@/pages/go-home";

/** Something on Deezer that one wants to rank. */
export interface Pick {
  kind: Playlist["kind"];
  /** On Deezer. */
  id: number;
  title: string;
}

/** Whoever has no account ranks as a guest, whom the phone remembers. */
export async function beSomeone() {
  if (session.get() === null) session.set((await api.startAsGuest()).access_token);
}

async function bring({ kind, id }: Pick) {
  const report = await api.importPlaylist(deezerLink(kind, id), false);
  queries.setQueryData(playlistQuery(report.playlist.playlist_id).queryKey, report.playlist);
  return report;
}

const reload = () => {
  void queries.invalidateQueries({ queryKey: playlistsQuery.queryKey });
  void queries.invalidateQueries({ queryKey: finalQuery.queryKey });
};

/** One after the other, to spare Deezer, while the first duels are played. */
async function bringRest(picks: Pick[]) {
  const missing: string[] = [];
  for (const pick of picks) {
    try {
      await bring(pick);
      reload();
    } catch {
      missing.push(pick.title);
    }
    if (session.get() === null) return;
  }
  if (missing.length > 0) say(`Not added: ${missing.join(", ")}. Try again later.`);
}

/** Adds what was picked, and opens the first duel as soon as its music is there: the others come behind. */
export function useStartWith() {
  const router = useRouter();
  return useMutation({
    mutationFn: async (picks: Pick[]) => {
      await beSomeone();
      for (const [i, pick] of picks.entries()) {
        try {
          const { playlist } = await bring(pick);
          return { playlist, rest: picks.slice(i + 1) };
        } catch (error) {
          if (i === picks.length - 1) throw error;
        }
      }
      throw new Error("Nothing to add");
    },
    onSuccess: ({ playlist, rest }) => {
      reload();
      goHome(router);
      router.push({ pathname: "/duel/[id]", params: { id: playlist.playlist_id } });
      void bringRest(rest);
    },
  });
}

/** Adds one album or playlist, or finds it in my music. `open`: what shows it then. */
export function useAdd(open: (playlist: Playlist) => void) {
  return useMutation({
    mutationFn: async (pick: Pick) => {
      await beSomeone();
      return bring(pick);
    },
    onSuccess: async ({ playlist, status, skipped }) => {
      await keep.playlist(queries, playlist);
      reload();
      open(playlist);
      const [first] = skipped;
      if (status === "imported" && first) say(skipped.length === 1 ? `Left out: ${first.title}. ${first.reason}` : `${skipped.length} songs were left out. ${first.reason}`);
    },
    onError: (error) => say(error.message),
  });
}
