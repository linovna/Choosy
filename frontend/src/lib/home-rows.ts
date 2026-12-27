import type { FriendActivity, Playlist } from "@choosy/shared/api";

export type HomeRow = "keep" | "friends" | "new" | "artist";

/**
 * The rows of covers of the home page, best first: three at most, for it to suggest without showing everything.
 * What is under way comes first, unless it all just had its dose: then something else does. What friends did takes the place
 * of more albums of an artist.
 */
export function homeRows(started: Playlist[], friends: FriendActivity[], isResting: (id: number) => boolean): HomeRow[] {
  const others: HomeRow[] = friends.length > 0 ? ["friends", "new"] : ["new", "artist"];
  if (started.length === 0) return others;
  return started.every((p) => isResting(p.playlist_id)) ? [...others, "keep"] : ["keep", ...others];
}
