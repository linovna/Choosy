import { keepPreviousData, QueryClient, queryOptions, useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useMemo, useSyncExternalStore } from "react";
import { api, ApiError, session, type DeezerKind, type GroupPage, type AdminDays, type AdminFigureName, type Comparison, type Friends, type HiddenProfile, type InviteAsks, type Playlist, type Profile, type ProfilePlaylist, type PutAway, type RankedTrack, type User } from "./api";
import { idsOf, isTired, useHomeMemory } from "./home-memory";
import type { IsAway } from "./friends";

/**
 * `gcTime`: how long what no page shows is kept. By default, longer than a long run of duels, which no list outlives on
 * screen: back from it, the lists are there at once.
 */
export function createQueryClient(gcTime = 60 * 60_000) {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime,
        // A refusal (4xx) will not change by asking again.
        retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
    },
  });
}

export const HOME_TODAY = ["home-today"] as const;

export const meQuery = queryOptions({ queryKey: ["me"], queryFn: () => api.me(), staleTime: Infinity });
export const playlistsQuery = queryOptions({ queryKey: ["playlists"], queryFn: () => api.playlists() });
/** Under the playlists: a duel changes the places. */
/** The ratings, for what is at stake in the duels: every ten duels is enough. */
export const stakesQuery = (id: number, played: number) =>
  queryOptions({ queryKey: ["stakes", id, Math.floor(played / 10)], queryFn: () => api.playlistTracks(id), placeholderData: keepPreviousData, gcTime: 0 });
export const songSearchQuery = (q: string) => queryOptions({ queryKey: ["playlists", "songs", q], queryFn: () => api.searchSongs(q) });
export const playlistQuery = (id: number) =>
  queryOptions({ queryKey: ["playlists", id], queryFn: () => api.playlist(id) });
export const tracksQuery = (id: number) =>
  queryOptions({ queryKey: ["playlists", id, "tracks"], queryFn: () => api.playlistTracks(id) });
export const historyQuery = (id: number) =>
  queryOptions({ queryKey: ["playlists", id, "history"], queryFn: () => api.history(id) });
export const albumSearchQuery = (q: string) =>
  queryOptions({ queryKey: ["albums", "search", q], queryFn: () => api.searchAlbums(q) });
export const deezerSearchQuery = (q: string) =>
  // Asked once: neither Back nor a failure sends it again.
  queryOptions({ queryKey: ["albums", "deezer", q], queryFn: () => api.searchDeezer(q), staleTime: 10 * 60_000, retry: false });
/** Without one, it is only asked for after `meQuery` says there is. */
export const deezerProfileQuery = queryOptions({ queryKey: ["deezer-profile"], queryFn: () => api.deezerProfile(), staleTime: 10 * 60_000, retry: false });
/** Under the playlists, which any duel and any import put out of date: both change what to rank next. */
export const toRankQuery = queryOptions({ queryKey: ["playlists", "to-rank"], queryFn: () => api.toRank() });
/** Another artist each day: no need to ask again before. */
/** Under its day, that of the server: what was chosen the day before never shows first. */
export const homeTodayQuery = (day = new Date().toISOString().slice(0, 10)) => queryOptions({ queryKey: [...HOME_TODAY, day], queryFn: () => api.homeToday() });
export const weeksQuery = queryOptions({ queryKey: ["weeks"], queryFn: () => api.weeks(), staleTime: 60 * 60_000 });
export const moreFromArtistQuery = queryOptions({ queryKey: ["more-from-artist"], queryFn: () => api.moreFromArtist(), staleTime: 60 * 60_000, retry: false });
export const albumQuery = (id: number) => queryOptions({ queryKey: ["albums", id], queryFn: () => api.album(id) });
/** Of my friends and me. My next duel changes it, and so may one of theirs at any time. */
export const togetherQuery = (kind: Playlist["kind"], deezerId: number) =>
  queryOptions({ queryKey: ["together", kind, deezerId], queryFn: () => api.together(kind, deezerId), staleTime: 0 });
export const togetherHistoryQuery = (kind: Playlist["kind"], deezerId: number) =>
  queryOptions({ queryKey: ["together", kind, deezerId, "history"], queryFn: () => api.togetherHistory(kind, deezerId), staleTime: 0 });
