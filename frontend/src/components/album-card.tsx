import { LoaderCircleIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { DuelIcon } from "@/components/brand";
import { Cover } from "@/components/cover";
import type { Album } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useMyAlbum } from "@/lib/use-my-album";

/** The title of a card, whose link or button covers all of it. */
export const ALBUM_HIT = "block w-full truncate text-left font-semibold after:absolute after:inset-0 after:rounded-cover";

interface AlbumCardProps {
  album: Album;
  /** The line under the artist. */
  detail?: ReactNode;
  overlay?: ReactNode;
  className?: string;
  /** The title, in `ALBUM_HIT`. */
  children: ReactNode;
}

/** An album of Deezer, in one's music or not. */
export function AlbumCard({ album, detail, overlay, className, children }: AlbumCardProps) {
  return (
    <li className={cn("group relative min-w-0", className)}>
      <div className="relative mb-3">
        <Cover src={album.picture_big ?? album.picture_med} className="w-full transition duration-300 ease-out-soft group-hover:brightness-75" />
        {overlay}
      </div>
      {children}
      <p className="truncate text-sm text-muted-foreground" data-tip={album.artist}>
        {album.artist}
      </p>
      {detail && <div className="truncate text-sm text-muted-foreground">{detail}</div>}
    </li>
  );
}

/** Nobody's ranking to show: opens mine, or starts it. */
export function NewAlbumCard({ album, detail, className }: Pick<AlbumCardProps, "album" | "detail" | "className">) {
  const { mine, start, isStarting } = useMyAlbum(album.album_id);
  return (
    <AlbumCard
      album={album}
      detail={mine ? "In your music" : detail}
      className={className}
      overlay={
        !mine && (
          <span className="absolute right-2 bottom-2 grid size-10 place-items-center rounded-full bg-foreground text-page shadow-lg" aria-hidden>
            {isStarting ? <LoaderCircleIcon className="size-5 animate-spin" /> : <DuelIcon className="size-7" />}
          </span>
        )
      }
    >
      {mine ? (
        <Link to={`/playlists/${mine.playlist_id}`} data-tip={album.title} className={ALBUM_HIT}>
          {album.title}
        </Link>
      ) : (
        <button type="button" onClick={() => !isStarting && start()} aria-busy={isStarting || undefined} aria-label={`Rank ${album.title}`} data-tip={album.title} className={ALBUM_HIT}>
          {album.title}
        </button>
      )}
    </AlbumCard>
  );
}
