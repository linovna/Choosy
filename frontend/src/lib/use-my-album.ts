import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { keep, playlistsQuery, usePlaylistMutation } from "@/lib/queries";

/** My own ranking of an album, if there is one, and a way to start it: the album is imported, then the first duel opens. */
export function useMyAlbum(albumId: number) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { data: playlists } = useQuery(playlistsQuery);
  const start = usePlaylistMutation(
    () => api.importPlaylist(`https://www.deezer.com/album/${albumId}`, false),
    (client, report) => keep.playlist(client, report.playlist),
  );
  return {
    mine: playlists?.find((p) => p.kind === "album" && p.deezer_id === albumId && p.role === "owner"),
    isStarting: start.isPending,
    start: () =>
      start.mutate(undefined, {
        onSuccess: ({ playlist }) => void navigate(`/playlists/${playlist.playlist_id}/duel`, { state: { from: pathname + search } }),
        onError: (error) => toast.error(error.message),
      }),
  };
}
