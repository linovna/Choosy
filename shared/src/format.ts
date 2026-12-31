import type { ReactNode } from "react";
import { language, oneOrMany, t, type Language, type Slot, type Tag, type Texts, type Written } from "./i18n";

/** Made once for each language, the first time it is used: the language may change while the app is open. */
function inEach<Tool>(make: (language: Language) => Tool): () => Tool {
  const made: Partial<Record<Language, Tool>> = {};
  return () => (made[language()] ??= make(language()));
}

/** The one of numbers and units in French, which no line breaks. */
const THIN = "\u202f";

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

/** 0.45 → "45%", in French "45 %". Rounded down: 100 % only when it is done. */
export function percent(share: number): string {
  return `${Math.floor(share * 100)}${language() === "fr" ? THIN : ""}%`;
}

const exactNumber = inEach((language) => new Intl.NumberFormat(language));
/** 1234 → "1,234", in French "1 234". */
export function exact(n: number): string {
  return exactNumber().format(n);
}

/** 8.5 → "8.5", in French "8,5". */
export const decimal = (n: number, digits = 1) => (language() === "fr" ? n.toFixed(digits).replace(".", ",") : n.toFixed(digits));

const UNITS = { en: ["", "K", "M", "B", "T"], fr: ["", `${THIN}k`, `${THIN}M`, `${THIN}Md`, `${THIN}Bn`] }; // not shown

/**
 * A counter that stays short: 999 → "999", 4200 → "4.2K", 23600 → "23.6K", 460566 → "461K", 1234567 → "1.2M". Three figures at
 * most, one of them after the point when there is room. In French: "4,2 k", "1,2 M". Written here: phones do not have the short numbers of `Intl`.
 */
export function compact(n: number): string {
  let [value, unit] = [Math.abs(n), 0];
  const rounded = () => (value < 100 ? Math.round(value * 10) / 10 : Math.round(value));
  // Rounding may reach the next unit: never "1000K".
  while (rounded() >= 1000 && unit < UNITS.en.length - 1) [value, unit] = [value / 1000, unit + 1];
  return `${n < 0 && rounded() > 0 ? "-" : ""}${language() === "fr" ? String(rounded()).replace(".", ",") : rounded()}${UNITS[language()][unit]}`;
}

type Rest<Key, Value> = [Exclude<Slot<Key> | Tag<Key>, "n">] extends [never]
  ? [values?: Record<never, never>, format?: (n: number) => string]
  : [values: Omit<Texts<Key, Value>, "n">, format?: (n: number) => string];

/**
 * A sentence that changes with a number, `{n}`: `tn(people, "{n} person ranked it", "{n} people ranked it")`. The second one is its key in
 * French, where both are written. Its other values are those of `t`, and `format` writes the number: `compact`, unless told otherwise.
 */
export function tn<One extends string, Many extends string>(n: number, one: Written<One>, many: Written<Many>, ...rest: Tag<One | Many> extends never ? Rest<One | Many, string | number> : [never]): string;
export function tn<One extends string, Many extends string>(n: number, one: Written<One>, many: Written<Many>, ...rest: Rest<One | Many, ReactNode>): ReactNode;
export function tn(n: number, one: string, many: string, values: object = {}, format = compact): ReactNode {
  return oneOrMany(n, one, many, { ...values, n: format(n) });
}

/** 1 → "1 duel", 1234 → "1.2K duels"; with `exact`, "1,234 duels". In French, its key is "{n} duels". */
export function plural(n: number, one: string, many = `${one}s`, format = compact): string {
  return oneOrMany(n, `{n} ${one}`, `{n} ${many}`, { n: format(n) }) as string;
}

const enTh = (n: number) => (n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th"));
/** 3 → "3rd", 12 → "12th". In French "1er", "3e": the place of a "titre". */
export const nth = (n: number) => `${n}${language() === "en" ? enTh(n) : n === 1 ? "er" : "e"}`;

/** "today", "yesterday", "3 days ago", "2 weeks ago", "5 months ago"; days are those of the calendar. Phones do not have `Intl.RelativeTimeFormat`. */
export function formatDaysAgo(date: string | Date, now = new Date()): string {
  const midnight = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.max(0, (midnight(now) - midnight(new Date(date))) / 86_400_000);
  if (days === 0) return t("today");
  if (days === 1) return t("yesterday");
  if (days < 14) return t("{n} days ago", { n: days });
  if (days < 60) return t("{n} weeks ago", { n: Math.floor(days / 7) });
  if (days < 365) return t("{n} months ago", { n: Math.floor(days / 30) });
  const years = Math.floor(days / 365);
  return years === 1 ? t("last year") : t("{n} years ago", { n: years });
}

/** The first of a month is not a number like the others in French: "1er déc.". */
const dated = (options: Intl.DateTimeFormatOptions) => {
  const format = inEach((language) => new Intl.DateTimeFormat(language, options));
  return (date: Date) => format().format(date).replace(/^1 /, "1er ");
};

const month = dated({ month: "long", year: "numeric" });

/** "December 2026" */
export const formatMonth = (date: string) => month(new Date(date));

const monthOnly = dated({ month: "long" });

/** "November", or "November 2025" when it could be another one. */
export const formatSince = (date: string, now = new Date()) =>
  (now.getTime() - new Date(date).getTime() < 330 * 86_400_000 ? monthOnly : month)(new Date(date));

const day = dated({ day: "numeric", month: "short", year: "numeric" });

/** "Dec 16, 2026" */
export const formatDay = (date: string) => day(new Date(date));

/** "6:30 PM" */
export const formatHour = dated({ hour: "numeric", minute: "2-digit" });

// A day of the calendar without an hour, which must not move with the time zone of the reader.
const shortDay = dated({ day: "numeric", month: "short", timeZone: "UTC" });

/** "2026-12-16" → "Dec 16" */
export const formatShortDay = (day: string) => (day ? shortDay(new Date(day)) : "");

/** To search without minding accents or capitals. */
export const normalize = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

/** In the order of a dictionary, with 2 before 10. Made once: `localeCompare` would make one for each pair. */
export const compareNames = new Intl.Collator(undefined, { sensitivity: "base", numeric: true }).compare;

/** "Ana", "Ana and Ben", "Ana and 2 others". */
export function namesOf([first = "", second, ...others]: string[]): string {
  if (!second) return first;
  if (others.length === 0) return t("{first} and {second}", { first, second });
  return tn(others.length + 1, "{first} and {n} other", "{first} and {n} others", { first });
}

/**
 * Whose rankings are put together: "Ana and me", "Ana, Ben and me", "Ana, Ben, 3 others and me". `self`: how I am called, when I count.
 */
export function allOf(names: string[], self?: string): string {
  const shown = names.length > 3 ? [...names.slice(0, 2), plural(names.length - 2, "other")] : names;
  const all = self ? [...shown, self] : shown;
  return all.length < 2 ? (all[0] ?? "") : t("{first} and {second}", { first: all.slice(0, -1).join(", "), second: all.at(-1)! });
}
