import { Link } from "react-router";
import { DuelIcon } from "@/components/brand";
import { RankingProgress } from "@/components/feedback";
import { Halo } from "@/components/halo";
import { RankCover } from "@/components/rank-cover";
import { RankingBadge } from "@/components/ranking-badge";
import { buttonVariants } from "@/components/ui/button";
import type { Playlist } from "@/lib/api";
import { cn } from "@/lib/cn";
import { percent, plural } from "@/lib/format";
import { authorOf } from "@/lib/kinds";
import { duelsLeft, recordOf } from "@/lib/ranking";

/** The best thing to do now, in the colours of its cover, then a few others to go on with. */
export function NextUp({ first, others }: { first: Playlist; others: Playlist[] }) {
  return (
    <section aria-label="Up next" className="mb-9 grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <First playlist={first} className={cn(others.length === 0 && "xl:col-span-2")} />
      {others.length > 0 && (
        <ul className={cn("grid gap-3 sm:grid-cols-2", others.length <= 2 && "xl:grid-cols-1")}>
          {others.map((p) => (
            <Other key={p.playlist_id} playlist={p} />
          ))}
        </ul>
      )}
    </section>
  );
}

function First({ playlist, className }: { playlist: Playlist; className?: string }) {
  const { record, next, progress } = recordOf(playlist);
  const isNew = playlist.nb_comparisons === 0;
  const left = `about ${plural(duelsLeft(playlist), "duel")} to ${next?.name ?? ""}`;
  return (
    <article className={cn("relative isolate flex items-center gap-4 overflow-hidden rounded-3xl bg-card p-4 sm:gap-6 sm:p-5", className)}>
      <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden>
        <Halo src={playlist.picture_med} opacity={0.5} className="saturate-150" />
      </div>
      <RankCover playlist={playlist} isRepeated coverClassName="size-28 shadow-2xl sm:size-44" />
      <div className="min-w-0 flex-1">
        <div className="group/text relative">
          <h2 className="truncate text-2xl leading-tight sm:text-3xl">
            <Link
              to={`/playlists/${playlist.playlist_id}`}
              data-tip={playlist.title}
              className="decoration-2 underline-offset-4 group-hover/text:underline after:absolute after:inset-0 after:rounded-lg"
            >
              {playlist.title}
            </Link>
          </h2>
          <p className="truncate text-foreground/75">{authorOf(playlist)}</p>
        </div>
        {!isNew && <RankingProgress value={progress} towards={next?.name} className="mt-3 h-1.5 max-w-72 sm:mt-4" />}
        <p className={cn("mt-2 truncate text-sm text-foreground/75 first-letter:uppercase", isNew && "sm:mt-3")}>
          {!isNew && !record && <span className="max-sm:hidden">{percent(progress)} ranked, </span>}
          {left}
        </p>
        <Link
          to={`/playlists/${playlist.playlist_id}/duel`}
          state={{ from: "/" }}
          aria-label={`Rank ${playlist.title}`}
          className={cn(buttonVariants(), "mt-3 sm:mt-4")}
        >
          <DuelIcon className="size-6" /> {isNew ? "Start ranking" : "Keep ranking"}
        </Link>
      </div>
    </article>
  );
}

/** One line: its cover goes on with the duels, the rest opens the ranking. Two are enough on a phone. */
function Other({ playlist }: { playlist: Playlist }) {
  const { next } = recordOf(playlist);
  return (
    <li className="group relative flex items-center gap-3 rounded-2xl bg-card p-2.5 transition-colors hover:bg-muted max-sm:nth-[n+3]:hidden">
      <RankCover playlist={playlist} isSmall className="z-10" coverClassName="size-16 rounded-xl" />
      <div className="min-w-0 flex-1">
        <Link
          to={`/playlists/${playlist.playlist_id}`}
          data-tip={playlist.title}
          className="block truncate font-semibold after:absolute after:inset-0 after:rounded-2xl"
        >
          {playlist.title}
        </Link>
        <p className="truncate text-sm text-muted-foreground">{authorOf(playlist)}</p>
        <p className="truncate text-sm text-muted-foreground">
          {plural(duelsLeft(playlist), "duel")} to {next?.name}
        </p>
      </div>
      <RankingBadge playlist={playlist} className="relative mr-0.5 shrink-0 bg-transparent shadow-none" />
    </li>
  );
}
