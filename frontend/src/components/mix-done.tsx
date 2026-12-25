import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { DuelIcon } from "@/components/brand";
import { RankingProgress } from "@/components/feedback";
import { BigMascot, type MascotHandle } from "@/components/mascot";
import { TrackRow } from "@/components/media";
import { NewSkins } from "@/components/new-skins";
import { RankCover } from "@/components/rank-cover";
import { RankingBadge } from "@/components/ranking-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { percent, plural } from "@choosy/shared/format";
import { recapOf, type MixAnswer, type MixRanking } from "@choosy/shared/mix";
import { recordOf } from "@choosy/shared/ranking";

/** The others did not move much. */
const MOST_RANKINGS = 6;

/** The end of a mix: what it changed, and another one to go on with. */
export function MixDone({ answers, onAnother }: { answers: MixAnswer[]; onAnother: () => void }) {
  const reduced = useReducedMotion();
  const eyes = useRef<MascotHandle>(null);
  useEffect(() => eyes.current?.play("delight"), []);
  const { rankings, risers } = recapOf(answers);
  const others = rankings.length - MOST_RANKINGS;
  return (
    <motion.section
      initial={{ opacity: 0, y: reduced ? 0 : 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 28 }}
      className="flex w-full max-w-3xl flex-col items-center gap-6 sm:gap-8"
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <BigMascot ref={eyes} className="h-14 sm:h-20" />
        <div>
          <h1 className="text-3xl sm:text-5xl">That was your mix</h1>
          <p className="mt-2 text-muted-foreground sm:text-lg">
            {plural(answers.length, "duel")} in {plural(rankings.length, "ranking")}
          </p>
        </div>
        <NewSkins />
      </div>
      <section aria-label="Rankings" className="w-full">
        <ul className="grid gap-3 sm:grid-cols-2">
          {rankings.slice(0, MOST_RANKINGS).map((ranking) => (
            <Ranking key={ranking.after.playlist_id} {...ranking} />
          ))}
        </ul>
        {others > 0 && <p className="mt-3 text-center text-sm text-muted-foreground">and {plural(others, "other")}</p>}
      </section>
      {risers.length > 0 && (
        <section aria-labelledby="risers" className="w-full">
          <h2 id="risers" className="mb-3 text-xl">Songs on the rise</h2>
          <ul className="grid gap-3 sm:grid-cols-3">
            {risers.map(({ track, playlist, gain }) => (
              <TrackRow key={`${playlist.playlist_id}-${track.track_id}`} track={track} detail={`+${Math.round(gain)} in ${playlist.title}`} />
            ))}
          </ul>
        </section>
      )}
      <div className="flex flex-wrap justify-center gap-3">
        <Button size="lg" onClick={onAnother}>
          <DuelIcon className="size-6" /> Another mix
        </Button>
        <Link to="/music" className={buttonVariants({ variant: "secondary", size: "lg" })}>
          Your music
        </Link>
      </div>
    </motion.section>
  );
}

function Ranking({ after, duels, record }: MixRanking) {
  const { next, progress } = recordOf(after);
  return (
    <li className="group relative flex items-center gap-3 rounded-2xl bg-card/80 p-2.5 transition-colors hover:bg-muted">
      <RankCover playlist={after} isSmall state={{ from: "/" }} className="z-10" coverClassName="size-16 rounded-xl" />
      <div className="min-w-0 flex-1">
        <Link to={`/playlists/${after.playlist_id}`} className="block truncate font-semibold after:absolute after:inset-0 after:rounded-2xl">
          {after.title}
        </Link>
        <p className="truncate text-sm text-muted-foreground">
          {record ? (
            <span className="font-semibold text-primary-text">New {record} record</span>
          ) : (
            <>
              {plural(duels, "duel")}
              {next && `, ${percent(progress)} of the way to ${next.name}`}
            </>
          )}
        </p>
        {next && <RankingProgress value={progress} towards={next.name} className="mt-2" />}
      </div>
      <RankingBadge playlist={after} className="relative mr-0.5 size-8 shrink-0 sm:size-9" />
    </li>
  );
}
