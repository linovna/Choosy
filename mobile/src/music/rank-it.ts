import type { GroupMusic, Playlist } from "@choosy/shared/api";
import { playlistsQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useAdd } from "@/music/bring";

/** Opens the duels of a music, which joins mine first if I do not have it. */
export function useRankIt({ kind, deezer_id: id, title }: Pick<GroupMusic, "kind" | "deezer_id" | "title">): { mine: Playlist | undefined; rank: () => void; isBusy: boolean } {
  const router = useRouter();
  const { data } = useQuery(playlistsQuery);
  const mine = data?.find((p) => p.kind === kind && p.deezer_id === id && p.role === "owner");
  const open = ({ playlist_id }: Playlist) => router.push({ pathname: "/duel/[id]", params: { id: playlist_id } });
  const add = useAdd(open);
  return { mine, rank: () => (mine ? open(mine) : add.mutate({ kind, id, title })), isBusy: add.isPending };
}
