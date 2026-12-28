import { useQuery } from "@tanstack/react-query";
import type { FeaturedMusic } from "./api";
import { weeksQuery } from "./queries";

/** Its Monday, by the clock of the visitor. */
export const mondayOf = (now: Date) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));

const dayOf = (date: Date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");

/** The same album for everyone, from Monday to Sunday, where the visitor is. `weeks`: what the server says of these weeks and of the next. */
export const albumOfTheWeek = (weeks: FeaturedMusic[] | undefined, now = new Date()): FeaturedMusic | undefined => weeks?.find(({ day }) => day === dayOf(mondayOf(now)));

export function useWeeklyAlbum() {
  const { data: weeks, isPending } = useQuery(weeksQuery);
  return { album: albumOfTheWeek(weeks), isPending };
}
