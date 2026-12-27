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
 * An album of Deezer, in one's music or not: the cover ranks it, the text under it opens its ranking, mine or the one of
 * everyone. Nobody's ranking to show: the text starts mine too.
 */
export function AlbumCard({ album, detail, action, toEveryone = false, onOpen, className }: AlbumCardProps) {
  const { mine, start, isStarting } = useMyAlbum(album.album_id);
  const isRanked = album.nb_people + album.nb_friends > 0;
  const page = mine && !toEveryone ? `/playlists/${mine.playlist_id}` : isRanked ? `/albums/${album.album_id}` : undefined;
  const rank = () => !isStarting && start();
  const label = t("Rank {title}", { title: album.title });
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
        <button type="button" onClick={rank} aria-busy={isStarting || undefined} {...(page ? { "aria-label": label } : { tabIndex: -1, "aria-hidden": true })} className={cn(COVER_HIT, "w-full")}>
          <CoverFace src={album.picture_big ?? album.picture_med} isBusy={isStarting} className="w-full" />
        </button>
      )}
      <div className="flex items-start justify-between gap-1">
        <div className={CARD_TEXT}>
          {page ? (
            <Link to={page} className={CARD_TITLE}>
              {album.title}
            </Link>
          ) : (
            <button type="button" onClick={rank} aria-busy={isStarting || undefined} aria-label={label} className={CARD_TITLE}>
              {album.title}
            </button>
          )}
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
