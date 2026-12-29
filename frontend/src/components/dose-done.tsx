import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { DuelIcon } from "@/components/brand";
import { BigMascot, type MascotHandle } from "@/components/mascot";
import { RankCover } from "@/components/rank-cover";
import { NewSkins } from "@/components/new-skins";
import { OpenShare, ShareDialog } from "@/components/share-button";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Playlist } from "@choosy/shared/api";
import { doses, isFirstSet } from "@choosy/shared/doses";
import { invitationTo, isWaiting } from "@choosy/shared/final";
import { t } from "@choosy/shared/i18n";
import { authorOf } from "@choosy/shared/kinds";
import { finalQuery, playlistsQuery, useMe } from "@choosy/shared/queries";
import { drawSuggestions } from "@choosy/shared/suggestions";

function suggestionsFor(playlistId: number, playlists: Playlist[]) {
  return drawSuggestions(
    playlists.find((p) => p.playlist_id === playlistId),
    playlists.filter((p) => p.playlist_id !== playlistId && p.nb_tracks >= 2 && !doses.isResting(p.playlist_id)),
  );
}

interface DoseDoneProps {
  playlistId: number;
  onKeepGoing: () => void;
}

/** Enough of this playlist for now: the eyes suggest something else, and one can still go on. */
export function DoseDone({ playlistId, onKeepGoing }: DoseDoneProps) {
  const { data: playlists } = useQuery(playlistsQuery);
  const { data: final } = useQuery(finalQuery);
  const location = useLocation();
  const reduced = useReducedMotion();
  const eyes = useRef<MascotHandle>(null);

  useEffect(() => {
    eyes.current?.play("suggest");
  }, [playlistId]);

  const { data: me } = useMe();
  const [sharing, setSharing] = useState(false);
  const playlist = playlists?.find((p) => p.playlist_id === playlistId);
  const title = playlist?.title;
  // Drawn once for each pause: they must not change under the pointer when the playlists are read again.
  const [drawn, setDrawn] = useState<{ playlistId: number; isFirst: boolean; suggestions: Playlist[] }>();
  if (playlists && drawn?.playlistId !== playlistId) {
    setDrawn({ playlistId, isFirst: !!playlist && isFirstSet(playlist, playlists), suggestions: suggestionsFor(playlistId, playlists) });
  }
  const suggestions = drawn?.suggestions;
  const isFirst = drawn?.isFirst;
  useEffect(() => {
    if (isFirst === false) doses.done(playlistId);
  }, [playlistId, isFirst]);

  return (
    <motion.section
      initial={{ opacity: 0, y: reduced ? 0 : 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 28 }}
      className="flex w-full max-w-2xl flex-col items-center gap-8 text-center"
    >
      <BigMascot ref={eyes} className="h-24 sm:h-32" />
      <div>
        <h1 className="text-3xl sm:text-5xl">{isFirst ? t("A good start") : t("Time for something else?")}</h1>
        <p className="mt-3 line-clamp-2 min-h-6 text-muted-foreground">{isFirst ? t("A few duels at a time are enough: your ranking gets more precise each time you come back.") : title && t("You've had your dose of {title} for now.", { title })}</p>
      </div>
      <NewSkins className="-my-2" />
      {suggestions && suggestions.length > 0 && (
        <ul className="flex w-full justify-center gap-3 sm:gap-6">
          {suggestions.map((p) => (
            <li key={p.playlist_id} className="w-1/3 max-w-44 min-w-0">
              {/* Back still leads to where the visitor came from. */}
              <RankCover playlist={p} state={location.state} coverClassName="w-full" />
              <div className="relative pt-2.5">
                <Link
                  to={`/playlists/${p.playlist_id}`}
                  className="block truncate text-sm font-semibold after:absolute after:inset-0 after:rounded-lg sm:text-base"
                >
                  {p.title}
                </Link>
                <p className="truncate text-sm text-muted-foreground">{authorOf(p)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-center gap-3">
        {final && isWaiting(final) && (
          <Link to="/final" state={location.state} className={buttonVariants({ size: "lg" })}>
            <DuelIcon className="size-6" /> {invitationTo(final)}
          </Link>
        )}
        {suggestions?.length === 0 && !(final && isWaiting(final)) && (
          <Link to="/music" className={buttonVariants({ size: "lg" })}>
            {t("Your music")}
          </Link>
        )}
        <Button variant="secondary" size="lg" onClick={onKeepGoing}>
          {t("Keep going")}
        </Button>
        {playlist && me?.is_guest === false && (
          <OpenShare onClick={() => setSharing(true)} />
        )}
      </div>
      {playlist && <ShareDialog playlist={playlist} open={sharing} onOpenChange={setSharing} />}
    </motion.section>
  );
}
