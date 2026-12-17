import { useQuery } from "@tanstack/react-query";
import { ArrowLeftIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { Avatar, profilePath } from "@/components/avatar";
import { buttonVariants } from "@/components/ui/button";
import type { Playlist } from "@/lib/api";
import { cn } from "@/lib/cn";
import { playlistsQuery } from "@/lib/queries";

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

/** Says whose ranking this is, in the colours of their picture, and leads back to mine: in white, which goes with them all. */
export function WhoseRanking({ playlist: { owner }, mine }: { playlist: Playlist; mine: Playlist | undefined }) {
  const still = useReducedMotion();
  return (
    <motion.div
      initial={still ? false : { opacity: 0, scaleX: 0.6, y: -24 }}
      animate={{ opacity: 1, scaleX: 1, y: 0 }}
      transition={SPRING}
      className="relative isolate mb-7 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 overflow-hidden rounded-2xl bg-elevated p-3 sm:pr-4"
    >
      <div className="pointer-events-none absolute inset-0 -z-10 opacity-45 blur-2xl saturate-150" aria-hidden>
        <Avatar person={owner} className="absolute top-1/2 left-0 size-full -translate-y-1/2 scale-125 rounded-none object-cover" />
      </div>
      <p className="flex min-w-0 items-center gap-3 text-lg font-bold">
        <motion.span
          initial={still ? false : { scale: 2.4, rotate: -14 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ ...SPRING, damping: 16, delay: 0.08 }}
          className="shrink-0 rounded-full ring-2 ring-foreground"
        >
          <Avatar person={owner} className="size-11" />
        </motion.span>
        <span className="min-w-0 truncate">
          <Link to={profilePath(owner.username)} className="hover:underline">{owner.username}</Link>’s ranking
        </span>
      </p>
      {mine && (
        <Link to={`/playlists/${mine.playlist_id}`} state={BACK} className={cn(buttonVariants({ variant: "light" }), "max-sm:w-full")}>
          <ArrowLeftIcon /> Back to mine
        </Link>
      )}
    </motion.div>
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
