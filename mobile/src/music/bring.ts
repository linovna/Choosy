import { api, session, type Playlist } from "@choosy/shared/api";
import { atATime, IMPORTS_AT_ONCE } from "@choosy/shared/at-a-time";
import { tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { deezerLink } from "@choosy/shared/kinds";
import { finalQuery, keep, playlistsQuery, playlistQuery } from "@choosy/shared/queries";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { say } from "@/design/message";
import { queries } from "@/device/queries";
import { came, willCome, type Pick } from "@/music/coming";
import { goHome } from "@/pages/go-home";

/** Whether there is nothing of theirs to rank yet. Unknown, it comes to the same: Home is where one is sent. */
export const isEmpty = () => !queries.getQueryData(playlistsQuery.queryKey)?.some((p) => p.role === "owner");

let guest: Promise<string> | undefined;

/** Asked for as soon as something is picked: nobody waits for it once they are done picking. */
export function beReady() {
  if (session.get() !== null || guest) return;
  guest = api.startAsGuest().then(({ access_token }) => access_token);
  guest.catch(() => (guest = undefined));
}

/** Whoever has no account ranks as a guest, whom the phone remembers. */
export async function beSomeone() {
  if (session.get() !== null) return;
  beReady();
  const token = await guest!;
  guest = undefined;
  if (session.get() === null) session.set(token);
}

async function bring({ kind, id, isHidden }: Pick) {
  const report = await api.importPlaylist(deezerLink(kind, id), false, isHidden);
  queries.setQueryData(playlistQuery(report.playlist.playlist_id).queryKey, report.playlist);
  return report;
}

/** In my music at once, before the server is asked for it again. */
async function show(playlist: Playlist) {
  await queries.cancelQueries({ queryKey: playlistsQuery.queryKey, exact: true });
  queries.setQueryData(playlistsQuery.queryKey, (all = []) => (all.some((p) => p.playlist_id === playlist.playlist_id) ? all : [...all, playlist]));
}

const reload = () => {
  void queries.invalidateQueries({ queryKey: playlistsQuery.queryKey });
  void queries.invalidateQueries({ queryKey: finalQuery.queryKey });
};

/** While something else is done. `isNew`: the first one comes alone, since its duel is what one waits for. */
async function bringRest(picks: Pick[], isNew: boolean) {
  const missing: string[] = [];
  const add = async (pick: Pick) => {
    if (session.get() === null) return came(pick);
    try {
      const { playlist } = await bring(pick);
      await show(playlist);
    } catch {
      missing.push(pick.title);
    }
    came(pick);
  };
  const alone = isNew ? 1 : 0;
  await atATime(picks.slice(0, alone), 1, add);
  await atATime(picks.slice(alone), IMPORTS_AT_ONCE, add);
  if (session.get() === null) return;
  reload();
  if (missing.length > 0) say(t("Not added: {titles}. Try again later.", { titles: missing.join(", ") }));
}

/**
 * Adds what was picked. Someone new arrives on Home at once, where it all comes. Whoever already has music comes for more of it: the first
 * duel opens, and the others come behind.
 */
export function useStartWith() {
  const router = useRouter();
  return useMutation({
    mutationFn: async (picks: Pick[]): Promise<{ playlist?: Playlist; rest: Pick[] }> => {
      const isNew = isEmpty();
      await beSomeone();
      if (isNew) return { rest: picks };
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
    onSuccess: async ({ playlist, rest }) => {
      willCome(rest);
      if (playlist) await show(playlist);
      goHome(router);
      if (playlist) router.push({ pathname: "/duel/[id]", params: { id: playlist.playlist_id } });
      void bringRest(rest, !playlist);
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
      if (status === "imported" && first) say(skipped.length === 1 ? t("Left out: {title}. {reason}", { title: first.title, reason: first.reason }) : tn(skipped.length, "{n} song was left out. {reason}", "{n} songs were left out. {reason}", { reason: first.reason }));
    },
    onError: (error) => say(error.message),
  });
}
