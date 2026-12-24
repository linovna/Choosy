import { useQuery } from "@tanstack/react-query";
import { ArrowLeftIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { Avatar } from "@/components/avatar";
import { buttonVariants } from "@/components/ui/button";
import type { Person, Playlist } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { profilePath } from "@/lib/profile-path";
import { playlistsQuery } from "@choosy/shared/queries";
import { useSameSection } from "@/lib/use-section";

const SPRING = { type: "spring", stiffness: 260, damping: 24 } as const;
/** What the way back leaves for the page of my ranking: it comes in from the other side. */
const BACK = { back: true };

/** My own ranking of the music on the page, when the page shows that of someone else. */
export function useMine({ kind, deezer_id, role }: Playlist) {
  const { data } = useQuery(playlistsQuery);
  if (role !== "viewer") return undefined;
  const same = data?.filter((p) => p.kind === kind && p.deezer_id === deezer_id) ?? [];
  return same.find((p) => p.role === "owner") ?? same[0];
}

/** A picture and a few words over the page, in the colours of the picture. */
export function RankingBanner({ person, title, detail, children }: { person: Person; title: ReactNode; detail?: ReactNode; children?: ReactNode }) {
  const still = useReducedMotion();
  return (
    <motion.div
      initial={still ? false : { opacity: 0, scaleX: 0.6, y: -24 }}
      animate={{ opacity: 1, scaleX: 1, y: 0 }}
      transition={SPRING}
      className="relative isolate mb-5 flex items-center justify-between gap-2 overflow-hidden sm:mb-7 sm:gap-4 rounded-2xl bg-elevated p-3 sm:pr-4"
    >
      <div className="pointer-events-none absolute inset-0 -z-10 opacity-45 blur-2xl saturate-150" aria-hidden>
        <Avatar person={person} className="absolute top-1/2 left-0 size-full -translate-y-1/2 scale-125 rounded-none object-cover" />
      </div>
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
    </motion.div>
  );
}

/** Says whose ranking this is, and leads back to mine: in white, which goes with all the colours. */
export function WhoseRanking({ playlist: { owner }, mine }: { playlist: Playlist; mine: Playlist | undefined }) {
  const to = useSameSection();
  return (
    <RankingBanner
      person={owner}
      title={
        <>
          <Link to={profilePath(owner)} className="hover:underline">{owner.username}</Link>’s ranking
        </>
      }
    >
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
