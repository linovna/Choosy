import { keepPreviousData, MutationCache, QueryClient, queryOptions, useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { api, ApiError, session, type DeezerKind, type GroupPage, type AdminDays, type AdminFigureName, type Friends, type Playlist, type Profile, type User } from "./api";
import { ownDay } from "./daily";
import { t } from "./i18n";
import { idsOf, isTired, useHomeMemory } from "./home-memory";

/**
 * `say`: how the app says that a small change failed: changes.ts.
 * `gcTime`: how long what no page shows is kept. By default, longer than a long run of duels, which no list outlives on
 * screen: back from it, the lists are there at once.
 */
export function createQueryClient(say: (words: string) => void, gcTime = 60 * 60_000) {
  return new QueryClient({
    mutationCache: new MutationCache({ onError: ({ message }, _change, _before, { meta }) => meta?.saysFailure && say(t("Not saved. {why}", { why: message })) }),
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
export const artistQuery = (name: string) => queryOptions({ queryKey: ["artist", name], queryFn: () => api.albumsOfArtist(name), staleTime: 60 * 60_000, retry: false });
/**
 * Without one, it is only asked for after `meQuery` says there is. Soon old: one leaves to make a playlist public on Deezer, and it is asked again on the
 * way back. Not at once either: it was read when the profile was chosen, and each time takes several requests to Deezer.
 */
export const deezerProfileQuery = queryOptions({ queryKey: ["deezer-profile"], queryFn: () => api.deezerProfile(), staleTime: 10_000, retry: false });
/** Under the playlists, which any duel and any import put out of date: both change what to rank next. */
export const toRankQuery = queryOptions({ queryKey: ["playlists", "to-rank"], queryFn: () => api.toRank() });
/** Another artist each day: no need to ask again before. */
/** Under its day, that of the server: what was chosen the day before never shows first. */
export const homeTodayQuery = (day = new Date().toISOString().slice(0, 10)) => queryOptions({ queryKey: [...HOME_TODAY, day], queryFn: () => api.homeToday() });
export const DAILY = ["daily"] as const;
/** Under its day: at midnight, another one begins. */
export const dailyQuery = (day = ownDay()) => queryOptions({ queryKey: [...DAILY, day], queryFn: () => api.daily(day) });
export const weeksQuery = queryOptions({ queryKey: ["weeks"], queryFn: () => api.weeks(), staleTime: 60 * 60_000 });
export const moreFromArtistQuery = queryOptions({ queryKey: ["more-from-artist"], queryFn: () => api.moreFromArtist(), staleTime: 60 * 60_000, retry: false });
export const albumQuery = (id: number) => queryOptions({ queryKey: ["albums", id], queryFn: () => api.album(id) });
/** A playlist that I do not rank. It may have to come from Deezer: not at each visit. */
export const songsInOrderQuery = (deezerId: number) => queryOptions({ queryKey: ["songs-in-order", deezerId], queryFn: () => api.songsInOrder(deezerId), staleTime: 60 * 60_000 });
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

/** What friends ranked lately; undefined until it is known. Guests have no friends. */
export function useFriendActivity() {
  const { data: me } = useMe();
  const { data, isError } = useQuery({ ...friendActivityQuery, enabled: me !== undefined && !me.is_guest });
  return me?.is_guest || isError ? [] : data;
}

/** Friend requests waiting for an answer. */
export function usePendingRequests() {
  const { data: me } = useMe();
  const { data } = useQuery({ ...friendsQuery, enabled: me !== undefined && !me.is_guest });
  return data?.received.length ?? 0;
}

/** One of my playlists, as the list gives it. */
export const listed = (client: QueryClient, id: number) =>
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
export async function put<T>(client: QueryClient, queryKey: QueryKey, change: (old: T | undefined) => T | undefined) {
  // A reload already on its way would bring the old state back.
  await client.cancelQueries({ queryKey, exact: true });
  client.setQueryData<T>(queryKey, change);
}

/** `usePlaylistMutation` always loads the list again. */
const putInList = (client: QueryClient, change: (list: Playlist[]) => Playlist[]) =>
  put<Playlist[]>(client, playlistsQuery.queryKey, (list) => list && change(list));

/** What the answer to a mutation changes, for `usePlaylistMutation`. */
export const keep = {
  playlist: (client: QueryClient, playlist: Playlist) =>
    Promise.all([
      put(client, playlistQuery(playlist.playlist_id).queryKey, () => playlist),
      putInList(client, (list) => list.map((p) => (p.playlist_id === playlist.playlist_id ? playlist : p))),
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
  /** Deleted for everyone: any page may have shown it, and is asked again when it is next seen. */
  goneForAll: (client: QueryClient, { kind, deezer_id }: Pick<Playlist, "kind" | "deezer_id">) =>
    Promise.all([
      client.invalidateQueries({ refetchType: "none" }),
      putInList(client, (list) => list.filter((p) => p.kind !== kind || p.deezer_id !== deezer_id)),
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

/** A change of my account that waits for the server, which may refuse it. Every list of people may show it. */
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

/** A change of a group that waits for the server: its name, being in it, or the group itself. Null: I am no longer in it, or it ended. */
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
