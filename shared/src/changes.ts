/**
 * The small changes: they show at once, the server is told behind, and what it refuses is put back and said. What only the server can decide (an account, a
 * password, an import, joining a group) waits for it instead: `queries.ts`.
 */
import { useMutation, useQuery, useQueryClient, type MutationOptions, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { useMemo } from "react";
import { api, ApiError, type Friends, type GroupInvited, type GroupPage, type InviteAsks, type Member, type Person, type Playlist, type Profile, type PutAway, type RankedTrack, type User } from "./api";
import type { IsAway } from "./friends";
import {
  asksQuery, blockedQuery, finalQuery, friendActivityQuery, friendsQuery, friendTastesQuery, groupInvitesQuery, groupQuery, groupsProposedQuery, historyQuery, HOME_TODAY, keep, listed, meQuery,
  playlistQuery, playlistsQuery, put, putAwayQuery, relationIn, similarPeopleQuery, suggestionsQuery, toRankQuery, tracksQuery, useIsSignedIn,
} from "./queries";
import type { ToPropose } from "./to-propose";

interface Instant<TState, TVariables> {
  /** Changes of one family are sent one after the other, and each one answers with the whole state. */
  family: QueryKey;
  /** What is known. Undefined: nothing shows before the answer. */
  read: (client: QueryClient) => TState | undefined;
  /** What the server will answer, as far as one can tell. */
  guess: (known: TState, change: TVariables) => TState;
  /** `sure`: what the server knew before this change, when it does not answer with the state itself. */
  send: (change: TVariables, sure: TState | undefined) => Promise<TState>;
  /** Puts a state wherever it shows: the guess, then the answer, or what there was. */
  show: (client: QueryClient, state: TState) => Promise<unknown>;
  /** Where it is kept, asked again when a change failed: what is known may be wrong. */
  kept: QueryKey;
  /** Once nothing is on its way any more: what else depends on it. */
  after?: (client: QueryClient) => void;
  onError?: () => void;
  /** Sent again by itself when the network fails: only if twice does the same as once. */
  isSafeTwice?: boolean;
}

/** What the server is sure to know, while the changes of a family are on their way. */
const sure = new WeakMap<QueryClient, Map<string, unknown>>();
const sureOf = (client: QueryClient) => sure.get(client) ?? sure.set(client, new Map<string, unknown>()).get(client)!;

/** Its failure is said by `createQueryClient`, wherever one is by then: the page that asked may be closed. */
export function instant<TState, TVariables>(client: QueryClient, { family, read, guess, send, show, kept, after, onError, isSafeTwice = false }: Instant<TState, TVariables>): MutationOptions<TState, Error, TVariables> {
  const id = family.join(" ");
  const mutationKey = ["instant", ...family];
  // The answer to one of several quick touches knows nothing of the next ones.
  const isAlone = () => client.isMutating({ mutationKey, exact: true }) === 1;
  return {
    mutationKey,
    scope: { id },
    meta: { saysFailure: true },
    retry: (count, error) => isSafeTwice && count < 2 && error instanceof ApiError && error.status === 0,
    mutationFn: (change: TVariables) => send(change, sureOf(client).get(id) as TState | undefined),
    onMutate: async (change) => {
      const known = read(client);
      if (isAlone()) sureOf(client).set(id, known);
      if (known !== undefined) await show(client, guess(known, change));
    },
    onSuccess: async (state) => {
      sureOf(client).set(id, state);
      if (isAlone()) await show(client, state);
    },
    onError: async () => {
      onError?.();
      const before = sureOf(client).get(id) as TState | undefined;
      if (isAlone() && before !== undefined) await show(client, before);
    },
    onSettled: (_state, error) => {
      if (!isAlone()) return;
      sureOf(client).delete(id);
      if (error) void client.invalidateQueries({ queryKey: kept });
      after?.(client);
    },
  };
}

const useInstant = <TState, TVariables>(change: Instant<TState, TVariables>) => useMutation(instant(useQueryClient(), change)).mutate;

const outdate = (client: QueryClient, ...keys: QueryKey[]) => keys.forEach((queryKey) => void client.invalidateQueries({ queryKey }));

// --- me ---

/** `open_hours`: everyone sees my page for that long; 0 closes it now. */
type MyChange = Partial<Pick<User, "avatar_design" | "record_skin" | "eyes_skin" | "visibility" | "is_suggested">> & { open_hours?: number };

function changed(me: User, { open_hours, ...change }: MyChange): User {
  const open_until = open_hours ? new Date(Date.now() + open_hours * 3_600_000).toISOString() : open_hours === 0 || change.visibility ? null : me.open_until;
  return { ...me, ...change, open_until };
}

function send({ avatar_design, record_skin, eyes_skin, ...rest }: MyChange) {
  if (avatar_design) return api.chooseAvatar(avatar_design);
  const skin = record_skin ?? eyes_skin;
  return skin ? api.chooseSkin(skin) : api.updateMe(rest);
}

async function showMe(client: QueryClient, me: User) {
  await put(client, meQuery.queryKey, () => me);
  const { user_id, code, username, avatar_design, record_skin } = me;
  client.setQueriesData<Profile>({ queryKey: ["profile", code], exact: true }, (old) => old && "user" in old ? { ...old, user: { user_id, code, username, avatar_design, record_skin } } : old);
}

/** What I look like and who sees me. One thing at a time. */
export function useMyChange() {
  return useInstant<User, MyChange>({
    family: ["me"],
    read: (client) => client.getQueryData(meQuery.queryKey),
    guess: changed,
    send,
    show: showMe,
    kept: meQuery.queryKey,
    // Every list of people may show it.
    after: (client) => outdate(client, ["profile"], ["playlists"], ["friends"]),
    isSafeTwice: true,
  });
}

// --- my rankings ---

const afterRanking = (client: QueryClient) => {
  outdate(client, ["profile"], finalQuery.queryKey, toRankQuery.queryKey, HOME_TODAY);
  void client.invalidateQueries({ queryKey: playlistsQuery.queryKey, exact: true });
};

const known = (client: QueryClient, id: number) => client.getQueryData(playlistQuery(id).queryKey) ?? listed(client, id);

/** Whether others see one of my rankings, whether it is archived, and what its record wears. */
export function useRankingChange(id: number) {
  return useInstant<Playlist, Partial<Pick<Playlist, "is_hidden" | "is_archived" | "record_skin">>>({
    family: ["ranking", id],
    read: (client) => known(client, id),
    guess: (playlist, change) => ({ ...playlist, ...change }),
    send: (change) => api.updatePlaylist(id, change),
    show: keep.playlist,
    kept: playlistQuery(id).queryKey,
    after: afterRanking,
    isSafeTwice: true,
  });
}

/** Takes a song out of one of my rankings. */
export function useRemoveSong(id: number) {
  const without = (rows: RankedTrack[] | undefined, trackId: number) => rows?.filter((row) => row.track.track_id !== trackId);
  return useInstant<{ playlist?: Playlist; rows?: RankedTrack[] }, number>({
    family: ["ranking", id, "songs"],
    read: (client) => ({ playlist: known(client, id), rows: client.getQueryData(tracksQuery(id).queryKey) }),
    guess: ({ playlist, rows }, trackId) => ({ playlist, rows: without(rows, trackId) }),
    send: async (trackId, sure) => ({ playlist: await api.removeTrack(id, trackId), rows: without(sure?.rows, trackId) }),
    show: async (client, { playlist, rows }) => {
      if (rows) await put(client, tracksQuery(id).queryKey, () => rows);
      if (playlist) await keep.playlist(client, playlist);
    },
    kept: playlistQuery(id).queryKey,
    after: (client) => {
      outdate(client, tracksQuery(id).queryKey, historyQuery(id).queryKey);
      afterRanking(client);
    },
  });
}

// --- friends ---

/** With what I am to those whose profile is known, or its button would offer the same thing again. */
async function showFriends(client: QueryClient, friends: Friends) {
  await put(client, friendsQuery.queryKey, () => friends);
  client.setQueriesData<object | null>({ queryKey: ["profile"] }, (old) => {
    if (!old || !("relation" in old) || !("user" in old) || old.relation === "self") return old;
    return { ...old, relation: relationIn(friends, (old.user as Person).user_id) };
  });
}

interface FriendChange {
  person: Person;
  /** `remove`: ends a friendship, declines a request or takes one back. */
  to: "ask" | "accept" | "remove";
}

function befriend({ friends, received, sent }: Friends, { person, to }: FriendChange): Friends {
  const others = (people: Person[]) => people.filter((p) => p.user_id !== person.user_id);
  const isFriend = to === "accept" || (to === "ask" && received.some((p) => p.user_id === person.user_id));
  return {
    friends: isFriend ? [...others(friends), person].sort((a, b) => a.username.localeCompare(b.username)) : others(friends),
    received: others(received),
    sent: to === "ask" && !isFriend ? [person, ...others(sent)] : others(sent),
  };
}

export function useFriendship() {
  const change = useInstant<Friends, FriendChange>({
    family: ["friends"],
    read: (client) => client.getQueryData(friendsQuery.queryKey),
    guess: befriend,
    send: ({ person, to }) => (to === "ask" ? api.addFriend(person.code) : to === "accept" ? api.acceptFriend(person.user_id) : api.removeFriend(person.user_id)),
    show: showFriends,
    kept: friendsQuery.queryKey,
    after: (client) => {
      outdate(
        client, suggestionsQuery.queryKey, toRankQuery.queryKey, similarPeopleQuery.queryKey, HOME_TODAY, ["friend-rankings"], ["together"], asksQuery.queryKey,
        groupInvitesQuery.queryKey, friendActivityQuery.queryKey, friendTastesQuery.queryKey, ["profile"],
      );
      void client.invalidateQueries({ queryKey: ["albums"], predicate: ({ queryKey }) => queryKey[1] !== "deezer" });
    },
  });
  const to = (to: FriendChange["to"]) => (person: Person) => change({ person, to });
  return { ask: to("ask"), accept: to("accept"), remove: to("remove") };
}

/** Everything may show them again. */
export function useUnblock() {
  return useInstant<Person[], number>({
    family: ["blocked"],
    read: (client) => client.getQueryData(blockedQuery.queryKey),
    guess: (people, userId) => people.filter((p) => p.user_id !== userId),
    send: async (userId, sure = []) => {
      await api.unblock(userId);
      return sure.filter((p) => p.user_id !== userId);
    },
    show: (client, people) => put(client, blockedQuery.queryKey, () => people),
    kept: blockedQuery.queryKey,
    after: (client) => void client.invalidateQueries(),
  });
}

// --- what friends ask each other ---

type AskChange = { ask: Person[]; id: number } | { takeBack: Person; id: number } | { putAway: string };

function answerAsks({ received, sent }: InviteAsks, change: AskChange): InviteAsks {
  if ("putAway" in change) return { received: received.filter((ask) => ask.token !== change.putAway), sent };
  const { id } = change;
  const others = (people: Person[]) => sent.filter((ask) => ask.playlist_id !== id || !people.some((p) => p.user_id === ask.user_id));
  if ("takeBack" in change) return { received, sent: others([change.takeBack]) };
  return { received, sent: [...change.ask.map(({ user_id }) => ({ user_id, playlist_id: id })), ...others(change.ask)] };
}

async function sendAsk(change: AskChange) {
  if ("putAway" in change) return api.putAskAway(change.putAway);
  if ("takeBack" in change) return api.takeBackAsk(change.id, change.takeBack.user_id);
  // One after the other: each answers with the whole list.
  let all: InviteAsks | undefined;
  for (const { user_id } of change.ask) all = await api.askToRank(change.id, user_id);
  return all!;
}

/** Asking friends to rank `id`, one of my rankings, and putting away what they ask me: they are not told. */
export function useAskChange(id = 0) {
  const change = useInstant<InviteAsks, AskChange>({
    family: ["asks"],
    read: (client) => client.getQueryData(asksQuery.queryKey),
    guess: answerAsks,
    send: sendAsk,
    show: (client, asks) => put(client, asksQuery.queryKey, () => asks),
    // When it fails, it may be that they ranked it since, or are no longer a friend.
    kept: asksQuery.queryKey,
  });
  return { ask: (people: Person[]) => change({ ask: people, id }), takeBack: (person: Person) => change({ takeBack: person, id }), putAway: (token: string) => change({ putAway: token }) };
}

// --- groups ---

const isSame = (one: { kind: string; deezer_id: number }) => (other: { kind: string; deezer_id: number }) => one.kind === other.kind && one.deezer_id === other.deezer_id;

type GroupChange =
  | { invite: Person[] }
  | { takeBack: number }
  | { remove: number }
  | { member: Member; isManager: boolean; isMe: boolean }
  | { propose: ToPropose; by: Person | null }
  | { withdraw: Pick<Playlist, "kind" | "deezer_id"> };

function changeGroup(group: GroupPage, change: GroupChange): GroupPage {
  const { waiting, members, proposed } = group;
  if ("invite" in change) return { ...group, waiting: [...waiting, ...change.invite.map((p) => ({ ...p, is_declined: false }))] };
  if ("takeBack" in change) return { ...group, waiting: waiting.filter((p) => p.user_id !== change.takeBack) };
  if ("remove" in change) return { ...group, nb_people: group.nb_people - 1, is_full: false, members: members.filter((p) => p.user_id !== change.remove) };
  if ("withdraw" in change) return { ...group, proposed: proposed.filter((music) => !isSame(change.withdraw)(music)) };
  if ("propose" in change) {
    const { title, artist, picture_med, kind, deezer_id, music } = change.propose;
    const isMine = "playlist_id" in music;
    return { ...group, proposed: [{ kind, deezer_id, title, artist, picture_med, picture_big: null, by: change.by, nb_people: isMine ? 1 : 0, is_ranked: isMine, can_remove: true }, ...proposed] };
  }
  const { member, isManager, isMe } = change;
  return {
    ...group,
    role: isMe ? (isManager ? "manager" : "member") : group.role,
    members: members.map((p) => (p.user_id === member.user_id ? { ...p, is_manager: isManager } : p)),
  };
}

function sendToGroup(code: string, change: GroupChange) {
  if ("invite" in change) return api.inviteToGroup(code, change.invite.map((p) => p.user_id));
  if ("takeBack" in change) return api.takeBackGroupInvite(code, change.takeBack);
  if ("remove" in change) return api.removeMember(code, change.remove);
  if ("withdraw" in change) return api.withdrawFromGroup(code, change.withdraw.kind, change.withdraw.deezer_id);
  if ("propose" in change) return api.proposeToGroup(code, change.propose.music);
  return api.setManager(code, change.member.user_id, change.isManager);
}

/** Who is in a group, and what it is to rank. */
export function useGroupChange(code: string) {
  return useInstant<GroupPage, GroupChange>({
    family: ["group", code],
    read: (client) => client.getQueryData(groupQuery(code).queryKey),
    guess: changeGroup,
    send: (change) => sendToGroup(code, change),
    show: (client, group) => put(client, groupQuery(code).queryKey, () => group),
    kept: groupQuery(code).queryKey,
    after: (client) => {
      void client.invalidateQueries({ queryKey: ["groups"], predicate: ({ queryKey }) => queryKey[1] !== "page" || queryKey[2] !== code });
      outdate(client, ["profile"]);
    },
  });
}

/** Proposes one of my rankings to groups of mine: what is known is the codes of those that have it. */
export function useProposeTo({ playlist_id, kind, deezer_id }: Pick<Playlist, "playlist_id" | "kind" | "deezer_id">) {
  const { queryKey } = groupsProposedQuery(kind, deezer_id);
  return useInstant<string[], string>({
    family: ["proposed", kind, deezer_id],
    read: (client) => client.getQueryData(queryKey),
    guess: (codes, code) => [...codes, code],
    send: async (code, sure = []) => {
      await api.proposeToGroup(code, { playlist_id });
      return [...sure, code];
    },
    show: (client, codes) => put(client, queryKey, () => codes),
    kept: queryKey,
    after: (client) => outdate(client, ["groups"], ["profile"]),
  });
}

/** Not joining a group I am invited to. */
export function usePutGroupInviteAway() {
  return useInstant<GroupInvited[], string>({
    family: ["group-invites"],
    read: (client) => client.getQueryData(groupInvitesQuery.queryKey),
    guess: (invites, code) => invites.filter(({ group }) => group.code !== code),
    send: (code) => api.putGroupInviteAway(code),
    show: (client, invites) => put(client, groupInvitesQuery.queryKey, () => invites),
    kept: groupInvitesQuery.queryKey,
  });
}

// --- suggestions ---

const keyOfAway = ({ kind, target_id, friend_id }: PutAway) => `${kind} ${target_id} ${friend_id}`;

/**
 * What I no longer want to be suggested: gone at once wherever it shows, and back as fast. `isKnown`: before, something put away could show
 * for an instant. Once it failed, everything shows.
 */
export function usePutAway(onError?: () => void) {
  const { queryKey } = putAwayQuery;
  const { data, isFetched } = useQuery({ ...putAwayQuery, enabled: useIsSignedIn() });
  const isAway = useMemo((): IsAway => {
    const away = new Set(data?.map(keyOfAway));
    return (kind, target_id, friend_id = 0) => away.has(keyOfAway({ kind, target_id, friend_id }));
  }, [data]);
  const change = useInstant<PutAway[], { what: PutAway; isBack: boolean }>({
    family: ["put-away"],
    read: (client) => client.getQueryData(queryKey) ?? [],
    guess: (list, { what, isBack }) => [...list.filter((one) => keyOfAway(one) !== keyOfAway(what)), ...(isBack ? [] : [what])],
    send: ({ what, isBack }) => (isBack ? api.removePutAway(what) : api.addPutAway(what)),
    show: (client, list) => put(client, queryKey, () => list),
    kept: queryKey,
    // With what the server suggests in its place.
    after: (client) => outdate(client, suggestionsQuery.queryKey, similarPeopleQuery.queryKey, friendActivityQuery.queryKey, toRankQuery.queryKey, HOME_TODAY),
    onError,
    isSafeTwice: true,
  });
  return {
    isAway,
    isKnown: data !== undefined || isFetched,
    putAway: (what: PutAway) => change({ what, isBack: false }),
    bringBack: (what: PutAway) => change({ what, isBack: true }),
  };
}
