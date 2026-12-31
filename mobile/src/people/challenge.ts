import { inviteLinkQuery, playlistsQuery, useMe } from "@choosy/shared/queries";
import { further } from "@choosy/shared/ranking";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { say } from "@/design/message";
import { sendInvite } from "@/invite/link";
import { useSharePage } from "@/me/share-page";

/** Someone who is not on Choosy yet: they rank what I ranked best, without an account, then we compare. */
export function useChallenge() {
  const router = useRouter();
  const client = useQueryClient();
  const { data: me } = useMe();
  const { data: playlists } = useQuery(playlistsQuery);
  const sharePage = useSharePage();
  const best = playlists?.filter((p) => p.role === "owner" && p.nb_comparisons > 0).sort(further)[0];
  const challenge = async () => {
    if (!me) return;
    if (me.is_guest) return router.push("/account");
    try {
      if (best) sendInvite((await client.fetchQuery({ ...inviteLinkQuery(best.playlist_id, true), retry: false })).token, best);
      else sharePage(me);
    } catch (error) {
      say((error as Error).message);
    }
  };
  return { best, challenge: () => void challenge() };
}
