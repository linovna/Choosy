import type { FriendActivity, FriendTaste, InviteAsks, Person, Playlist, ProfilePlaylist, PutAway, RecordName } from "./api";
import { compareNames, formatMonth, normalize, tn } from "./format";
import { phrase, t, type Phrase } from "./i18n";
import { further, PODIUM_FROM, recordOf } from "./ranking";
import { goalOf, metalOf, recordTitle } from "./record-names";

export interface Friend extends Person {
  /** Missing until it is known. */
  taste?: FriendTaste;
}

const RAREST_FIRST: RecordName[] = ["diamond", "platinum", "gold"];
const WEEK = 7 * 86_400_000;
/** Under it, what divides us says more than what we both love. */
const HARDLY = 0.5;

/** Nothing compares us yet, and that is normal: we have been friends for less than a week. */
export const isNewFriend = ({ taste }: Friend, now = Date.now()) =>
  taste !== undefined && taste.compatibility === null && now - new Date(taste.friends_since).getTime() < WEEK;

/** Those whose name starts with what is typed, accents and capitals aside. */
export const calledLike = <T extends Pick<Person, "username">>(people: T[], typed: string) => people.filter(({ username }) => normalize(username).startsWith(normalize(typed.trim())));

/** What there is to say of a friend, the most telling first, each of its own kind. */
function sayings(friend: Friend, now?: number): [kind: string, words: string][] {
  const { taste } = friend;
  if (!taste) return [];
  if (isNewFriend(friend, now)) return [["new", t("New friend")]];
  const best = RAREST_FIRST.find((name) => taste.records[name] > 0);
  const love: [string, string] | null = taste.both_love ? ["love", t("You both love {title}", { title: taste.both_love })] : null;
  const divides: [string, string] | null = taste.divides ? ["divides", t("You disagree on {title}", { title: taste.divides })] : null;
  const record: [string, string] | null = best && taste.best_record ? ["record", t("A {metal} on {title}", { metal: metalOf(best), title: taste.best_record })] : null;
  const isClose = (taste.compatibility ?? 1) >= HARDLY;
  const told = (isClose ? [love, record, divides] : [divides, record, love]).filter((x) => x !== null);
  if (taste.nb_in_common === 0) return [...told, ["nothing", t("Rank something in common")]];
  return told.length > 0 ? told : [["common", inCommon(taste)]];
}

const inCommon = (taste: FriendTaste) => (taste.nb_in_common > 0 ? tn(taste.nb_in_common, "{n} ranking in common", "{n} rankings in common") : t("Rank something in common"));
const recordsOf = (taste: FriendTaste) =>
  RAREST_FIRST.filter((name) => taste.records[name] > 0)
    .map((name) => t("{n} {metal}", { n: taste.records[name], metal: metalOf(name) }))
    .join(", ") || t("No record yet");

/** The line under each name: two that follow each other are of the same kind only when there is nothing else to say. */
export function friendLines(friends: Friend[], now?: number): string[] {
  let above = "";
  return friends.map((friend) => {
    const all = sayings(friend, now);
    const [kind, words] = all.find(([kind]) => kind !== above) ?? all[0] ?? ["", ""];
    above = kind;
    return words;
  });
}

const worth = ({ taste }: Friend) => (taste ? RAREST_FIRST.reduce((sum, name) => sum * 1000 + taste.records[name], 0) : 0);
const closeness = ({ taste }: Friend, without: number) => taste?.compatibility ?? without;
const since = ({ taste }: Friend) => (taste ? new Date(taste.friends_since).getTime() : 0);

interface FriendOrder {
  label: Phrase;
  compare: (a: Friend, b: Friend) => number;
  /** What the order looks at. Without it, the most telling thing about each. */
  tells?: (taste: FriendTaste) => string;
}

