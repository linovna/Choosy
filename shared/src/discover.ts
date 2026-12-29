import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { api, type Album } from "./api";
import { myAlbums } from "./music-list";
import { playlistsQuery } from "./queries";

/** The same albums are there when one comes back to them. Later, others are drawn. */
const LASTS = 10 * 60_000;

interface Drawn {
  albums: Album[];
  /** The last draw brought nothing new: nearly all of Choosy has been shown. */
  isAll: boolean;
}

export const discoverQuery = queryOptions({
  queryKey: ["discover"],
  queryFn: async (): Promise<Drawn> => ({ albums: await api.discoverAlbums(), isAll: false }),
  staleTime: LASTS,
  // Never changed under the eyes.
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
});

/** After those already there, without any of them twice. */
export function withMore({ albums }: Drawn, found: Album[]): Drawn {
  const known = new Set(albums.map((album) => album.album_id));
  const others = found.filter((album) => !known.has(album.album_id));
  return { albums: [...albums, ...others], isAll: others.length === 0 };
}

/** What the page of the search shows before a word: albums of Choosy that I do not have, drawn by the server, others each time. */
export function useDiscover() {
  const client = useQueryClient();
  const { data, error, isStale, isFetching, refetch } = useQuery(discoverQuery);
  const { data: playlists } = useQuery(playlistsQuery);
  const more = useMutation({
    mutationFn: () => api.discoverAlbums(),
    onSuccess: (found) => client.setQueryData(discoverQuery.queryKey, (drawn) => drawn && withMore(drawn, found)),
  });
  const albums = useMemo(() => {
    const mine = myAlbums(playlists);
    return data?.albums.filter((album) => !mine.has(album.album_id));
  }, [data, playlists]);
  return {
    albums,
    error,
    /** They have been there for a while. */
    isStale,
    isAll: data?.isAll === true,
    isAdding: more.isPending,
    /** Others in their place. */
    renew: refetch,
    /** Others after them. */
    addMore: () => {
      if (data && !data.isAll && !more.isPending && !isFetching) more.mutate();
    },
  };
}
