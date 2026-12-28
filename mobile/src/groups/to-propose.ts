import type { GroupPage, Playlist } from "@choosy/shared/api";
import { playlistsQuery } from "@choosy/shared/queries";
import { further } from "@choosy/shared/ranking";
import { useQuery } from "@tanstack/react-query";

/** What I rank and the group does not yet, what I ranked the most first. */
export function useToPropose({ proposed, rankings }: Pick<GroupPage, "proposed" | "rankings">): Playlist[] {
  const { data } = useQuery(playlistsQuery);
  const known = new Set([...proposed, ...rankings].map((m) => `${m.kind} ${m.deezer_id}`));
  return (data ?? []).filter((p) => p.role === "owner" && !known.has(`${p.kind} ${p.deezer_id}`)).sort(further);
}
