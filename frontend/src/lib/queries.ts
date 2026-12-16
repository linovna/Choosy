import { QueryClient, queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { api, ApiError, session, type Friends, type Playlist } from "@/lib/api";

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // A refusal (4xx) will not change by asking again.
        retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
    },
  });
}

export const meQuery = queryOptions({ queryKey: ["me"], queryFn: api.me, staleTime: Infinity });
export const playlistsQuery = queryOptions({ queryKey: ["playlists"], queryFn: api.playlists });
export const playlistQuery = (id: number) =>
  queryOptions({ queryKey: ["playlists", id], queryFn: () => api.playlist(id) });
export const tracksQuery = (id: number) =>
  queryOptions({ queryKey: ["playlists", id, "tracks"], queryFn: () => api.playlistTracks(id) });
export const membersQuery = (id: number) =>
  queryOptions({ queryKey: ["playlists", id, "members"], queryFn: () => api.members(id) });
export const albumSearchQuery = (q: string) =>
  queryOptions({ queryKey: ["albums", "search", q], queryFn: () => api.searchAlbums(q) });
export const deezerSearchQuery = (q: string) =>
  // Asked once: neither Back nor a failure sends it again.
  queryOptions({ queryKey: ["albums", "deezer", q], queryFn: () => api.searchDeezer(q), staleTime: 10 * 60_000, retry: false });
export const albumQuery = (id: number) => queryOptions({ queryKey: ["albums", id], queryFn: () => api.album(id) });
export const friendsQuery = queryOptions({ queryKey: ["friends"], queryFn: api.friends });
export const suggestionsQuery = queryOptions({ queryKey: ["suggestions"], queryFn: api.suggestions });
export const profileQuery = (username: string) =>
  queryOptions({ queryKey: ["profile", username], queryFn: () => api.profile(username) });
export const profilePlaylistsQuery = (username: string, kind: Playlist["kind"]) =>
  queryOptions({ queryKey: ["profile", username, kind], queryFn: () => api.profilePlaylists(username, kind) });

export function useIsSignedIn() {
  return useSyncExternalStore(
    session.subscribe,
    () => session.get() !== null,
    // While the landing page is drawn in advance: prerender.ts.
    () => false,
  );
}

export function useMe() {
  return useQuery({ ...meQuery, enabled: useIsSignedIn() });
}

/** Friend requests waiting for an answer. */
export function usePendingRequests() {
  const { data: me } = useMe();
  const { data } = useQuery({ ...friendsQuery, enabled: me !== undefined && !me.is_guest });
  return data?.received.length ?? 0;
}

/** A mutation that refreshes every playlist view when it succeeds. */
export function usePlaylistMutation<TVariables, TData>(mutationFn: (variables: TVariables) => Promise<TData>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["profile"] });
      return client.invalidateQueries({ queryKey: ["playlists"] });
    },
  });
}

/** A change among friends: each one answers with the new lists. */
export function useFriendsMutation<TVariables>(mutationFn: (variables: TVariables) => Promise<Friends>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (friends) => {
      client.setQueryData(friendsQuery.queryKey, friends);
      void client.invalidateQueries({ queryKey: ["suggestions"] });
      void client.invalidateQueries({ queryKey: ["profile"] });
    },
  });
}
