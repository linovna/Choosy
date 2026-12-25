import type { ProfilePlaylist } from "@choosy/shared/api";
import { comparisonQuery, profilePlaylistsQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

export interface Theirs extends ProfilePlaylist {
  /** How much we agree on it, 0 to 1, when I ranked it too. */
  alike?: number;
}

/** All that someone ranked and lets me see: first what I ranked too, the closest first, then what they played the most. `isOpen`: whether there is something to ask for. */
export function useTheirMusic(code: string, isOpen: boolean): Theirs[] | undefined {
  const { data: albums } = useQuery({ ...profilePlaylistsQuery(code, "album"), enabled: isOpen });
  const { data: playlists } = useQuery({ ...profilePlaylistsQuery(code, "playlist"), enabled: isOpen });
  const { data: comparison, isPending } = useQuery({ ...comparisonQuery(code), enabled: isOpen });
  return useMemo(() => {
    if (!albums || !playlists || isPending) return undefined;
    const alike = new Map(comparison?.rankings.map((r) => [r.their_playlist_id, r.score]));
    return [...albums, ...playlists]
      .filter((p) => p.nb_comparisons > 0)
      .map((p): Theirs => ({ ...p, alike: alike.get(p.playlist_id) }))
      .sort((a, b) => (b.alike ?? -1) - (a.alike ?? -1) || b.nb_comparisons - a.nb_comparisons);
  }, [albums, playlists, comparison, isPending]);
}
