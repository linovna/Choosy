import type { FriendTaste, InviteAsks, Person, Playlist, ProfilePlaylist, RecordName } from "./api";
import { compareNames, formatMonth, plural } from "./format";
import { further, PODIUM_FROM } from "./ranking";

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

/** What there is to say of a friend, the most telling first, each of its own kind. */
function sayings(friend: Friend, now?: number): [kind: string, words: string][] {
  const { taste } = friend;
  if (!taste) return [];
  if (isNewFriend(friend, now)) return [["new", "New friend"]];
  const best = RAREST_FIRST.find((name) => taste.records[name] > 0);
  const love: [string, string] | null = taste.both_love ? ["love", `You both love ${taste.both_love}`] : null;
  const divides: [string, string] | null = taste.divides ? ["divides", `You disagree on ${taste.divides}`] : null;
  const record: [string, string] | null = best && taste.best_record ? ["record", `A ${best} on ${taste.best_record}`] : null;
  const isClose = (taste.compatibility ?? 1) >= HARDLY;
  const told = (isClose ? [love, record, divides] : [divides, record, love]).filter((x) => x !== null);
  if (taste.nb_in_common === 0) return [...told, ["nothing", "Rank something in common"]];
  return told.length > 0 ? told : [["common", inCommon(taste)]];
}

const inCommon = (taste: FriendTaste) => (taste.nb_in_common > 0 ? `${plural(taste.nb_in_common, "ranking")} in common` : "Rank something in common");
const recordsOf = (taste: FriendTaste) =>
  RAREST_FIRST.filter((name) => taste.records[name] > 0)
    .map((name) => `${taste.records[name]} ${name}`)
    .join(", ") || "No record yet";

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
  label: string;
  compare: (a: Friend, b: Friend) => number;
  /** What the order looks at. Without it, the most telling thing about each. */
  tells?: (taste: FriendTaste) => string;
}

export const FRIEND_ORDERS = {
  closest: { label: "Closest taste", compare: (a, b) => closeness(b, -1) - closeness(a, -1) },
  different: { label: "Most different", compare: (a, b) => closeness(a, 2) - closeness(b, 2) },
  common: { label: "Most music in common", compare: (a, b) => (b.taste?.nb_in_common ?? 0) - (a.taste?.nb_in_common ?? 0), tells: inCommon },
  records: { label: "Best records", compare: (a, b) => worth(b) - worth(a), tells: recordsOf },
  newest: { label: "Newest friends", compare: (a, b) => since(b) - since(a), tells: ({ friends_since }) => `Friends since ${formatMonth(friends_since)}` },
  name: { label: "Name", compare: () => 0 },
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

/** Something of theirs to rank too: the furthest they went on what I have not begun. */
export function musicToTry<T extends ProfilePlaylist>(theirs: T[], mine: Playlist[]): T | undefined {
  const begun = new Set(mine.filter((p) => p.nb_comparisons > 0).map((p) => `${p.kind} ${p.deezer_id}`));
  return theirs.filter((p) => p.placement_progress >= PODIUM_FROM && !begun.has(`${p.kind} ${p.deezer_id}`)).sort(further)[0];
}

/** Over what we could both rank. `score`: how alike we are; null until something compares us. */
export function exchangeTitle(score: number | null): string {
  if (score === null) return "Do you hear the same thing?";
  return score >= HARDLY ? "Your next love in common?" : "Your next disagreement?";
}

/** What to ask a friend for: the album I ranked best among those they do not rank, or the one I already asked them for. `theirs`: what they show me. */
export function albumToAsk(friend: Person, theirs: Pick<ProfilePlaylist, "kind" | "deezer_id">[], mine: Playlist[], sent: InviteAsks["sent"]): Playlist | undefined {
  const ranked = new Set(theirs.filter((p) => p.kind === "album").map((p) => p.deezer_id));
  const asked = new Set(sent.filter((a) => a.user_id === friend.user_id).map((a) => a.playlist_id));
  const albums = mine.filter((p) => p.kind === "album" && p.role === "owner" && p.placement_progress >= PODIUM_FROM && !ranked.has(p.deezer_id)).sort(further);
  return albums.find((p) => asked.has(p.playlist_id)) ?? albums[0];
}
