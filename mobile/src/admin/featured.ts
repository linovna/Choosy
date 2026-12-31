import { adminFeaturedQuery, HOME_TODAY, weeksQuery } from "@choosy/shared/queries";
import { formatShortDay } from "@choosy/shared/format";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ask } from "@/design/ask";
import { say } from "@/design/message";

export type Kind = "album" | "track";

export const NAMES = {
  album: { title: "Album of the week", about: "From Monday to Sunday, the same for everyone.", now: "This week", what: "an album" },
  track: { title: "Song of the day", about: "The same for everyone. It changes at midnight, in universal time.", now: "Today", what: "a song" },
};

export const whenOf = (kind: Kind, day: string, isNow: boolean) => (isNow ? NAMES[kind].now : formatShortDay(day));

/** What everyone sees at this moment changes under their eyes, and does not come back: asked first. What is only planned changes at once. */
export function change(what: () => void, shown: string | undefined) {
  if (shown === undefined) what();
  else ask({ title: "Change it for everyone?", detail: `${shown} is on Home now. Another one takes its place at once.`, yes: "Change it" }, what);
}

/** Whatever changes one of them may change those chosen after it. */
export function useChange<T>(kind: Kind, mutationFn: (given: T) => Promise<unknown>, done: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      void client.invalidateQueries({ queryKey: kind === "album" ? weeksQuery.queryKey : HOME_TODAY });
      await client.invalidateQueries({ queryKey: adminFeaturedQuery(kind).queryKey });
      say(done);
    },
    onError: (error) => say(error.message),
  });
}
