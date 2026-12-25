import { api, type Playlist } from "@choosy/shared/api";
import { exact, formatDaysAgo, plural } from "@choosy/shared/format";
import { deezerLink } from "@choosy/shared/kinds";
import { keep, useMe, usePlaylistMutation } from "@choosy/shared/queries";
import { useRouter } from "expo-router";
import { Linking } from "react-native";
import { ask } from "@/design/ask";
import type { Choice } from "@/design/menu";
import { say } from "@/design/message";

export const listenOnDeezer = ({ kind, deezer_id }: Pick<Playlist, "kind" | "deezer_id">): Choice => ({
  title: "Listen on Deezer",
  symbol: "arrow.up.forward.app",
  onPress: () => void Linking.openURL(deezerLink(kind, deezer_id)),
});

const failed = { onError: (error: Error) => say(error.message) };

/** All that can be done with a ranking besides ranking it, according to what I am in it. `onGone`: it is no longer mine to see. */
export function useRankingChoices(playlist: Playlist | undefined, onGone: () => void): Choice[] {
  const router = useRouter();
  const { data: me } = useMe();
  const id = playlist?.playlist_id ?? 0;
  const update = usePlaylistMutation(
    () => api.syncPlaylist(id),
    (client, report) => keep.newTracks(client, report.playlist),
  );
  const hide = usePlaylistMutation((is_hidden: boolean) => api.updatePlaylist(id, { is_hidden }), keep.playlist);
  const startOver = usePlaylistMutation((link: string) => api.importPlaylist(link, true));
  const remove = usePlaylistMutation(
    () => api.deletePlaylist(id),
    (client) => keep.gone(client, id),
  );
  const leave = usePlaylistMutation(
    () => api.removeMember(id, me?.user_id ?? 0),
    (client) => keep.gone(client, id),
  );
  if (!playlist || !me) return [];

  const { title, kind, role, nb_members, nb_comparisons, is_hidden } = playlist;
  const listen = listenOnDeezer(playlist);
  if (role === "viewer") return [listen];
  if (role === "member") {
    return [
      listen,
      {
        title: "Leave",
        symbol: "rectangle.portrait.and.arrow.right",
        isDangerous: true,
        isApart: true,
        onPress: () =>
          ask({ title: `Leave ${title}?`, detail: `Your duels stay in the ranking. Only ${playlist.owner.username} can add you again.`, yes: "Leave" }, () => leave.mutate(undefined, { ...failed, onSuccess: onGone })),
      },
    ];
  }
  const everyone = nb_members > 0 ? " of everyone" : "";
  const duels = plural(nb_comparisons, "duel", "duels", exact);
  return [
    listen,
    // The songs of an album do not change, and its name and its cover are the same for everyone.
    ...(kind === "playlist"
      ? ([
          {
            title: "Update from Deezer",
            detail: `Last time: ${formatDaysAgo(playlist.synced_at)}`,
            symbol: "arrow.clockwise",
            isOff: update.isPending,
            onPress: () => {
              say("Updating from Deezer…");
              update.mutate(undefined, { ...failed, onSuccess: ({ added, returned, gone }) => say(changes(added.length + returned.length, gone.length)) });
            },
          },
          { title: "Name and cover", symbol: "pencil", onPress: () => router.push({ pathname: "/ranking/[id]/edit", params: { id } }) },
        ] satisfies Choice[])
      : []),
    // A guest has no page to hide it from.
    ...(me.is_guest
      ? []
      : ([
          {
            title: is_hidden ? "Show it on my page" : "Hide it from my page",
            symbol: is_hidden ? "eye" : "eye.slash",
            onPress: () => hide.mutate(!is_hidden, { ...failed, onSuccess: () => say(is_hidden ? "On your page again" : "Only you see it now") }),
          },
        ] satisfies Choice[])),
    ...(nb_comparisons > 0
      ? ([
          {
            title: "Start over",
            symbol: "arrow.counterclockwise",
            isDangerous: true,
            isApart: true,
            onPress: () =>
              ask({ title: `Start ${title} over?`, detail: `Its ranking and the ${duels}${everyone} will be forgotten. This cannot be undone.`, yes: "Start over" }, () =>
                startOver.mutate(deezerLink(kind, playlist.deezer_id), {
                  ...failed,
                  onSuccess: ({ playlist: fresh }) => router.replace({ pathname: "/ranking/[id]", params: { id: fresh.playlist_id } }),
                }),
              ),
          },
        ] satisfies Choice[])
      : []),
    {
      title: "Remove from my music",
      symbol: "trash",
      isDangerous: true,
      isApart: nb_comparisons === 0,
      onPress: () =>
        ask({ title: `Remove ${title}?`, detail: `${nb_comparisons > 0 ? `Its ranking and the ${duels}${everyone} will be lost. ` : ""}Nothing changes on Deezer.`, yes: "Remove" }, () => {
          remove.mutate(undefined, {
            ...failed,
            onSuccess: () => {
              say(`${title} is removed`);
              onGone();
            },
          });
        }),
    },
  ];
}

/** What an update from Deezer brought. */
export function changes(came: number, gone: number): string {
  if (came + gone === 0) return "Already up to date";
  return [came > 0 && `${plural(came, "new song")}`, gone > 0 && `${plural(gone, "song")} no longer on Deezer`].filter(Boolean).join(", ");
}