export const FRIEND_ORDERS = {
  closest: { label: phrase("Closest taste"), compare: (a, b) => closeness(b, -1) - closeness(a, -1) },
  different: { label: phrase("Most different"), compare: (a, b) => closeness(a, 2) - closeness(b, 2) },
  common: { label: phrase("Most music in common"), compare: (a, b) => (b.taste?.nb_in_common ?? 0) - (a.taste?.nb_in_common ?? 0), tells: inCommon },
  records: { label: phrase("Best records"), compare: (a, b) => worth(b) - worth(a), tells: recordsOf },
  newest: { label: phrase("Newest friends"), compare: (a, b) => since(b) - since(a), tells: ({ friends_since }) => t("Friends since {month}", { month: formatMonth(friends_since) }) },
  name: { label: phrase("Name"), compare: () => 0 },
} satisfies Record<string, FriendOrder>;

export type FriendOrderName = keyof typeof FRIEND_ORDERS;

/** In an order, with what is said of each. By name when it ties; those who are new come first where the taste orders, the newest before. */
export function inOrder(friends: Friend[], name: FriendOrderName, now?: number): { friend: Friend; line: string }[] {
  const { compare, tells }: FriendOrder = FRIEND_ORDERS[name];
  const first = (friend: Friend) => Number(name === "closest" && isNewFriend(friend, now));
  const sorted = [...friends].sort((a, b) => first(b) - first(a) || first(a) * (since(b) - since(a)) || compare(a, b) || compareNames(a.username, b.username));
  const lines = tells ? sorted.map(({ taste }) => (taste ? tells(taste) : "")) : friendLines(sorted, now);
  return sorted.map((friend, i) => ({ friend, line: lines[i]! }));
}

/** Two people who answer at random agree at a half: below, the figure is no news. */
const ALIKE = 0.6;

/** What a friend just ranked and I rank too: how much we agree on it, when it is worth saying. */
export const alikeOn = ({ compatibility }: Pick<FriendActivity, "compatibility">): string | undefined =>
  compatibility !== null && compatibility >= ALIKE ? t("{n}% alike on it", { n: Math.round(compatibility * 100) }) : undefined;

/** Whether I no longer want this to be suggested. `friendId`: to that friend, rather than to me. */
export type IsAway = (kind: PutAway["kind"], targetId: number, friendId?: number) => boolean;
const nothingAway: IsAway = () => false;

/** Something of theirs to rank too: the furthest they went on what I have not begun. */
export function musicToTry<T extends ProfilePlaylist>(theirs: T[], mine: Playlist[], isAway = nothingAway): T | undefined {
  const begun = new Set(mine.filter((p) => p.nb_comparisons > 0).map((p) => `${p.kind} ${p.deezer_id}`));
  return theirs.filter((p) => p.placement_progress >= PODIUM_FROM && !begun.has(`${p.kind} ${p.deezer_id}`) && !isAway(p.kind, p.deezer_id)).sort(further)[0];
}

/** Over what we could both rank. `score`: how alike we are; null until something compares us. */
export function exchangeTitle(score: number | null): string {
  if (score === null) return t("Get to know each other");
  return score >= HARDLY ? t("Made for you both") : t("Change each other’s mind");
}

/** Why it is offered, on one line beside its cover: what they won on it, or what I did. */
export function exchangeReason(ranking: Parameters<typeof recordOf>[0], isMine: boolean): string {
  const { record } = recordOf(ranking);
  if (!record) return isMine ? t("You ranked it") : t("They ranked it");
  return isMine ? t("Your {metal} record", { metal: goalOf(record) }) : recordTitle(record);
}

/** What to ask a friend for: the album I ranked best among those they do not rank, or the one I already asked them for. `theirs`: what they show me. */
export function albumToAsk(friend: Person, theirs: Pick<ProfilePlaylist, "kind" | "deezer_id">[], mine: Playlist[], sent: InviteAsks["sent"], isAway = nothingAway): Playlist | undefined {
  const ranked = new Set(theirs.filter((p) => p.kind === "album").map((p) => p.deezer_id));
  const asked = new Set(sent.filter((a) => a.user_id === friend.user_id).map((a) => a.playlist_id));
  const albums = mine.filter((p) => p.kind === "album" && p.role === "owner" && p.placement_progress >= PODIUM_FROM && !ranked.has(p.deezer_id) && !isAway("album", p.deezer_id, friend.user_id)).sort(further);
  return albums.find((p) => asked.has(p.playlist_id)) ?? albums[0];
}
