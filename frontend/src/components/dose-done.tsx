import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { DuelIcon } from "@/components/brand";
import { MascotSymbol, type MascotHandle } from "@/components/mascot";
import { Cover } from "@/components/media";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Playlist } from "@/lib/api";
import { authorOf } from "@/lib/kinds";
import { playlistsQuery } from "@/lib/queries";

const SUGGESTIONS = 3;
/** The server starts a new session after this long: the playlist can be suggested again. */
const REST_MS = 60 * 60 * 1000;
/** When each playlist had its dose, so that two of them do not suggest each other in turn. */
const doneAt = new Map<number, number>();

/** What to rank instead: the same kind first, then the least ranked. */
function suggestionsFor(playlistId: number, playlists: Playlist[]) {
  const current = playlists.find((p) => p.playlist_id === playlistId);
  const rested = (p: Playlist) => Date.now() - (doneAt.get(p.playlist_id) ?? -Infinity) > REST_MS;
  return playlists
    .filter((p) => p.playlist_id !== playlistId && p.nb_tracks >= 2 && rested(p))
    .sort(
      (a, b) =>
        Number(b.kind === current?.kind) - Number(a.kind === current?.kind) || a.placement_progress - b.placement_progress,
    )
    .slice(0, SUGGESTIONS);
}

interface DoseDoneProps {
  playlistId: number;
  onKeepGoing: () => void;
  /** The undo button, when there is something to undo. */
  undo: ReactNode;
}

/** The tracks were heard enough for now: the eyes suggest something else, and one can still go on. */
export function DoseDone({ playlistId, onKeepGoing, undo }: DoseDoneProps) {
  const { data: playlists } = useQuery(playlistsQuery);
  const location = useLocation();
  const reduced = useReducedMotion();
  const eyes = useRef<MascotHandle>(null);

  useEffect(() => {
    doneAt.set(playlistId, Date.now());
    eyes.current?.play("suggest");
  }, [playlistId]);

  const title = playlists?.find((p) => p.playlist_id === playlistId)?.title;
  const suggestions = playlists && suggestionsFor(playlistId, playlists);

  return (
    <motion.section
      initial={{ opacity: 0, y: reduced ? 0 : 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 28 }}
      className="flex w-full max-w-2xl flex-col items-center gap-8 text-center"
    >
      <MascotSymbol ref={eyes} life="lively" follow className="h-24 sm:h-32" />
      <div>
        <h1 className="text-3xl sm:text-5xl">Time for something else?</h1>
        <p className="mt-3 line-clamp-2 min-h-6 text-muted-foreground">{title && `You've had your dose of ${title} for now.`}</p>
      </div>
      {suggestions && suggestions.length > 0 && (
        <ul className="flex w-full justify-center gap-3 sm:gap-6">
          {suggestions.map((p) => (
            <li key={p.playlist_id} className="w-1/3 max-w-44 min-w-0">
              <Link
                to={`/playlists/${p.playlist_id}/duel`}
                // Back still leads to where the visitor came from.
                state={location.state}
                aria-label={`Rank ${p.title}`}
                title={p.title}
                className="group block rounded-cover focus-visible:outline-offset-4"
              >
                <div className="relative">
                  <Cover
                    src={p.picture_big ?? p.picture_med}
                    className="w-full transition duration-300 ease-out-soft group-hover:brightness-75"
                  />
                  <span className="absolute right-2 bottom-2 grid size-9 place-items-center rounded-full bg-foreground text-page shadow-lg sm:size-11">
                    <DuelIcon className="size-6 sm:size-7" />
                  </span>
                </div>
                <p className="mt-2.5 truncate text-sm font-semibold sm:text-base">{p.title}</p>
                <p className="truncate text-sm text-muted-foreground">{authorOf(p)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center gap-3">
        {undo}
        {suggestions?.length === 0 && (
          <Link to="/" className={buttonVariants({ size: "lg" })}>
            Your music
          </Link>
        )}
        <Button variant="secondary" size="lg" onClick={onKeepGoing}>
          Keep going
        </Button>
      </div>
    </motion.section>
  );
}
