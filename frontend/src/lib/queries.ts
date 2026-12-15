import { QueryClient, queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { api, ApiError, session, type Playlist } from "@/lib/api";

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
export const friendsQuery = queryOptions({ queryKey: ["friends"], queryFn: api.friends });

export function useIsSignedIn() {
  return useSyncExternalStore(session.subscribe, () => session.get() !== null);
}

export function useMe() {
  return useQuery({ ...meQuery, enabled: useIsSignedIn() });
}

/** Whether the signed-in person owns this playlist, rather than ranks it as a member. */
export function useIsOwner(playlist: Playlist) {
  return useMe().data?.user_id === playlist.owner.user_id;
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
    onSuccess: () => client.invalidateQueries({ queryKey: ["playlists"] }),
  });
}
