import { LoaderCircleIcon } from "lucide-react";
import { Link, useLocation } from "react-router";
import { DuelIcon } from "@/components/brand";
import { Cover } from "@/components/cover";
import type { Playlist } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { t } from "@choosy/shared/i18n";

/** Around `CoverFace`: a link or a button. */
export const COVER_HIT = "group/cover relative block shrink-0 rounded-cover";

interface CoverFaceProps {
  src: string | null;
  isBusy?: boolean;
  className?: string;
}

/** A cover that starts a duel: it darkens under the pointer, and the sign of the duels comes over it. */
export function CoverFace({ src, isBusy = false, className }: CoverFaceProps) {
  return (
    <>
      <Cover
        src={src}
        className={cn(
          "transition duration-200 ease-out-soft group-hover/cover:brightness-50 group-focus-visible/cover:brightness-50 group-active/cover:brightness-50",
          isBusy && "brightness-50",
          className,
        )}
      />
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0 grid place-items-center transition duration-200 ease-out-soft",
          !isBusy && "scale-90 opacity-0 group-hover/cover:scale-100 group-hover/cover:opacity-100 group-focus-visible/cover:scale-100 group-focus-visible/cover:opacity-100",
        )}
      >
        {isBusy ? <LoaderCircleIcon className="size-8 animate-spin" /> : <DuelIcon className="h-auto w-1/2 max-w-18 drop-shadow-lg" />}
      </span>
    </>
  );
}

interface RankCoverProps {
  playlist: Pick<Playlist, "playlist_id" | "title" | "nb_tracks" | "picture_med" | "picture_big">;
  /** False: only to look at, as on someone else's profile. It then opens the ranking, like the title. */
  canRank?: boolean;
  /** The small picture is enough. */
  isSmall?: boolean;
  /** Something next to it does the same, for the keyboard and screen readers. */
  isRepeated?: boolean;
  /** Of the page it opens, instead of where one comes from. */
  state?: unknown;
  className?: string;
  /** Of the cover itself: its size, its shape. */
  coverClassName?: string;
}

/** The cover of one's music, everywhere: it starts a duel, while the title next to it opens the ranking. */
export function RankCover({ playlist, canRank = true, isSmall, isRepeated, state, className, coverClassName }: RankCoverProps) {
  const { pathname, search } = useLocation();
  const src = isSmall ? playlist.picture_med : (playlist.picture_big ?? playlist.picture_med);
  const page = `/playlists/${playlist.playlist_id}`;
  const silent = { tabIndex: -1, "aria-hidden": true } as const;
  if (!canRank || playlist.nb_tracks < 2)
    return (
      <Link to={page} {...silent} className={cn(COVER_HIT, className)}>
        <Cover src={src} className={cn("transition duration-200 ease-out-soft group-hover/cover:brightness-75", coverClassName)} />
      </Link>
    );
  return (
    <Link
      to={`${page}/duel`}
      viewTransition
      state={state ?? { from: pathname + search }}
      {...(isRepeated ? silent : { "aria-label": t("Rank {title}", { title: playlist.title }) })}
      className={cn(COVER_HIT, className)}
    >
      <CoverFace src={src} className={coverClassName} />
    </Link>
  );
}
