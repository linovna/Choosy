import { CheckIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { CARD_TEXT, CARD_TITLE } from "@/components/playlist-card";
import { COVER_HIT, CoverFace, RankCover } from "@/components/rank-cover";
import type { Album } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { cn } from "@/lib/cn";
import { useMyAlbum } from "@/lib/use-my-album";

interface AlbumCardProps {
  album: Album;
  /** The line under the artist. */
  detail?: ReactNode;
  /** Next to the title. */
  action?: ReactNode;
  /** The title opens the ranking of everyone, even when there is one's own. */
  toEveryone?: boolean;
  /** One of its two halves was pressed. */
  onOpen?: () => void;
  className?: string;
}

/**
 * An album of Deezer, in one's music or not: the cover ranks it, the text under it opens its page, mine or the one of everyone, where
 * its songs are even when nobody ranks it.
 */
export function AlbumCard({ album, detail, action, toEveryone = false, onOpen, className }: AlbumCardProps) {
  const { mine, start, isStarting } = useMyAlbum(album.album_id);
  const page = mine && !toEveryone ? `/playlists/${mine.playlist_id}` : `/albums/${album.album_id}`;
  const rank = () => !isStarting && start();
  return (
    <li onClickCapture={onOpen} className={cn("relative min-w-0", className)}>
      {mine ? (
        <div className="relative">
          <RankCover playlist={mine} coverClassName="w-full" />
          <span className="pointer-events-none absolute right-2 bottom-2 grid size-6 place-items-center rounded-full bg-page/75">
            <CheckIcon className="size-3.5" strokeWidth={3} aria-hidden />
            <span className="sr-only">{t("In your music")}</span>
          </span>
        </div>
      ) : (
        <button type="button" onClick={rank} aria-busy={isStarting || undefined} aria-label={t("Rank {title}", { title: album.title })} className={cn(COVER_HIT, "w-full")}>
          <CoverFace src={album.picture_big ?? album.picture_med} isBusy={isStarting} className="w-full" />
        </button>
      )}
      <div className="flex items-start justify-between gap-1">
        <div className={CARD_TEXT}>
          <Link to={page} className={CARD_TITLE}>
            {album.title}
          </Link>
          <p className="truncate text-sm text-muted-foreground">
            {album.artist}
          </p>
          {detail && <div className="truncate text-sm text-muted-foreground">{detail}</div>}
        </div>
        {action && <div className="mt-1.5 -mr-2">{action}</div>}
      </div>
    </li>
  );
}
