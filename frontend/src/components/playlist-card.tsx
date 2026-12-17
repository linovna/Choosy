import { useQueryClient } from "@tanstack/react-query";
import { UsersIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { DuelIcon } from "@/components/brand";
import { Cover } from "@/components/cover";
import { RankingBadge } from "@/components/ranking-badge";
import { buttonVariants } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { Perch } from "@/components/visits";
import type { Playlist, ProfilePlaylist } from "@/lib/api";
import { cn } from "@/lib/cn";
import { onIntent } from "@/lib/intent";
import { prefetchPlaylist } from "@/lib/queries";

interface PlaylistCardProps {
  playlist: Playlist | ProfilePlaylist;
  /** The line under the title, after the sign of a shared playlist. */
  detail: ReactNode;
  /** A button over the cover starts a duel, for someone who can rank it; smaller on small covers. */
  rank?: "small" | "large";
  /** Over the cover. */
  overlay?: ReactNode;
  /** Next to the title. */
  action?: ReactNode;
  className?: string;
}

/** Cover and title of an album or a playlist; the whole card opens it. */
export function PlaylistCard({ playlist, detail, rank, overlay, action, className }: PlaylistCardProps) {
  const client = useQueryClient();
  return (
    <li className={cn("group relative min-w-0", className)}>
      <div className="relative">
        <Perch />
        <Cover
          src={playlist.picture_big ?? playlist.picture_med}
          className="w-full transition duration-300 ease-out-soft group-hover:brightness-75"
        />
        {playlist.nb_tracks >= 2 && <RankingBadge playlist={playlist} className="top-2 right-2" />}
        {overlay}
        {rank && playlist.nb_tracks >= 2 && <RankButton playlist={playlist} size={rank} />}
      </div>
      <div className="mt-3 flex items-start justify-between gap-1">
        <div className="min-w-0 flex-1">
          <Link
            to={`/playlists/${playlist.playlist_id}`}
            data-tip={playlist.title}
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

/** Shown with the mouse over the card, or the keyboard focus in it; always there on a touch screen. */
function RankButton({ playlist, size }: { playlist: Playlist | ProfilePlaylist; size: "small" | "large" }) {
  const { pathname, search } = useLocation();
  return (
    <Tooltip content={`Rank this ${playlist.kind}`} side="top">
      <Link
        to={`/playlists/${playlist.playlist_id}/duel`}
        state={{ from: pathname + search }}
        aria-label={`Rank ${playlist.title}`}
        className={cn(
          buttonVariants({ variant: "light", size: "icon" }),
          "absolute z-10 shadow-lg transition duration-200 ease-out-soft hover:scale-105 pointer-fine:translate-y-2 pointer-fine:opacity-0 pointer-fine:group-focus-within:translate-y-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:translate-y-0 pointer-fine:group-hover:opacity-100",
          size === "large" ? "right-3 bottom-3 size-12" : "right-2 bottom-2 size-10",
        )}
      >
        <DuelIcon className={size === "large" ? "size-8" : "size-7"} />
      </Link>
    </Tooltip>
  );
}
