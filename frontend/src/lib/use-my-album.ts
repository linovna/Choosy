import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import { api, type Playlist } from "@choosy/shared/api";
import { deezerLink } from "@choosy/shared/kinds";
import { keep, playlistsQuery, usePlaylistMutation } from "@choosy/shared/queries";

/** Starts my own ranking of something already known, then `open` shows it. */
export function useStartRanking({ kind, deezer_id }: Pick<Playlist, "kind" | "deezer_id">, open: (playlist: Playlist) => void) {
  const start = usePlaylistMutation(
    () => api.importPlaylist(deezerLink(kind, deezer_id), false),
    (client, report) => keep.playlist(client, report.playlist),
  );
  return {
    isStarting: start.isPending,
    start: () => start.mutate(undefined, { onSuccess: ({ playlist }) => open(playlist), onError: (error) => toast.error(error.message) }),
  };
}

/** My own ranking of an album, if there is one, and a way to start it: the album is imported, then the first duel opens. */
export function useMyAlbum(albumId: number) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { data: playlists } = useQuery(playlistsQuery);
  return {
    mine: playlists?.find((p) => p.kind === "album" && p.deezer_id === albumId && p.role === "owner"),
    ...useStartRanking(
      { kind: "album", deezer_id: albumId },
      ({ playlist_id }) => void navigate(`/playlists/${playlist_id}/duel`, { state: { from: pathname + search } }),
    ),
  };
}