export const groupsQuery = queryOptions({ queryKey: ["groups"], queryFn: () => api.groups() });
export const groupInvitesQuery = queryOptions({ queryKey: ["groups", "invites"], queryFn: () => api.groupInvites() });
export const groupsProposedQuery = (kind: Playlist["kind"], deezerId: number) =>
  queryOptions({ queryKey: ["groups", "proposed", kind, deezerId], queryFn: () => api.groupsProposed(kind, deezerId) });
/** Any of its members changes it, and so do my duels. */
export const groupQuery = (code: string) => queryOptions({ queryKey: ["groups", "page", code], queryFn: () => api.group(code), staleTime: 0 });
export const groupSearchQuery = (q: string) => queryOptions({ queryKey: ["groups", "search", q], queryFn: () => api.searchGroups(q) });
export const groupPreviewQuery = (code: string) => queryOptions({ queryKey: ["groups", "preview", code], queryFn: () => api.groupPreview(code) });
export const groupsAboutQuery = (kind: Playlist["kind"], deezerId: number) =>
  queryOptions({ queryKey: ["groups", "about", kind, deezerId], queryFn: () => api.groupsAbout(kind, deezerId) });
/** The next duel of any member changes it. */
export const groupPodiumsQuery = (code: string) => queryOptions({ queryKey: ["groups", "podiums", code], queryFn: () => api.groupPodiums(code), staleTime: 0 });
export const groupRankingQuery = (code: string, kind: Playlist["kind"], deezerId: number) =>
  queryOptions({ queryKey: ["groups", "ranking", code, kind, deezerId], queryFn: () => api.groupRanking(code, kind, deezerId), staleTime: 0 });
export const groupHistoryQuery = (code: string, kind: Playlist["kind"], deezerId: number) =>
  queryOptions({ queryKey: ["groups", "ranking", code, kind, deezerId, "history"], queryFn: () => api.groupHistory(code, kind, deezerId), staleTime: 0 });
export const friendsQuery = queryOptions({ queryKey: ["friends"], queryFn: () => api.friends() });
export const blockedQuery = queryOptions({ queryKey: ["blocked"], queryFn: () => api.blocked() });
export const adminOverviewQuery = (days: AdminDays) => queryOptions({ queryKey: ["admin", "overview", days], queryFn: () => api.adminOverview(days) });
export const adminGrowthQuery = (days: AdminDays) => queryOptions({ queryKey: ["admin", "growth", days], queryFn: () => api.adminGrowth(days) });
export const adminMusicQuery = (days: AdminDays) => queryOptions({ queryKey: ["admin", "music", days], queryFn: () => api.adminMusic(days) });
export const adminDeezerQuery = (days: AdminDays) => queryOptions({ queryKey: ["admin", "deezer", days], queryFn: () => api.adminDeezer(days) });
export const adminVisitsQuery = (days: AdminDays) => queryOptions({ queryKey: ["admin", "visits", days], queryFn: () => api.adminVisits(days) });
export const adminOriginsQuery = (days: AdminDays) => queryOptions({ queryKey: ["admin", "origins", days], queryFn: () => api.adminOrigins(days) });
export const adminEvolutionQuery = (figure: AdminFigureName, days: AdminDays) => queryOptions({ queryKey: ["admin", "evolution", figure, days], queryFn: () => api.adminEvolution(figure, days) });
export const adminSystemQuery = queryOptions({ queryKey: ["admin", "system"], queryFn: () => api.adminSystem() });
export const adminFeedbackQuery = queryOptions({ queryKey: ["admin", "feedback"], queryFn: () => api.adminFeedback() });
export const adminReportsQuery = queryOptions({ queryKey: ["admin", "reports"], queryFn: () => api.adminReports() });
export const adminFeaturedQuery = (kind: "album" | "track") => queryOptions({ queryKey: ["admin", "featured", kind], queryFn: () => api.adminFeatured(kind) });
/** Any duel may change it. */
export const friendTastesQuery = queryOptions({ queryKey: ["friend-tastes"], queryFn: () => api.friendTastes(), staleTime: 0 });
export const inviteLinkQuery = (playlistId: number, befriends: boolean) =>
  queryOptions({ queryKey: ["playlists", playlistId, "invite", befriends], queryFn: () => api.createInvite(playlistId, befriends) });
