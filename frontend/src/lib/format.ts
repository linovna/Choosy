/** 215 → "3:35", 3725 → "1:02:05". */
export function formatTrackDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const two = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/** 18468 → "5 h 8 min", 400 → "7 min". From 100 hours on, the minutes are noise: 420000 → "117 h". */
export function formatPlaylistDuration(totalSeconds: number): string {
  const minutes = Math.round(Math.max(0, totalSeconds) / 60);
  const h = Math.floor(minutes / 60);
  if (h >= 100) return `${compact(Math.round(minutes / 60))} h`;
  return h > 0 ? `${h} h ${minutes % 60} min` : `${minutes} min`;
}

/** Rounded down: 100 % only when it is done. */
export function percent(share: number): string {
  return `${Math.floor(share * 100)}%`;
}

const exactNumber = new Intl.NumberFormat("en");
/** Three figures at most, one of them after the point when there is room: the less precise of the two limits wins. */
const compactNumber = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumFractionDigits: 1,
  maximumSignificantDigits: 3,
  roundingPriority: "lessPrecision",
});

/** 1234 → "1,234". */
export function exact(n: number): string {
  return exactNumber.format(n);
}

/** A counter that stays short: 999 → "999", 4200 → "4.2K", 23600 → "23.6K", 460566 → "461K", 1234567 → "1.2M". */
export function compact(n: number): string {
  return compactNumber.format(n);
}

/** 1 → "1 duel", 1234 → "1.2K duels"; with `exact`, "1,234 duels". */
export function plural(n: number, one: string, many = `${one}s`, format = compact): string {
  return `${format(n)} ${n === 1 ? one : many}`;
}

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** "today", "yesterday", "3 days ago", "2 weeks ago", "5 months ago"; days are those of the calendar. */
export function formatDaysAgo(date: string | Date, now = new Date()): string {
  const midnight = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.max(0, (midnight(now) - midnight(new Date(date))) / 86_400_000);
  if (days < 14) return relative.format(-days, "day");
  if (days < 60) return relative.format(-Math.floor(days / 7), "week");
  if (days < 365) return relative.format(-Math.floor(days / 30), "month");
  return relative.format(-Math.floor(days / 365), "year");
}

const month = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });

/** "December 2026" */
export const formatMonth = (date: string) => month.format(new Date(date));

const day = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" });

/** "Dec 16, 2026" */
export const formatDay = (date: string) => day.format(new Date(date));

// A day of the calendar without an hour, which must not move with the time zone of the reader.
const shortDay = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", timeZone: "UTC" });

/** "2026-12-16" → "Dec 16" */
export const formatShortDay = (day: string) => (day ? shortDay.format(new Date(day)) : "");

/** To search without minding accents or capitals. */
export const normalize = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

/** In the order of a dictionary, with 2 before 10. Made once: `localeCompare` would make one for each pair. */
export const compareNames = new Intl.Collator(undefined, { sensitivity: "base", numeric: true }).compare;

/** "Ana", "Ana and Ben", "Ana and 2 others". */
export function namesOf([first, second, ...others]: string[]): string {
  if (!second) return first ?? "";
  return others.length === 0 ? `${first} and ${second}` : `${first} and ${others.length + 1} others`;
}
