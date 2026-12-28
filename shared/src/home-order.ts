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

/** How useful each one is on an ordinary day. The figures only count next to each other. The rows of covers keep their order: what I might like, a mix, an artist. */
const WORTH: Record<HomePart, number> = { group: 57, split: 52, day: 48, loves: 46, like: 44, friends: 42, mixes: 28, artist: 24, clearest: 8 };
/** After this many days away, one is back. */
const AWAY = 7;
/** Rows of covers: two in a row would look like a shop. */
const SHELVES: HomePart[] = ["like", "mixes", "artist"];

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
    case "like":
      return isBack ? 34 : isDone ? 8 : 0;
    case "mixes":
      return isBack ? 34 : 0;
    case "friends":
      return (isBack ? 24 : 0) + 4 * Math.min(3, facts.friends!.nb);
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

/**
 * All the parts that have something to show, in order: the page is as long as it takes. The duel of my friends never comes first: it would follow my next duel, and look the same.
 * `shown`: those already on the page, which stay where they are. What came later goes under them.
 */
export function homeOrder(facts: HomeFacts, shown: HomePart[] = []): HomePart[] {
  const parts = (Object.keys(WORTH) as HomePart[]).filter((part) => facts[part] !== undefined && !shown.includes(part));
  const worth = new Map(parts.map((part) => [part, WORTH[part] + worthOf(part, facts)]));
  const best = parts.sort((a, b) => worth.get(b)! - worth.get(a)!);
  const isShelf = (part: HomePart | undefined) => part !== undefined && SHELVES.includes(part);
  const order = [...shown];
  while (best.length > 0) {
    const last = order.at(-1);
    // Any later, there would not be enough of the others to keep the rows of covers apart.
    const isTime = !isShelf(last) && 2 * best.filter(isShelf).length > best.length;
    const fits = best.findIndex((part) => (isTime ? isShelf(part) : !(isShelf(part) && isShelf(last))) && !(part === "split" && order.length === 0));
    order.push(...best.splice(Math.max(0, fits), 1));
  }
  return order;
}

/** While some answers of the server are missing. The duel of my friends then waits for something to go above it. */
export function homeOrderSoFar(facts: HomeFacts, shown: HomePart[] = []): HomePart[] {
  const order = homeOrder(facts, shown);
  return shown.length === 0 && order[0] === "split" ? [] : order;
}