export const inviteQuery = (token: string) => queryOptions({ queryKey: ["invites", token], queryFn: () => api.invite(token) });
/** Forgotten with its page: the duels played meanwhile change it. */
export const inviteComparisonQuery = (token: string, person?: number) =>
  queryOptions({ queryKey: ["invites", token, "comparison", person ?? null], queryFn: () => api.inviteComparison(token, person), gcTime: 0 });
export const inviteGroupQuery = (token: string) => queryOptions({ queryKey: ["invites", token, "group"], queryFn: () => api.inviteGroup(token), staleTime: 0 });
export const inviteNewsQuery = queryOptions({ queryKey: ["invite-news"], queryFn: () => api.inviteNews() });
/** The albums that friends ask me to rank, and those I asked them. */
export const asksQuery = queryOptions({ queryKey: ["asks"], queryFn: () => api.asks() });
export const friendRankingsQuery = (kind: Playlist["kind"], deezerId: number) =>
  queryOptions({ queryKey: ["friend-rankings", kind, deezerId], queryFn: () => api.friendRankings(kind, deezerId) });
export const friendActivityQuery = queryOptions({ queryKey: ["friend-activity"], queryFn: () => api.friendActivity() });
export const putAwayQuery = queryOptions({ queryKey: ["put-away"], queryFn: () => api.putAway() });
export const peopleSearchQuery = (q: string) => queryOptions({ queryKey: ["people", q], queryFn: () => api.searchPeople(q) });
export const similarPeopleQuery = queryOptions({ queryKey: ["similar-people"], queryFn: () => api.similarPeople() });
/** Any duel may move me on it. */
export const tasteMapQuery = queryOptions({ queryKey: ["taste-map"], queryFn: () => api.tasteMap(), staleTime: 0 });
export const suggestionsQuery = queryOptions({ queryKey: ["suggestions"], queryFn: () => api.suggestions() });
/** It comes from all the rankings: whatever changes one of them puts it out of date. */
export const finalQuery = queryOptions({ queryKey: ["final"], queryFn: () => api.final() });
export const clearestQuery = queryOptions({ queryKey: ["final", "clearest"], queryFn: () => api.clearestFavourite() });
/** Read again each time it is shown: any duel may have earned one. */
/** What this server offers without an account. Test accounts mean that it is in test mode. */
export const demoQuery = queryOptions({ queryKey: ["demo"], queryFn: () => api.demoStatus(), staleTime: Infinity });
export const skinsQuery = queryOptions({ queryKey: ["skins"], queryFn: () => api.skins(), staleTime: 0 });
export const profileQuery = (code: string) =>
  queryOptions({ queryKey: ["profile", code], queryFn: () => api.profile(code) });
export const comparisonQuery = (code: string) =>
  queryOptions({ queryKey: ["profile", code, "comparison"], queryFn: () => api.comparison(code) });
export const profilePlaylistsQuery = (code: string, kind: Playlist["kind"]) =>
  queryOptions({ queryKey: ["profile", code, kind], queryFn: () => api.profilePlaylists(code, kind) });

export function useIsSignedIn() {
  return useSyncExternalStore(
    session.subscribe,
    () => session.get() !== null,
    // While the landing page of the site is drawn in advance: frontend/prerender.ts.
    () => false,
  );
}

export function useMe() {
  return useQuery({ ...meQuery, enabled: useIsSignedIn() });
}

/** Who answered my links since I last looked. */
export function useInviteNews() {
  const { data: me } = useMe();
  const { data } = useQuery({ ...inviteNewsQuery, enabled: me !== undefined && !me.is_guest });
  return data ?? [];
}

/** What friends ask me to rank, and what I asked them. Undefined until it is known: a guest has no friend. */
export function useAsks() {
  const { data: me } = useMe();
  return useQuery({ ...asksQuery, enabled: me !== undefined && !me.is_guest }).data;
}

/** The groups that friends invite me to; undefined until they are known. Guests have no friends. */
export function useGroupInvites() {
  const { data: me } = useMe();
  return useQuery({ ...groupInvitesQuery, enabled: me !== undefined && !me.is_guest }).data;
}

