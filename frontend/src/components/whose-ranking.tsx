import { ArrowLeftIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { Avatar } from "@/components/avatar";
import { buttonVariants } from "@/components/ui/button";
import type { Person, Playlist } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { profilePath } from "@/lib/profile-path";
import { Below, Compared, CompareLink, useRival } from "@/components/compare";
import { useSameSection } from "@/lib/use-section";
import { useWideScreen } from "@/lib/wide-screen";

const SPRING = { type: "spring", stiffness: 260, damping: 24 } as const;
/** What the way back leaves for the page of my ranking: it comes in from the other side. */
const BACK = { back: true };

/** A picture and a few words over the page, in the colours of the picture. */
export function RankingBanner({ person, title, detail, children, below }: { person: Person; title: ReactNode; detail?: ReactNode; children?: ReactNode; below?: ReactNode }) {
  const still = useReducedMotion();
  return (
    <motion.div
      initial={still ? false : { opacity: 0, scaleX: 0.6, y: -24 }}
      animate={{ opacity: 1, scaleX: 1, y: 0 }}
      transition={SPRING}
      className="relative isolate mb-5 overflow-hidden rounded-2xl bg-elevated p-3 sm:mb-7 sm:pr-4"
    >
      <div className="pointer-events-none absolute inset-0 -z-10 opacity-45 blur-2xl saturate-150" aria-hidden>
        <Avatar person={person} className="absolute top-1/2 left-0 size-full -translate-y-1/2 scale-125 rounded-none object-cover" />
      </div>
      <div className="flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex min-w-0 items-center gap-3">
          {/* From one person to another, the face changes without a jolt. */}
          <motion.span
            key={person.user_id}
            initial={still ? false : { scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="shrink-0"
          >
            <Link
              to={profilePath(person)}
              aria-label={`Profile of ${person.username}`}
              data-tip="See profile"
              className="block rounded-full ring-2 ring-foreground transition-transform hover:scale-105"
            >
              <Avatar person={person} className="size-11" />
            </Link>
          </motion.span>
          <div className="min-w-0">
            <p className="line-clamp-2 leading-tight font-bold wrap-break-word sm:text-lg">{title}</p>
            {detail && <p className="mt-0.5 text-[0.8125rem] leading-tight text-foreground/80 sm:text-sm">{detail}</p>}
          </div>
        </div>
        {children}
      </div>
      {below}
    </motion.div>
  );
}

/** Says whose ranking this is, and leads back to mine: in white, which goes with all the colours. */
export function WhoseRanking({ playlist, playlist: { owner }, mine }: { playlist: Playlist; mine: Playlist | undefined }) {
  const to = useSameSection();
  const { rival } = useRival(playlist);
  const wide = useWideScreen();
  const compare = mine && mine.nb_comparisons > 0 && playlist.nb_comparisons > 0 && !rival && (
    <CompareLink to={`/playlists/${playlist.playlist_id}?with=mine`}>Compare with mine</CompareLink>
  );
  return (
    <RankingBanner
      person={owner}
      title={
        <>
          <Link to={profilePath(owner)} className="hover:underline">{owner.username}</Link>’s ranking
        </>
      }
      below={rival ? <Compared to={`/playlists/${playlist.playlist_id}`}>your ranking</Compared> : !wide && compare && <Below>{compare}</Below>}
    >
      {wide && compare && <span className="ml-auto">{compare}</span>}
      {mine && (
        <Link to={to(mine.playlist_id)} state={BACK} aria-label="Back to mine" className={cn(buttonVariants({ variant: "light" }), "max-sm:px-4")}>
          <ArrowLeftIcon /> <span className="max-sm:hidden">Back to mine</span><span className="sm:hidden">Mine</span>
        </Link>
      )}
    </RankingBanner>
  );
}

/** The ranking of someone else comes in from the right, and mine from the left on the way back. The music stays in place. */
export function ComesIn({ playlist, children }: { playlist: Playlist; children: ReactNode }) {
  const still = useReducedMotion();
  const back = (useLocation().state as typeof BACK | null)?.back === true;
  const from = playlist.role === "viewer" ? 72 : back ? -72 : 0;
  return (
    <motion.div initial={still || from === 0 ? false : { opacity: 0, x: from }} animate={{ opacity: 1, x: 0 }} transition={{ ...SPRING, delay: 0.1 }}>
      {children}
    </motion.div>
  );
}
