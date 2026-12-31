import type { AdminDays, AdminFigure, AdminFigureName } from "./api";

/** What the admin pages of the site and of the app share. In English only: docs/french.md. */

export const PERIODS: AdminDays[] = [7, 30, 90];

/** The name of each figure, and what it counts each day. */
export const FIGURES: Record<AdminFigureName, { name: string; unit: string }> = {
  active: { name: "Active people", unit: "People with an account" },
  accounts: { name: "New accounts", unit: "Accounts" },
  duels: { name: "Duels", unit: "Duels, with those of guests" },
  came_back: { name: "Came back within a week", unit: "Share of the accounts of seven days, once their week is over" },
  guests: { name: "Tried Choosy", unit: "Guests, by the day they arrived" },
  guests_playing: { name: "Played a duel", unit: "Guests, by the day they arrived" },
  guests_joining: { name: "Accounts from guests", unit: "Accounts, by the day the guest arrived" },
  direct_accounts: { name: "Accounts created directly", unit: "Accounts" },
  links_sent: { name: "Links created", unit: "Links" },
  links_opened: { name: "People who started from a link", unit: "People" },
  links_answered: { name: "Answered a link", unit: "People, by the day they started" },
  links_joining: { name: "Accounts from links", unit: "Accounts, by the day the link was opened" },
  friendships: { name: "New friendships", unit: "Friendships" },
  nb_albums: { name: "Albums being ranked", unit: "Rankings, by the day they were added" },
  nb_playlists: { name: "Playlists being ranked", unit: "Rankings, by the day they were added" },
  nb_finished: { name: "Of them, finished", unit: "Rankings, by the day they were added" },
  visits: { name: "Visits", unit: "People" },
  by_app: { name: "On the app", unit: "People" },
  by_site: { name: "On the site", unit: "People" },
  all_duels: { name: "Duels since the beginning", unit: "Duels, all those up to that day" },
};

/** How a figure moved since the period before. `change`: in percent, in points for a share; 0 when there is nothing to say of it. Null: nothing to compare with. */
export function changeOf({ now, before }: AdminFigure, isShare = false): number | null {
  if (now === null || before === null) return null;
  // From nothing, there is no share to give.
  if (before === 0 && !isShare) return 0;
  return Math.round((isShare ? now - before : now / before - 1) * 100);
}

/** Round figures from 0 up to at least `max`: 37 → 0, 10, 20, 30, 40. Whole ones, as they count people. */
export function scaleOf(max: number): number[] {
  const rough = Math.max(max, 1) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough) ?? 1);
  return Array.from({ length: Math.ceil(Math.max(max, 1) / step) + 1 }, (_, i) => i * step);
}

/** A few of these days, the last one among them. */
export function daysNamed(count: number): number[] {
  const every = count <= 7 ? 1 : count <= 30 ? 7 : 21;
  return Array.from({ length: Math.ceil(count / every) }, (_, i) => count - 1 - i * every).reverse();
}
