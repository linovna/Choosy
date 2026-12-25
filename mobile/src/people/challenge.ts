import type { Playlist } from "@choosy/shared/api";
import { profilePath } from "@choosy/shared/profile-path";
import { inviteLinkQuery, playlistsQuery, useMe } from "@choosy/shared/queries";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Share } from "react-native";
import { say } from "@/design/message";
import { SITE } from "@/device/site";
import { sendInvite } from "@/invite/link";

/** The most advanced first: it says the most of me, and theirs has something to be compared with. */
export const further = (a: Playlist, b: Playlist) => b.nb_rounds - a.nb_rounds || b.placement_progress - a.placement_progress || b.nb_comparisons - a.nb_comparisons;

/** Someone who is not on Choosy yet: they rank what I ranked best, without an account, then we compare. */
export function useChallenge() {
  const router = useRouter();
  const client = useQueryClient();
  const { data: me } = useMe();
  const { data: playlists } = useQuery(playlistsQuery);
  const best = playlists?.filter((p) => p.role === "owner" && p.nb_comparisons > 0).sort(further)[0];
  const challenge = async () => {
    if (!me) return;
    if (me.is_guest) return router.push("/account");
    try {
      if (best) sendInvite((await client.fetchQuery(inviteLinkQuery(best.playlist_id, true))).token, best);
      else await Share.share({ message: `I rank music on Choosy. Do we hear the same thing? ${SITE}${profilePath(me)}` });
    } catch (error) {
      say((error as Error).message);
    }
  };
  return { best, challenge: () => void challenge() };
}
