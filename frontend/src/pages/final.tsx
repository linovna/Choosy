import { useQuery } from "@tanstack/react-query";
import { ArrowLeftIcon, ImageIcon, TrophyIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { BackLink } from "@/components/back-button";
import { DuelIcon } from "@/components/brand";
import { Cover } from "@/components/cover";
import { EmptyState, ErrorState, RankingProgress, Skeleton } from "@/components/feedback";
import { HOW_PATH, HowWord } from "@/components/how-link";
import { Halo } from "@/components/halo";
import { BigMascot, type MascotHandle } from "@/components/mascot";
import { PlayableCover } from "@/components/media";
import { StoryDialog } from "@/components/story-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Final, Track } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@choosy/shared/cover-size";
import { describe, FAVOURITES, isWaiting, playersOf, titleOf, toOpen } from "@choosy/shared/final";
import { finalDuels } from "@/lib/final";
import { player } from "@/lib/player";
import { t } from "@choosy/shared/i18n";
import { profilePath } from "@choosy/shared/profile-path";
import { finalQuery, useMe } from "@choosy/shared/queries";
import { favouritesStory } from "@choosy/shared/story";
import { DuelScreen } from "@/pages/duel";

/** The songs that stand out most in all one's rankings meet here, and the first five go on the profile. */
export function FinalPage() {
  const { data: final, error, refetch } = useQuery(finalQuery);
  const [source] = useState(finalDuels);
  const [started, setStarted] = useState(false);

  // One that was left halfway goes on at once.
  const isNew = final && isWaiting(final) && (final.progress === 0 || final.is_decided);
  if (!final || final.rankings_needed > 0 || (isNew && !started)) {
    return (
      <Frame cover={final?.finalists[0]?.track.cover_url}>
        {final ? (
          isNew ? <Opening final={final} onStart={() => setStarted(true)} /> : <Closed final={final} />
        ) : error ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : (
          <Skeleton className="h-64 w-full max-w-2xl" />
        )}
      </Frame>
    );
  }

  return (
    <DuelScreen
      source={source}
      title={t("The final")}
      back="/"
      pause={(keepGoing) => <Result final={final} onKeepGoing={keepGoing} />}
      header={
        <>
          <p className="truncate text-sm font-semibold">{t("The final")}</p>
          <RankingProgress value={final.progress} className="mt-1.5" />
        </>
      }
    />
  );
}

/** A page of the final without a duel. */
function Frame({ cover, children }: { cover?: string | null; children: ReactNode }) {
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/";
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <title>{t("The final · Choosy")}</title>
      <Glow cover={cover} />
      <header className="p-3 sm:p-5">
        <BackLink to={from} aria-label={t("Back")} className={buttonVariants({ variant: "ghost", size: "icon" })}>
          <ArrowLeftIcon />
        </BackLink>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center px-4 pb-8">{children}</main>
    </div>
  );
}

/** The colours of a cover, over the top of the window. */
function Glow({ cover }: { cover: string | null | undefined }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-3/4 overflow-hidden mask-b-from-20%" aria-hidden>
      <Halo src={cover} opacity={0.4} />
    </div>
  );
}

function Closed({ final }: { final: Final }) {
  return (
    <EmptyState
      icon={<TrophyIcon />}
      title={t("Your final is not open yet")}
      action={<Link to="/music" className={buttonVariants()}>{t("Your music")}</Link>}
    >
      {t("Rank {albums}: the songs that <how>stand out most</how> will meet here.", {
        albums: toOpen(final),
        how: (words) => <HowWord to={`${HOW_PATH}#final`}>{words}</HowWord>,
      })}
    </EmptyState>
  );
}

