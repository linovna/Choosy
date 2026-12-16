import { useQueryClient } from "@tanstack/react-query";
import { UsersIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Cover } from "@/components/cover";
import { RankingBadge } from "@/components/ranking-badge";
import { Perch } from "@/components/visits";
import type { Playlist, ProfilePlaylist } from "@/lib/api";
import { cn } from "@/lib/cn";
import { onIntent } from "@/lib/intent";
import { prefetchPlaylist } from "@/lib/queries";

interface PlaylistCardProps {
  playlist: Playlist | ProfilePlaylist;
  /** The line under the title, after the sign of a shared playlist. */
  detail: ReactNode;
  /** Over the cover. */
  overlay?: ReactNode;
  /** Next to the title. */
  action?: ReactNode;
  className?: string;
}

/** Cover and title of an album or a playlist; the whole card opens it. */
export function PlaylistCard({ playlist, detail, overlay, action, className }: PlaylistCardProps) {
  const client = useQueryClient();
  return (
    <li className={cn("group relative min-w-0", className)}>
      <div className="relative">
        <Perch />
        <Cover
          src={playlist.picture_big ?? playlist.picture_med}
          className="w-full transition duration-300 ease-out-soft group-hover:brightness-75"
        />
        {playlist.nb_tracks >= 2 && <RankingBadge value={playlist.placement_progress} className="top-2 right-2" />}
        {overlay}
      </div>
      <div className="mt-3 flex items-start justify-between gap-1">
        <div className="min-w-0 flex-1">
          <Link
            to={`/playlists/${playlist.playlist_id}`}
            title={playlist.title}
            {...onIntent(() => prefetchPlaylist(client, playlist))}
            className="block truncate font-semibold after:absolute after:inset-0 after:rounded-cover"
          >
            {playlist.title}
          </Link>
          <p className="truncate text-sm text-muted-foreground">
            {playlist.nb_members > 0 && <UsersIcon className="mr-1.5 inline size-3.5 align-[-0.125em]" aria-label="Shared" />}
            {detail}
          </p>
        </div>
        {action && <div className="relative z-10 -mt-1.5 -mr-2">{action}</div>}
      </div>
    </li>
  );
}
