import { FIRST_ALBUMS, type FirstAlbum } from "@choosy/shared/first-albums";

/** Midnight of the Monday when it began, at the place of the visitor. */
const FIRST_WEEK = new Date(2026, 11, 14);
const DAY_MS = 24 * 60 * 60_000;

/**
 * The same album for everyone, from Monday to Sunday. They follow each other as in the list, where ages and styles
 * alternate: an album added at its end changes nothing to the weeks before its turn.
 */
export function albumOfTheWeek(now = new Date()): FirstAlbum {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // Rounded: a day can have 23 or 25 hours.
  const days = Math.round((today.getTime() - FIRST_WEEK.getTime()) / DAY_MS);
  const week = Math.floor(days / 7);
  const n = FIRST_ALBUMS.length;
  return FIRST_ALBUMS[((week % n) + n) % n]!;
}
