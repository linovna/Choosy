import { Link } from "react-router";
import { DuelIcon } from "@/components/brand";
import { RankingProgress } from "@/components/feedback";
import { Halo } from "@/components/halo";
import { RankCover } from "@/components/rank-cover";
import { buttonVariants } from "@/components/ui/button";
import type { Playlist } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { percent } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { authorOf } from "@choosy/shared/kinds";
import { duelsToNext } from "@choosy/shared/next-up";
import { recordOf } from "@choosy/shared/ranking";

/** The ranking to go on with, or to start, in the colours of its cover. */
export function FirstRanking({ playlist }: { playlist: Playlist }) {
  const { record, next, progress } = recordOf(playlist);
  const isNew = playlist.nb_comparisons === 0;
  const duels = duelsToNext(playlist);
  return (
    <article className="relative isolate flex items-center gap-4 overflow-hidden rounded-3xl bg-card p-4 @xl/lead:gap-6 @xl/lead:p-5 xl:min-h-80">
      <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden>
        <Halo src={playlist.picture_med} opacity={0.5} className="saturate-150" />
      </div>
      <RankCover playlist={playlist} isRepeated coverClassName="size-28 shadow-2xl @xl/lead:size-44" />
      <div className="min-w-0 flex-1">
        <div className="relative">
          <h2 className="truncate text-2xl leading-tight @xl/lead:text-3xl">
            <Link
              to={`/playlists/${playlist.playlist_id}`}
              className="after:absolute after:inset-0 after:rounded-lg"
            >
              {playlist.title}
            </Link>
          </h2>
          <p className="truncate text-foreground/75">{authorOf(playlist)}</p>
        </div>
        {!isNew && <RankingProgress value={progress} towards={next?.name} className="mt-3 h-1.5 max-w-72 sm:mt-4" />}
        <p className={cn("mt-2 truncate text-sm text-foreground/75 first-letter:uppercase", isNew && "sm:mt-3")}>
          {isNew || record
            ? t("about {duels}", { duels })
            : t("<wide>{percent} ranked, </wide>about {duels}", { wide: (words) => <span className="hidden @xl/lead:inline">{words}</span>, percent: percent(progress), duels })}
        </p>
        <Link
          to={`/playlists/${playlist.playlist_id}/duel`}
          viewTransition
          state={{ from: "/" }}
          aria-label={t("Rank {title}", { title: playlist.title })}
          className={cn(buttonVariants(), "mt-3 sm:mt-4")}
        >
          <DuelIcon className="size-6" /> {isNew ? t("Start ranking") : t("Keep ranking")}
        </Link>
      </div>
    </article>
  );
}
