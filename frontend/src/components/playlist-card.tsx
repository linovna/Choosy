import { useQueryClient } from "@tanstack/react-query";
import { UsersIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { RankCover } from "@/components/rank-cover";
import { RankingBadge } from "@/components/ranking-badge";
import { Perch } from "@/components/visits";
import type { Playlist, ProfilePlaylist } from "@/lib/api";
import { cn } from "@/lib/cn";
import { onIntent } from "@/lib/intent";
import { prefetchPlaylist } from "@/lib/queries";

/** The text under a cover, all of it a link or a button: easy to hit with a finger, up to the edge of the cover. */
export const CARD_TEXT = "group/text relative min-w-0 flex-1 pt-3";
/** The title in it. */
export const CARD_TITLE =
  "block w-full truncate text-left font-semibold underline-offset-4 group-hover/text:underline after:absolute after:inset-0 after:rounded-lg";

interface PlaylistCardProps {
  playlist: Playlist | ProfilePlaylist;
  /** The line under the title, after the sign of a shared playlist. */
  detail: ReactNode;
  /** False on someone else's profile: the cover opens the ranking too. */
  canRank?: boolean;
  /** Over the cover. */
  overlay?: ReactNode;
  /** Next to the title. */
  action?: ReactNode;
  className?: string;
}

/** An album or a playlist: the cover starts a duel, the text under it opens the ranking. */
export function PlaylistCard({ playlist, detail, canRank = true, overlay, action, className }: PlaylistCardProps) {
  const client = useQueryClient();
  return (
    <li className={cn("group relative min-w-0", className)}>
      <div className="relative">
        <Perch />
        <RankCover playlist={playlist} canRank={canRank} coverClassName="w-full" />
        {playlist.nb_tracks >= 2 && <RankingBadge playlist={playlist} className="right-2 bottom-2" />}
        {overlay}
      </div>
      <div className="flex items-start justify-between gap-1">
        <div className={CARD_TEXT}>
          <Link
            to={`/playlists/${playlist.playlist_id}`}
            data-tip={playlist.title}
            {...onIntent(() => prefetchPlaylist(client, playlist))}
            className={CARD_TITLE}
          >
            {playlist.title}
          </Link>
          <p className="truncate text-sm text-muted-foreground">
            {playlist.nb_members > 0 && <UsersIcon className="mr-1.5 inline size-3.5 align-[-0.125em]" aria-label="Shared" />}
            {detail}
          </p>
        </div>
        {action && <div className="mt-1.5 -mr-2">{action}</div>}
      </div>
    </li>
  );
}
