import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense, type ReactNode } from "react";
import { Link } from "react-router";
import { DuelIcon } from "@/components/brand";
import { Cover } from "@/components/cover";
import { Skeleton } from "@/components/feedback";
import { FirstRanking } from "@/components/first-ranking";
import { Halo } from "@/components/halo";
import { buttonVariants } from "@/components/ui/button";
import type { FriendActivity, Playlist } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { describe, invitationTo, isWaiting } from "@choosy/shared/final";
import { t } from "@choosy/shared/i18n";
import { orReload } from "@/lib/load-app";
import { finalQuery } from "@choosy/shared/queries";

// With the list of albums that take their turn each week.
const Highlights = lazy(async () => ({ default: (await orReload(import("@/components/highlights"))).Highlights }));

/** The covers of the mix are rather those that the page does not show just below. */
const SHOWN_BELOW = 6;

interface HomeLeadProps {
  started: Playlist[];
  playlists: Playlist[];
  /** The only ranking there is, when there is nothing to mix. */
  single: Playlist | undefined;
  friends: FriendActivity[] | undefined;
}

/**
 * The first thing to do, large, then what happens now next to it. Usually the mix; a final never played, or left halfway,
 * takes its place, and the mix goes next to it. New challengers of a final already played stay on the side.
 */
export function HomeLead({ started, playlists, single, friends }: HomeLeadProps) {
  const { data: final, isPending, failureCount } = useQuery(finalQuery);
  // It decides what comes first. If it fails, the page does without.
  if (isPending && failureCount === 0) return <LeadSkeleton />;

  const waiting = final && isWaiting(final) ? final : undefined;
  const isFinalFirst = waiting !== undefined && !waiting.is_decided;
  const below = new Set(started.slice(0, SHOWN_BELOW));
  const isPlayed = (p: Playlist) => Number(p.nb_comparisons > 0);
  const others = playlists.filter((p) => p.nb_tracks >= 2 && !below.has(p)).sort((a, b) => isPlayed(b) - isPlayed(a));
  const mix = single ? [] : different([...others, ...below].map((p) => p.picture_big ?? p.picture_med));
  const challenged = isFinalFirst ? undefined : waiting;
  const besides = isFinalFirst && !single ? mix : undefined;
  // One thing only next to it: side by side as soon as there is room for two.
  const isPair = !challenged && !besides;
  return (
    <div className={cn("mb-9 grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]", isPair && "md:max-xl:grid-cols-2")}>
      <div className="@container/lead grid">
        {isFinalFirst ? (
          <Lead title={t("The final")} detail={describe(waiting)} covers={different(waiting.finalists.map((f) => f.track.cover_url))}>
            <Link to="/final" state={{ from: "/" }} className={LEAD_BUTTON}>
              <DuelIcon className="size-6" /> {invitationTo(waiting)}
            </Link>
          </Lead>
        ) : single ? (
          <FirstRanking playlist={single} />
        ) : (
          <Lead title={t("Your mix")} detail={t("Duels from all your music")} covers={mix}>
            <Link to="/mix" viewTransition state={{ from: "/" }} aria-label={t("Start your mix")} className={LEAD_BUTTON}>
              <DuelIcon className="size-6" /> {t("Start")}
            </Link>
          </Lead>
        )}
      </div>
      <Suspense fallback={<Skeleton className={cn("h-36 rounded-3xl xl:h-auto", isPair && "md:h-auto")} />}>
        <Highlights challenged={challenged} mix={besides} friends={friends} isAlone={isPair} />
      </Suspense>
    </div>
  );
}

export const LeadSkeleton = () => <Skeleton className="mb-9 h-44 rounded-3xl sm:h-72 md:h-56 xl:h-80" />;

/** The first three pictures. Twice the same would look like a mistake. */
const different = (pictures: (string | null)[]) => [...new Set(pictures.filter((p) => p !== null))].slice(0, 3);

const LEAD_BUTTON = cn(buttonVariants(), "mt-4 @lg/lead:mt-6 @lg/lead:h-12 @lg/lead:px-7 @lg/lead:text-base");
const FAN = ["z-30", "z-20 scale-85", "z-10 scale-70"];

/** In the colours of its covers, spread like a hand of cards. */
function Lead({ title, detail, covers, children }: { title: string; detail: string; covers: string[]; children: ReactNode }) {
  return (
    <section
      aria-label={title}
      className="relative isolate flex items-center justify-between gap-4 overflow-hidden rounded-3xl bg-card p-5 @lg/lead:gap-6 @lg/lead:p-9 xl:min-h-80"
    >
      <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden>
        <Halo src={covers[0]} opacity={0.6} side="right" className="saturate-150" />
        <Halo src={covers[1]} opacity={0.5} side="left" className="saturate-150" />
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="text-3xl @lg/lead:text-4xl @2xl/lead:text-5xl">{title}</h2>
        <p className="mt-1.5 text-sm text-pretty text-foreground/75 @lg/lead:mt-3 @lg/lead:text-base">{detail}</p>
        {children}
      </div>
      <div className="flex shrink-0 items-center" aria-hidden>
        {covers.map((src, i) => (
          <div key={src} className={cn("origin-right not-first:-ml-18 @lg/lead:not-first:-ml-22 @2xl/lead:not-first:-ml-30", FAN[i])}>
            <Cover src={src} className="size-24 shadow-2xl @lg/lead:size-36 @2xl/lead:size-48" />
          </div>
        ))}
      </div>
    </section>
  );
}
