import { api, type Playlist } from "@choosy/shared/api";
import { useRankingChange } from "@choosy/shared/changes";
import { formatDaysAgo, plural, tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { deezerLink } from "@choosy/shared/kinds";
import { keep, useMe, usePlaylistMutation } from "@choosy/shared/queries";
import { useRouter } from "expo-router";
import { ask } from "@/design/ask";
import type { Choice } from "@/design/menu";
import { say } from "@/design/message";
import { openDeezer } from "@/device/deezer";

export const listenOnDeezer = ({ kind, deezer_id }: Pick<Playlist, "kind" | "deezer_id">): Choice => ({
  title: t("Listen on Deezer"),
  symbol: "arrow.up.forward.app",
  onPress: () => openDeezer(kind, deezer_id),
});

/** Puts it aside, or takes it back. `change`: that of `useRankingChange`. */
export const archiveOrNot = ({ is_archived }: Playlist, change: ReturnType<typeof useRankingChange>): Choice => ({
  title: t(is_archived ? "Take out of the archive" : "Archive"),
  detail: is_archived ? undefined : t("No longer suggested, nor in the mix or the final"),
  symbol: is_archived ? "tray.and.arrow.up" : "archivebox",
  onPress: () => {
    change({ is_archived: !is_archived });
    say(t(is_archived ? "Suggested again" : "Archived: find it in Music, under Archived"));
  },
});

const failed = { onError: (error: Error) => say(error.message) };

/** All that can be done with a ranking besides ranking it and listening to it on Deezer, according to what I am in it. `onGone`: it is no longer mine to see. */
export function useRankingChoices(playlist: Playlist | undefined, onGone: () => void): Choice[] {
  const router = useRouter();
  const { data: me } = useMe();
  const id = playlist?.playlist_id ?? 0;
  const update = usePlaylistMutation(
    () => api.syncPlaylist(id),
    (client, report) => keep.newTracks(client, report.playlist),
  );
  const change = useRankingChange(id);
  const startOver = usePlaylistMutation((link: string) => api.importPlaylist(link, true));
  const remove = usePlaylistMutation(
    () => api.deletePlaylist(id),
    (client) => keep.gone(client, id),
  );
  const removeForAll = usePlaylistMutation(
    () => api.deleteForAll(playlist!),
    (client) => keep.goneForAll(client, playlist!),
  );
  if (!playlist || !me) return [];

  const { title, kind, role, nb_comparisons, is_hidden } = playlist;
  // For those who run Choosy, on the ranking of anyone.
  const forAll: Choice[] =
    me.is_admin
      ? [
          {
            title: t("Delete for everyone"),
            symbol: "trash.fill",
            isDangerous: true,
            isApart: true,
            onPress: () =>
              ask({ title: t("Delete {title} for everyone?", { title }), detail: t(kind === "album" ? "The rankings that everyone made of it go. This cannot be undone." : "It leaves Choosy, with the rankings that everyone made of it. This cannot be undone."), yes: t("Delete for everyone") }, () =>
                removeForAll.mutate(undefined, {
                  ...failed,
                  onSuccess: () => {
                    say(t("{title} is deleted for everyone", { title }));
                    onGone();
                  },
                }),
              ),
          },
        ]
      : [];
  if (role === "viewer") return forAll;
  const duels = plural(nb_comparisons, "duel");
  return [
    { title: t("Get people to rank it"), symbol: "person.badge.plus", onPress: () => router.push({ pathname: "/ranking/[id]/invite", params: { id } }) },
    // The songs of an album do not change, and its name and its cover are the same for everyone.
    ...(kind === "playlist"
      ? ([
          {
            title: t("Update from Deezer"),
            detail: t("Last time: {when}", { when: formatDaysAgo(playlist.synced_at) }),
            symbol: "arrow.clockwise",
            isOff: update.isPending,
            onPress: () => {
              say(t("Updating from Deezer…"));
              update.mutate(undefined, { ...failed, onSuccess: ({ added, returned, gone }) => say(changes(added.length + returned.length, gone.length)) });
            },
          },
          { title: t("Name and cover"), symbol: "pencil", onPress: () => router.push({ pathname: "/ranking/[id]/edit", params: { id } }) },
        ] satisfies Choice[])
      : []),
    // A guest has no page to hide it from.
    ...(me.is_guest
      ? []
      : ([
          {
            title: t(is_hidden ? "Show it on my page" : "Hide it from my page"),
            symbol: is_hidden ? "eye" : "eye.slash",
            onPress: () => {
              change({ is_hidden: !is_hidden });
              say(t(is_hidden ? "On your page again" : "Only you see it now"));
            },
          },
        ] satisfies Choice[])),
    archiveOrNot(playlist, change),
    ...(nb_comparisons > 0
      ? ([
          {
            title: t("Start over"),
            symbol: "arrow.counterclockwise",
            isDangerous: true,
            isApart: true,
            onPress: () =>
              ask({ title: t("Start {title} over?", { title }), detail: t(kind === "album" ? "You lose your ranking of this album, and {duels}. This cannot be undone." : "You lose your ranking of this playlist, and {duels}. This cannot be undone.", { duels }), yes: t("Start over") }, () =>
                startOver.mutate(deezerLink(kind, playlist.deezer_id), {
                  ...failed,
                  onSuccess: ({ playlist: fresh }) => router.replace({ pathname: "/ranking/[id]", params: { id: fresh.playlist_id } }),
                }),
              ),
          },
        ] satisfies Choice[])
      : []),
    {
      title: t("Remove from my music"),
      symbol: "trash",
      isDangerous: true,
      isApart: nb_comparisons === 0,
      onPress: () =>
        ask({ title: t("Remove {name}?", { name: title }), detail: nb_comparisons > 0 ? t(kind === "album" ? "You lose your ranking of this album, and {duels}. Nothing changes on Deezer." : "You lose your ranking of this playlist, and {duels}. Nothing changes on Deezer.", { duels }) : t("Nothing changes on Deezer."), yes: t("Remove") }, () => {
          remove.mutate(undefined, {
            ...failed,
            onSuccess: () => {
              say(t("{title} is removed", { title }));
              onGone();
            },
          });
        }),
    },
    ...forAll,
  ];
}

/** What an update from Deezer brought. */
export function changes(came: number, gone: number): string {
  if (came + gone === 0) return t("Already up to date");
  return [came > 0 && plural(came, "new song"), gone > 0 && tn(gone, "{n} song no longer on Deezer", "{n} songs no longer on Deezer")].filter(Boolean).join(", ");
}
