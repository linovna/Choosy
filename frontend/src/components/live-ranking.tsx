import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { Cover } from "@/components/cover";
import type { Pair, RankingMove } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { usePreference } from "@/lib/preferences";
import { thumbnail } from "@choosy/shared/cover-size";
import { plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { stepsOf, type Step } from "@choosy/shared/ranking-move";
import { useLargeScreen } from "@/lib/wide-screen";

interface LiveRankingProps {
  /** The last duel, and what it changed. None at first. */
  last: { duel: Pair; move: RankingMove } | null;
  /** Whose ranking it is, when the next duel may come from another one. */
  title?: ReactNode;
}

/**
 * The ranking as it is after the last duel, under the next one: whoever is curious looks at it, and nobody waits for it.
 * All the figures come from the server, the same as on the page of the ranking.
 */
export function LiveRanking({ last, title }: LiveRankingProps) {
  // Five tracks in a row, or three.
  const reach = useLargeScreen() ? 2 : 1;
  return (
    <section aria-label={t("Your ranking")} className="relative mb-3 overflow-x-clip mask-x-from-90%">
      {title !== undefined && <p className="h-5 truncate px-6 text-center text-xs text-muted-foreground">{last && title}</p>}
      <div className="relative h-27 sm:h-20">
        {last ? (
          <Row key={`${last.duel.track_a.track.track_id}-${last.duel.track_b.track.track_id}`} {...last} reach={reach} />
        ) : (
          <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-muted-foreground">
            {t("Your ranking moves here as you choose")}
          </p>
        )}
      </div>
    </section>
  );
}

function Row({ duel, move, reach }: { duel: Pair; move: RankingMove; reach: number }) {
  const showRatings = usePreference("showRatings");
  const [a, b] = [duel.track_a.track.track_id, duel.track_b.track.track_id];
  const other = move.track_id === a ? b : a;
  const steps = stepsOf(move, other, reach);
  const chosen = steps.find((step) => step.track.track_id === move.track_id)!;
  return (
    <>
      <p className="sr-only" role="status">
        {t("{title}: number {place}", { title: chosen.track.title, place: chosen.place }) + (showRatings ? `, ${plural(Math.round(chosen.elo_rating), "point", "points", String)}` : "")}
      </p>
      <ol>
        {steps.map((step) => (
          <Place key={step.track.track_id} step={step} isChosen={step === chosen} isPlaying={step === chosen || step.track.track_id === other} />
        ))}
      </ol>
    </>
  );
}

function Place({ step, isChosen, isPlaying }: { step: Step; isChosen: boolean; isPlaying: boolean }) {
  const reduced = useReducedMotion();
  const showRatings = usePreference("showRatings");
  const { track, matches_played, place, place_before, rating_before, elo_rating } = step;
  // Before its first duel, a track has no place of its own.
  const climbed = isPlaying && matches_played > 1 ? place_before - place : 0;
  const isKnown = matches_played > 0;
  return (
    <motion.li
      initial={reduced ? false : { x: `${step.from * 100}%`, opacity: 0.4 }}
      animate={{ x: `${step.to * 100}%`, opacity: 1 }}
      transition={{ x: { type: "spring", stiffness: 170, damping: 24 }, opacity: { duration: 0.2 } }}
      className={cn("absolute top-2 left-1/2 -ml-14.5 w-29 px-1 sm:-ml-26 sm:w-52 sm:px-1.5", isChosen && "z-10")}
    >
      <div
        className={cn(
          "relative grid justify-center gap-x-2 gap-y-1 rounded-xl px-1.5 py-2 max-sm:grid-cols-[auto_auto] sm:grid-cols-[1.75rem_2.75rem_minmax(0,1fr)] sm:items-center sm:gap-x-2.5 sm:px-2",
          isChosen && "bg-elevated",
          !isPlaying && "opacity-55",
        )}
      >
        <span className={cn("self-center text-right font-display text-lg font-extrabold tabular-nums", !isChosen && "text-muted-foreground")}>
          {isKnown ? place : "–"}
        </span>
        <Cover src={thumbnail(track.cover_url)} className="size-10 rounded-md sm:size-11" />
        <div className="min-w-0 text-[0.8125rem] leading-snug max-sm:col-span-2 max-sm:w-24 max-sm:text-center">
          <p className="truncate font-semibold" data-tip={track.title}>
            {track.title}
          </p>
          {showRatings && (
            <p className="font-medium text-muted-foreground tabular-nums">
              {isKnown ? Math.round(elo_rating) : "–"} {isPlaying && <Gain before={rating_before} after={elo_rating} />}
            </p>
          )}
        </div>
        {climbed !== 0 && (
          <span
            className={cn(
              "absolute -top-2 right-1.5 animate-in rounded-full px-2 text-xs leading-5 font-bold text-page tabular-nums delay-200 duration-200 fill-mode-backwards zoom-in-50",
              climbed > 0 ? "bg-success" : "bg-destructive",
            )}
            aria-label={climbed > 0 ? t("up {n}", { n: climbed }) : t("down {n}", { n: -climbed })}
          >
            {climbed > 0 ? `▲ ${climbed}` : `▼ ${-climbed}`}
          </span>
        )}
      </div>
    </motion.li>
  );
}

function Gain({ before, after }: { before: number; after: number }) {
  const change = Math.round(after) - Math.round(before);
  return (
    <span className={cn("font-bold", change > 0 ? "text-success" : change < 0 && "text-destructive")}>
      {change > 0 ? `+${change}` : change < 0 ? `−${-change}` : "="}
    </span>
  );
}