/** How much waits for me: the people who answered my links, until the home page no longer says it, then friend requests, groups, and albums that friends ask me to rank. Undefined until it is known. */
export function useWaiting(): { answers: number; people: number } | undefined {
  const { data: me } = useMe();
  const isKnown = me !== undefined && !me.is_guest;
  const { data: news } = useQuery({ ...inviteNewsQuery, enabled: isKnown });
  const { data: friends } = useQuery({ ...friendsQuery, enabled: isKnown });
  const asks = useAsks();
  const invites = useGroupInvites();
  const { looks } = useHomeMemory(me?.user_id ?? 0);
  if (me?.is_guest) return { answers: 0, people: 0 };
  if (!me || !news || !friends || !asks || !invites) return undefined;
  return { answers: isTired(looks.answer, idsOf(news)) ? 0 : news.reduce((sum, { people }) => sum + people.length, 0), people: friends.received.length + asks.received.length + invites.length };
}

/** Each change answers with the new lists. */
export function useAsksMutation<TVariables>(mutationFn: (variables: TVariables) => Promise<InviteAsks>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (asks) => put(client, asksQuery.queryKey, () => asks),
    // It may have changed since: they ranked it, or are no longer a friend.
    onError: () => client.invalidateQueries({ queryKey: asksQuery.queryKey }),
  });
}

/** What friends ranked lately; undefined until it is known. Guests have no friends. */
export function useFriendActivity() {
  const { data: me } = useMe();
  const { data, isError } = useQuery({ ...friendActivityQuery, enabled: me !== undefined && !me.is_guest });
  return me?.is_guest || isError ? [] : data;
}

const keyOfAway = ({ kind, target_id, friend_id }: PutAway) => `${kind} ${target_id} ${friend_id}`;

/**
 * What I no longer want to be suggested: gone at once wherever it shows, and back as fast. `isKnown`: before, something put away could show
 * for an instant. Once it failed, everything shows.
 */
export function usePutAway(onError?: (error: Error) => void) {
  const client = useQueryClient();
  const { queryKey } = putAwayQuery;
  const { data, isFetched } = useQuery({ ...putAwayQuery, enabled: useIsSignedIn() });
  const isAway = useMemo((): IsAway => {
    const away = new Set(data?.map(keyOfAway));
    return (kind, target_id, friend_id = 0) => away.has(keyOfAway({ kind, target_id, friend_id }));
  }, [data]);
  const change = (what: PutAway, isBack: boolean) =>
    put<PutAway[]>(client, queryKey, (old = []) => [...old.filter((one) => keyOfAway(one) !== keyOfAway(what)), ...(isBack ? [] : [what])]);
  // The answer to one of several quick touches knows nothing of the next ones.
  const isLast = () => client.isMutating({ mutationKey: queryKey }) === 1;
  const { mutate } = useMutation({
    mutationKey: queryKey,
    scope: { id: "put-away" },
    mutationFn: ({ what, isBack }: { what: PutAway; isBack: boolean }) => (isBack ? api.removePutAway(what) : api.addPutAway(what)),
    onMutate: ({ what, isBack }) => change(what, isBack),
    onSuccess: async (list) => {
      if (isLast()) await put(client, queryKey, () => list);
    },
    onError: async (error, { what, isBack }) => {
      await change(what, !isBack);
      onError?.(error);
    },
    onSettled: (_list, error) => {
      if (!isLast()) return;
      if (error) void client.invalidateQueries({ queryKey });
      // What the server suggests in its place.
      for (const { queryKey } of [suggestionsQuery, similarPeopleQuery, friendActivityQuery, toRankQuery, { queryKey: HOME_TODAY }]) void client.invalidateQueries({ queryKey });
    },
  });
  return {
    isAway,
    isKnown: data !== undefined || isFetched,
    putAway: (what: PutAway) => mutate({ what, isBack: false }),
    bringBack: (what: PutAway) => mutate({ what, isBack: true }),
  };
}

/** Friend requests waiting for an answer. */
export function usePendingRequests() {
  const { data: me } = useMe();
  const { data } = useQuery({ ...friendsQuery, enabled: me !== undefined && !me.is_guest });
  return data?.received.length ?? 0;
}

