import type { Daily } from "@choosy/shared/api";
import { isReached } from "@choosy/shared/daily";
import { tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";

/** When my own music may say something on this phone, and whether it still should: docs/social-rules.md#what-a-phone-is-told. */

const DAY_MS = 86_400_000;
/** Days without opening the app before the first notice, then between the next ones. After the last, silence. */
const GAPS = [3, 7, 20];
/** So many in a row that led to nothing: no more, until one is touched or asked for again. */
const TOO_MANY = 5;
/** Opened so soon after a notice, the app was opened because of it. */
const LED_HERE = 2 * 3600_000;
/** The same news does not come back before. */
const FORGOTTEN = 60 * DAY_MS;
const DAY_MINUTES = 24 * 60;
/** Between nine in the morning and half past eight in the evening. */
const [EARLIEST, LATEST] = [9 * 60, 20.5 * 60];
/** For who has not opened the app enough to have a habit. */
const [BY_DEFAULT, HABIT] = [18 * 60, 3];
/** Fewer days in a row are not a habit to come back to. */
const STREAK = 2;
/** Someone who just left without playing is not called back the same day before this long. */
const BREATH = 4 * 3600_000;
const MOST_OPENINGS = 20;
/** Away for a moment, to answer a message: not another opening. */
const SAME_VISIT = 30 * 60_000;

export type Kind = "final" | "record" | "week" | "day";

/** Something true of my music. */
export interface News {
  /** What makes it new: the same key is the same news. */
  key: string;
  kind: Kind;
  /** The same thing in a few ways, for what comes back. */
  ways: { title: string; body: string }[];
  path: string;
}

export interface Planned extends Pick<News, "key" | "kind" | "path"> {
  title: string;
  body: string;
  at: number;
}

/** What this phone remembers of it. */
export interface Memory {
  /** Minutes of the day when the app was last opened, the latest last. */
  openings: number[];
  openedAt: number;
  /** What was shown, or is planned. `isSettled`: whether it led to something is already counted. */
  told: { key: string; kind: Kind; at: number; isSettled?: boolean }[];
  /** How many in a row led to nothing. */
  ignored: number;
}

export const NOTHING: Memory = { openings: [], openedAt: 0, told: [], ignored: 0 };

/** Around midnight, 23:50 and 0:10 are close. */
const apart = (a: number, b: number) => Math.min(Math.abs(a - b), DAY_MINUTES - Math.abs(a - b));

/** The moment of the day when the app is usually opened, in minutes, moved out of the night. */
export function usualTime(openings: number[]): number {
  if (openings.length < HABIT) return BY_DEFAULT;
  const around = (time: number) => openings.filter((other) => apart(time, other) <= 60).length;
  // The latest of those as frequent: habits change.
  const usual = openings.reduce((best, time) => (around(time) >= around(best) ? time : best));
  if (usual >= EARLIEST && usual <= LATEST) return usual;
  return apart(usual, EARLIEST) < apart(usual, LATEST) ? EARLIEST : LATEST;
}

/** The app opens: what was planned and came out is known to have led here or not. */
export function opened(memory: Memory, now: Date, { byNotice = false } = {}): Memory {
  const time = now.getTime();
  // What was still to come is cancelled, so it was not told.
  const told = memory.told.filter(({ at }) => at <= time && at > time - FORGOTTEN);
  const fresh = told.filter(({ isSettled }) => !isSettled);
  const led = byNotice || fresh.some(({ at }) => time - at <= LED_HERE);
  return {
    openings: time - memory.openedAt < SAME_VISIT ? memory.openings : [...memory.openings, now.getHours() * 60 + now.getMinutes()].slice(-MOST_OPENINGS),
    openedAt: time,
    told: told.map((t) => ({ ...t, isSettled: true })),
    ignored: led ? 0 : memory.ignored + fresh.length,
  };
}

/** A few notices for the days when the app stays closed, each with something else to say. `newsAt`: what is true that day. */
export function planOf(memory: Memory, now: Date, newsAt: (day: Date) => News[]): Planned[] {
  if (memory.ignored >= TOO_MANY) return [];
  const minutes = usualTime(memory.openings);
  const told = [...memory.told];
  const planned: Planned[] = [];
  let days = 0;
  for (const gap of GAPS.slice(Math.min(memory.ignored, GAPS.length - 1))) {
    days += gap;
    // By the calendar, not by adding hours: a day can have 23 or 25.
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, Math.floor(minutes / 60), minutes % 60);
    const at = day.getTime();
    const news = newsAt(day).filter(({ key }) => !told.some((t) => t.key === key && t.at > at - FORGOTTEN));
    // Something of another kind than the last time, if there is.
    const last = told.at(-1)?.kind;
    const chosen = news.find(({ kind }) => kind !== last) ?? news[0];
    if (!chosen) continue;
    const { key, kind, path, ways } = chosen;
    const way = ways[told.filter((t) => t.kind === kind).length % ways.length]!;
    planned.push({ key, kind, path, ...way, at });
    told.push({ key, kind, at });
  }
  return planned;
}

/**
 * The goal of the day, once, at the usual time, while a streak is going on: today if it is still to reach and there is time, else tomorrow. Never a second one before the
 * app is opened, and only what is still true then: a streak that would be over by tomorrow is not told.
 */
export function reminderOf(memory: Memory, now: Date, daily: Daily): Planned | undefined {
  if (memory.ignored >= TOO_MANY || daily.streak < STREAK) return undefined;
  const minutes = usualTime(memory.openings);
  const timeOf = (days: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, Math.floor(minutes / 60), minutes % 60).getTime();
  const isDone = isReached(daily);
  const isToday = !isDone && timeOf(0) - now.getTime() >= BREATH;
  if (!isToday && !isDone && !daily.has_rest) return undefined;
  const at = timeOf(isToday ? 0 : 1);
  const streak = tn(daily.streak, "{n} day in a row", "{n} days in a row");
  const ways = [
    { title: t("Your duels of the day"), body: t("{streak} so far. Shall we go on?", { streak }) },
    { title: streak, body: t("{goal} duels make the next one.", { goal: daily.goal }) },
  ];
  const way = ways[memory.told.filter(({ kind }) => kind === "day").length % ways.length]!;
  return { key: `day-${new Date(at).toDateString()}`, kind: "day", path: "/daily", ...way, at };
}
