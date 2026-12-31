import type { User, Visibility } from "./api";
import { formatHour } from "./format";
import { phrase, t, type Phrase } from "./i18n";

/** Who sees my page. What each choice really does: `backend/app/services/access.py`. */
export const VISIBILITIES: Record<Visibility, { name: Phrase; about: Phrase }> = {
  public: { name: phrase("Everyone // who sees my page"), about: phrase("Anyone with an account sees your favourites, your open groups and the rankings you do not hide.") },
  friends: { name: phrase("Friends"), about: phrase("The others only see your name and picture. Your rankings still count in your groups.") },
  private: { name: phrase("Nobody"), about: phrase("Even your friends only see your name and picture. Your rankings still count in your groups.") },
};

/** For how long a page opens to everyone, when it is sent. */
export const OPEN_HOURS = 24;

/** When my page closes by itself. Null when it is not open for a while only. */
export const closesAt = ({ visibility, open_until }: Pick<User, "visibility" | "open_until">, now = new Date()): Date | null =>
  visibility !== "public" && open_until && new Date(open_until) > now ? new Date(open_until) : null;

/** Whether whoever gets its address sees more than a name. */
export const isOpenToAll = (me: Pick<User, "visibility" | "open_until">) => me.visibility === "public" || closesAt(me) !== null;

/** "Open to everyone until tomorrow, 6:30 PM" */
export function sayOpenUntil(end: Date, now = new Date()): string {
  const time = formatHour(end);
  return end.toDateString() === now.toDateString() ? t("Open to everyone until {time}", { time }) : t("Open to everyone until tomorrow, {time}", { time });
}