const listed = (client: QueryClient, id: number) =>
  client.getQueryData(playlistsQuery.queryKey)?.find((p) => p.playlist_id === id);

/** A playlist; at once when the list has it. The list gives the same data, role included, and it ages with it. */
export function usePlaylist(id: number) {
  const client = useQueryClient();
  return useQuery({
    ...playlistQuery(id),
    initialData: () => listed(client, id),
    initialDataUpdatedAt: () => {
      const list = client.getQueryState(playlistsQuery.queryKey);
      return list?.isInvalidated ? 0 : list?.dataUpdatedAt;
    },
  });
}

/** Loads ahead what the page of a playlist shows. One without any duel may not have its tracks yet: opening it asks Deezer. */
export function prefetchPlaylist(client: QueryClient, { playlist_id: id, nb_comparisons }: Pick<Playlist, "playlist_id" | "nb_comparisons">) {
  if (nb_comparisons === 0) return;
  void client.prefetchQuery(tracksQuery(id));
  if (!listed(client, id)) void client.prefetchQuery(playlistQuery(id));
}

/** Replaces what is known by what the server has just answered. */
async function put<T>(client: QueryClient, queryKey: QueryKey, change: (old: T | undefined) => T | undefined) {
  // A reload already on its way would bring the old state back.
  await client.cancelQueries({ queryKey, exact: true });
  client.setQueryData<T>(queryKey, change);
}

/**
 * Changes a part of what is known, which stays as old as it was. If it was out of date, or being loaded again, it still
 * has to be: the answer says nothing of the rest.
 */
async function patch<T>(client: QueryClient, queryKey: QueryKey, change: (old: T) => T) {
  const before = client.getQueryState<T>(queryKey);
  if (!before) return;
  await client.cancelQueries({ queryKey, exact: true });
  client.setQueryData<T>(queryKey, (old) => old && change(old), { updatedAt: before.dataUpdatedAt });
  if (before.isInvalidated || before.fetchStatus !== "idle") void client.invalidateQueries({ queryKey, exact: true });
}

/** Without `patch`: `usePlaylistMutation` always loads the list again. */
const putInList = (client: QueryClient, change: (list: Playlist[]) => Playlist[]) =>
  put<Playlist[]>(client, playlistsQuery.queryKey, (list) => list && change(list));

/** What the answer to a mutation changes, for `usePlaylistMutation`. */
export const keep = {
  playlist: (client: QueryClient, playlist: Playlist) =>
    Promise.all([
      put(client, playlistQuery(playlist.playlist_id).queryKey, () => playlist),
      putInList(client, (list) => list.map((p) => (p.playlist_id === playlist.playlist_id ? playlist : p))),
    ]),
  withoutTrack: (client: QueryClient, playlist: Playlist, trackId: number) =>
    Promise.all([
      patch<RankedTrack[]>(client, tracksQuery(playlist.playlist_id).queryKey, (rows) => rows.filter((r) => r.track.track_id !== trackId)),
      client.invalidateQueries({ queryKey: tracksQuery(playlist.playlist_id).queryKey, predicate: ({ queryKey }) => queryKey.length > 3 }),
      client.invalidateQueries({ queryKey: historyQuery(playlist.playlist_id).queryKey }),
      keep.playlist(client, playlist),
    ]),
  newTracks: (client: QueryClient, playlist: Playlist) =>
    Promise.all([
      client.invalidateQueries({ queryKey: tracksQuery(playlist.playlist_id).queryKey }),
      client.invalidateQueries({ queryKey: historyQuery(playlist.playlist_id).queryKey }),
      keep.playlist(client, playlist),
    ]),
  /** Deleted or left. Its page is still open: asking for it again would only fail. */
  gone: (client: QueryClient, id: number) =>
    Promise.all([
      client.invalidateQueries({ queryKey: playlistQuery(id).queryKey, refetchType: "none" }),
      putInList(client, (list) => list.filter((p) => p.playlist_id !== id)),
    ]),
};

/**
 * A change to the playlists. With `onAnswer`, the page shows what the server answered without waiting for more: only
 * the list and the profiles are loaded again, behind. Without it, everything is. Those of one `scope` run one after the
 * other, so that their answers cannot cross.
 */