/** Who takes part, before the first duel. */
function Opening({ final, onStart }: { final: Final; onStart: () => void }) {
  return (
    <div className="flex w-full max-w-3xl flex-col items-center gap-8 text-center">
      <div>
        <h1 className="text-4xl sm:text-6xl">{titleOf(final)}</h1>
        <p className="mx-auto mt-3 max-w-md text-balance text-muted-foreground sm:text-lg">{describe(final)}</p>
      </div>
      <ul className="flex flex-wrap justify-center gap-2.5 sm:gap-4">
        {playersOf(final).map(({ track, playlist_title }) => (
          <li key={track.track_id} data-tip={t("{title}, from {playlist}", { title: track.title, playlist: playlist_title })} className="w-[calc((100%-1.875rem)/4)] sm:w-[calc((100%-5rem)/6)]">
            <Cover src={thumbnail(track.cover_url)} className="w-full shadow-xl" />
            <p className="mt-1.5 truncate text-xs font-medium sm:text-sm">{track.title}</p>
          </li>
        ))}
      </ul>
      <Button size="lg" onClick={onStart}>
        <DuelIcon className="size-6" /> {t("Start")}
      </Button>
    </div>
  );
}

/** The five winners. The last answer shows first: their order may still be on its way. */
function Result({ final, onKeepGoing }: { final: Final; onKeepGoing: () => void }) {
  const { data: me } = useMe();
  const reduced = useReducedMotion();
  const eyes = useRef<MascotHandle>(null);
  const [making, setMaking] = useState(false);
  useEffect(() => {
    eyes.current?.play("delight");
    return () => player.stop();
  }, []);

  const [first, ...others] = final.is_over ? final.finalists.slice(0, FAVOURITES).map((f) => f.track) : [];
  return (
    <div className="flex w-full max-w-4xl flex-col items-center gap-6 sm:gap-8" onPointerDown={(event) => event.stopPropagation()}>
      <Glow cover={first?.cover_url} />
      <div className="flex flex-col items-center gap-4 text-center">
        <BigMascot ref={eyes} className="h-12 sm:h-16" />
        <h1 className="text-3xl sm:text-5xl">{t("Your five favourites")}</h1>
      </div>
      {first ? (
        <ol className="grid w-full grid-cols-2 gap-3 sm:w-auto sm:grid-cols-[18rem_11rem_11rem] sm:gap-5">
          {[first, ...others].map((track, i) => (
            <motion.li
              key={track.track_id}
              initial={{ opacity: 0, y: reduced ? 0 : 24 }}
              animate={{ opacity: 1, y: 0 }}
              // From the fifth to the first.
              transition={{ delay: 0.12 * (others.length - i), type: "spring", stiffness: 260, damping: 28 }}
              className={cn("min-w-0", i === 0 && "max-sm:col-span-2 max-sm:mx-auto max-sm:w-3/5 sm:row-span-2")}
            >
              <Winner track={track} place={i + 1} />
            </motion.li>
          ))}
        </ol>
      ) : (
        <Skeleton className="h-96 w-full sm:w-[42.5rem]" />
      )}
      <div className="flex flex-wrap justify-center gap-3">
        {me && !me.is_guest ? (
          <Link to={profilePath(me)} className={buttonVariants({ size: "lg" })}>
            {t("See your profile")}
          </Link>
        ) : (
          <Link to="/music" className={buttonVariants({ size: "lg" })}>
            {t("Your music")}
          </Link>
        )}
        <Button variant="secondary" size="lg" onClick={onKeepGoing}>
          {t("Keep going")}
        </Button>
        {first && (
          <Button variant="secondary" size="lg" onClick={() => setMaking(true)}>
            <ImageIcon /> {t("Make a story")}
          </Button>
        )}
      </div>
      {first && <StoryDialog open={making} onOpenChange={setMaking} url={window.location.origin} stories={[favouritesStory({ tracks: [first, ...others] })]} />}
    </div>
  );
}

function Winner({ track, place }: { track: Track; place: number }) {
  const isFirst = place === 1;
  return (
    <>
      <PlayableCover track={track} className="shadow-2xl" />
      <div className={cn("mt-2 flex items-baseline gap-2", isFirst && "sm:mt-4 sm:gap-3")}>
        <span className={cn("font-display text-xl font-extrabold tabular-nums", isFirst && "text-3xl text-primary-text sm:text-5xl")}>{place}</span>
        <div className="min-w-0">
          <p className={cn("truncate font-semibold", isFirst && "text-lg sm:text-2xl")} data-tip={track.title}>
            {track.title}
          </p>
          <p className="truncate text-sm text-muted-foreground">{track.artist}</p>
        </div>
      </div>
    </>
  );
}
