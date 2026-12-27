import type { Playlist } from "./api";

/** The parts of the home page that change places. Those above them stay where they are. */
export type HomePart = "split" | "loves" | "mixes" | "friends" | "day" | "group" | "artist" | "like" | "clearest";

/** What is there to show, and what I already did with it. A part that is not in it has nothing to say. */
export interface HomeFacts {
  split?: { isVoted: boolean };
  loves?: { isHeard: boolean };
  day?: { isHeard: boolean };
  mixes?: object;
  /** `nb`: how many pieces of news. */
  friends?: { nb: number };
  group?: object;
  artist?: object;
  like?: object;
  clearest?: object;
  /** Since my last duel, in days. */
  idleDays: number;
  /** The album of the week is ranked: what I came for is done. */
  isWeekDone: boolean;
}

/** How useful each one is on an ordinary day. The figures only count next to each other. */
const WORTH: Record<HomePart, number> = { group: 57, split: 52, day: 48, loves: 46, mixes: 44, friends: 42, artist: 28, like: 24, clearest: 8 };
/** After this many days away, one is back. */
const AWAY = 7;
/** Under the parts that stay: the most useful ones, then one more to discover, so that the page has an end. */
const SHOWN = 4;
/** Rows of covers: two in a row would look like a shop. */
const SHELVES: HomePart[] = ["mixes", "artist", "like"];

/** What each fact adds or takes. */
function worthOf(part: HomePart, facts: HomeFacts): number {
  const isBack = facts.idleDays >= AWAY;
  const isDone = facts.isWeekDone && facts.idleDays < 1;
  switch (part) {
    case "split":
      return facts.split!.isVoted ? -34 : 0;
    case "loves":
      return facts.loves!.isHeard ? -14 : 0;
    case "day":
      return facts.day!.isHeard ? -30 : 0;
    case "mixes":
      return isBack ? 34 : 0;
    case "friends":
      return (isBack ? 24 : 0) + 4 * Math.min(3, facts.friends!.nb);
    case "artist":
      return isDone ? 22 : 0;
    case "like":
      return isDone ? 16 : 0;
    default:
      return 0;
  }
}

const DAY_MS = 86_400_000;
/** 0 without any duel: nobody is back from anywhere. */
export function idleDaysOf(playlists: Pick<Playlist, "last_duel_at">[], now = Date.now()): number {
  const last = Math.max(0, ...playlists.map((p) => (p.last_duel_at ? Date.parse(p.last_duel_at) : 0)));
  return last ? (now - last) / DAY_MS : 0;
}

/** The parts to show, in order. The duel of my friends never comes first: it would follow my next duel, and look the same. */
export function homeOrder(facts: HomeFacts): HomePart[] {
  const parts = (Object.keys(WORTH) as HomePart[]).filter((part) => facts[part] !== undefined);
  const worth = new Map(parts.map((part) => [part, WORTH[part] + worthOf(part, facts)]));
  const best = parts.sort((a, b) => worth.get(b)! - worth.get(a)!);
  const first = best.slice(0, SHOWN);
  const order: HomePart[] = [];
  const isShelf = (part: HomePart | undefined) => part !== undefined && SHELVES.includes(part);
  while (first.length > 0) {
    const fits = first.findIndex((part) => !(isShelf(part) && isShelf(order.at(-1))) && !(part === "split" && order.length === 0));
    order.push(...first.splice(Math.max(0, fits), 1));
  }
  const last = best.slice(SHOWN).find((part) => part === "like" || part === "artist");
  return last && !isShelf(order.at(-1)) ? [...order, last] : order;
}
