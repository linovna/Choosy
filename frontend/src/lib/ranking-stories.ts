import type { Playlist } from "@choosy/shared/api";
import { inviteLinkQuery, useMe } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { inviteUrl } from "@/lib/invites";

/**
 * Where the stories of a ranking lead: to its invitation. Never with my friendship, as anyone may see a story. To the site
 * for a guest, or before there is something to compare. Undefined until it is known.
 */
export function useStoryLink(playlist: Playlist): string | undefined {
  const { data: me } = useMe();
  const { data, error } = useQuery({ ...inviteLinkQuery(playlist.playlist_id, false), enabled: me?.is_guest === false });
  if (data) return inviteUrl(data.token);
  return me?.is_guest || error ? window.location.origin : undefined;
}