export function usePlaylistMutation<TVariables, TData>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  onAnswer?: (client: QueryClient, data: TData, variables: TVariables) => Promise<unknown>,
  scope?: string,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    scope: scope === undefined ? undefined : { id: scope },
    onSuccess: async (data, variables) => {
      void client.invalidateQueries({ queryKey: ["profile"] });
      void client.invalidateQueries({ queryKey: finalQuery.queryKey });
      if (!onAnswer) return client.invalidateQueries({ queryKey: ["playlists"] });
      await onAnswer(client, data, variables);
      void client.invalidateQueries({ queryKey: toRankQuery.queryKey });
      void client.invalidateQueries({ queryKey: playlistsQuery.queryKey, exact: true });
    },
  });
}

/** What someone is to me, read in my lists. */
export function relationIn({ friends, received, sent }: Friends, id: number): Profile["relation"] {
  const has = (people: Friends["friends"]) => people.some((p) => p.user_id === id);
  return has(friends) ? "friends" : has(received) ? "received" : has(sent) ? "sent" : "none";
}

/** A change of what others see of me: every list of people may show it. */
export function useProfileMutation<TVariables = void>(mutationFn: (variables: TVariables) => Promise<User>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (me) => {
      client.setQueryData(meQuery.queryKey, me);
      void client.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] === "profile" || queryKey[0] === "playlists" || queryKey[0] === "friends" });
    },
  });
}

/** Not joining: what is left of the invitations. */
export function usePutGroupInviteAway() {
  const client = useQueryClient();
  return useMutation({ mutationFn: (code: string) => api.putGroupInviteAway(code), onSuccess: (left) => put(client, groupInvitesQuery.queryKey, () => left) });
}

/** A change of a group: who is in it, its name, what it ranks, or the group itself. Null: I am no longer in it, or it ended. */
export function useGroupMutation<TVariables = void>(mutationFn: (variables: TVariables) => Promise<GroupPage | null>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (group) => {
      if (group) client.setQueryData(groupQuery(group.code).queryKey, group);
      void client.invalidateQueries({ queryKey: ["groups"], predicate: ({ queryKey }) => queryKey[2] !== group?.code || queryKey[1] !== "page" });
      void client.invalidateQueries({ queryKey: ["profile"] });
    },
  });
}

/** Someone goes to Deezer to listen. Never in the way: at worst, it is not counted. */
export function goesToDeezer(kind: DeezerKind) {
  if (session.get() !== null) api.openedDeezer(kind).catch(() => {});
}

/** A change among friends: each one answers with the new lists. */
export function useFriendsMutation<TVariables>(mutationFn: (variables: TVariables) => Promise<Friends>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (friends) => {
      client.setQueryData(friendsQuery.queryKey, friends);
      // At once, or the button would offer the same thing again until the profile is reloaded.
      client.setQueriesData<Profile | HiddenProfile | ProfilePlaylist[] | Comparison | null>({ queryKey: ["profile"] }, (old) =>
        old && "relation" in old && old.relation !== "self" ? { ...old, relation: relationIn(friends, old.user.user_id) } : old,
      );
      void client.invalidateQueries({ queryKey: ["suggestions"] });
      void client.invalidateQueries({ queryKey: toRankQuery.queryKey });
      void client.invalidateQueries({ queryKey: ["similar-people"] });
      void client.invalidateQueries({ queryKey: HOME_TODAY });
      void client.invalidateQueries({ queryKey: ["friend-rankings"] });
      void client.invalidateQueries({ queryKey: ["together"] });
      void client.invalidateQueries({ queryKey: asksQuery.queryKey });
      void client.invalidateQueries({ queryKey: groupInvitesQuery.queryKey });
      void client.invalidateQueries({ queryKey: friendActivityQuery.queryKey });
      void client.invalidateQueries({ queryKey: friendTastesQuery.queryKey });
      void client.invalidateQueries({ queryKey: ["albums"], predicate: ({ queryKey }) => queryKey[1] !== "deezer" });
      void client.invalidateQueries({ queryKey: ["profile"] });
    },
  });
}
