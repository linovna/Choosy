import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Avatar } from "@/components/avatar";
import { Cover } from "@/components/cover";
import { Halo } from "@/components/halo";
import { PreviewButton } from "@/components/media";
import { NotInterested } from "@/components/not-interested";
import { Button, buttonVariants } from "@/components/ui/button";
import type { DividingDuel, HomeToday, LovedSong, Playlist } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { player } from "@/lib/player";
import { thumbnail } from "@choosy/shared/cover-size";
import { partsOfDuel } from "@choosy/shared/duel-title";
import { divisionLine, divisionTitle, withMe, type Camp } from "@choosy/shared/home-today";
import { t } from "@choosy/shared/i18n";
import { HOME_TODAY } from "@choosy/shared/queries";
import { playlistDuels } from "@choosy/shared/use-duel";

const FACES = 4;

/** Under a title, a block with the colours of a cover. */
function Part({ title, cover, children }: { title: string; cover: string | null; children: ReactNode }) {
  return (
    <section aria-label={title} className="mb-9">
      <h2 className="mb-4 text-xl sm:text-2xl">{title}</h2>
      <div className="relative isolate overflow-hidden rounded-3xl bg-card p-4 sm:p-7">
        <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden>
          <Halo src={thumbnail(cover)} opacity={0.45} className="saturate-150" />
        </div>
        {children}
      </div>
    </section>
  );
}

/** The duel of the day that divides my friends, or everyone: one answers it here, and sees who is on the same side. */
export function Split({ duel, playlist }: { duel: DividingDuel; playlist: Playlist }) {
  const client = useQueryClient();
  const { track_a, track_b, playlist_id, chosen, comparison_id } = duel;
  const [a, b] = [track_a.track, track_b.track];
  const titles = partsOfDuel([a.title, b.title]);

  // The one heard first may have an advantage, which is measured.
  const firstHeard = useRef<Camp | undefined>(undefined);
  useEffect(
    () =>
      player.subscribe(() => {
        const heard = player.getPlayingTrackId();
        firstHeard.current ??= heard === a.track_id ? "A" : heard === b.track_id ? "B" : undefined;
      }),
    [a.track_id, b.track_id],
  );

  const show = (chosen: Camp | null, comparison_id: number | null) =>
    client.setQueriesData<HomeToday>({ queryKey: HOME_TODAY }, (today) => (today?.duel ? { ...today, duel: { ...today.duel, chosen, comparison_id } } : today));
  const failed = {
    onError: (error: Error) => {
      toast.error(error.message);
      void client.invalidateQueries({ queryKey: HOME_TODAY });
    },
  };
  // As any duel of this ranking.
  const source = playlistDuels(playlist_id);
  const answer = useMutation({
    mutationFn: async (result: Camp) => {
      player.stop();
      await client.cancelQueries({ queryKey: HOME_TODAY });
      show(result, null);
      return source.answer(client, { track_a_id: a.track_id, track_b_id: b.track_id, result, first_heard: firstHeard.current }, { track_a, track_b, isPause: false });
    },
    onSuccess: ({ change }, result) => show(result, change.comparison_id),
    ...failed,
  });
  const undo = useMutation({ mutationFn: (id: number) => source.undo(client, id), onSuccess: () => show(null, null), ...failed });

  return (
    <Part title={divisionTitle(duel)} cover={playlist.picture_med}>
      <div className="mx-auto grid max-w-3xl grid-cols-2 gap-3 sm:gap-5">
        {(["A", "B"] as const).map((side, i) => {
          const track = i ? b : a;
          const { name, more } = titles[i]!;
          const friends = chosen === side ? withMe(duel, side).slice(0, FACES) : [];
          return (
            <div key={side} className={cn("relative transition duration-300 ease-out-soft", chosen && chosen !== side && "scale-95 opacity-35 grayscale")}>
              <button
                type="button"
                disabled={chosen !== null || answer.isPending}
                aria-pressed={chosen === side}
                aria-label={t("Prefer {title} by {artist}", { title: track.title, artist: track.artist })}
                onClick={() => answer.mutate(side)}
                className="block w-full touch-manipulation rounded-cover transition-transform duration-300 ease-out-soft enabled:pointer-fine:hover:scale-[1.02]"
              >
                <Cover src={track.cover_url} className="w-full shadow-xl" />
                <span className="absolute inset-0 flex flex-col justify-end rounded-cover bg-linear-to-t from-page/95 via-page/60 via-35% to-transparent to-70% p-3 text-left sm:p-4">
                  <span className="line-clamp-3 font-display text-lg leading-[1.05] font-extrabold tracking-tight wrap-break-word sm:text-2xl">{name}</span>
                  {more && <span className="mt-0.5 line-clamp-1 text-sm">{more}</span>}
                  {playlist.kind !== "album" && <span className="mt-1 truncate text-sm text-foreground/75">{track.artist}</span>}
                </span>
                {chosen === side && <span className="absolute inset-0 rounded-cover ring-4 ring-primary" aria-hidden />}
              </button>
              {track.preview_url && <PreviewButton trackId={track.track_id} title={track.title} url={track.preview_url} className="absolute top-2.5 right-2.5" />}
              {friends.length > 0 && (
                <span className="pointer-events-none absolute top-2.5 left-2.5 flex -space-x-2.5" aria-hidden>
                  {friends.map((person) => (
                    <Avatar key={person.user_id} person={person} className="size-9 ring-2 ring-page sm:size-11" />
                  ))}
                </span>
              )}
            </div>
          );
        })}
      </div>
      <div className="mx-auto mt-4 flex min-h-10 max-w-3xl items-center justify-between gap-4">
        <p className="font-semibold" aria-live="polite">
          {divisionLine(duel, chosen)}
        </p>
        {chosen && comparison_id !== null && (
          <Button variant="secondary" size="sm" busy={undo.isPending} onClick={() => undo.mutate(comparison_id)}>
            {t("Undo")}
          </Button>
        )}
      </div>
    </Part>
  );
}

/** The favourite song of a friend, in music that I do not have: it is heard here. */
export function Loves({ song, onPutAway }: { song: LovedSong; onPutAway: () => void }) {
  const { friend, track, kind, deezer_id, title, playlist_id } = song;
  return (
    <Part title={t("{name} loves this one", { name: friend.username })} cover={track.cover_url}>
      <div className="flex items-center gap-6 sm:gap-8">
        <div className="relative shrink-0">
          <Cover src={track.cover_url} className="size-28 rounded-lg shadow-xl sm:size-36" />
          <Avatar person={friend} className="absolute -right-3 -bottom-2.5 size-11 ring-3 ring-page" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-3 font-display text-xl leading-tight font-extrabold tracking-tight wrap-break-word sm:text-3xl">{track.title}</p>
          <p className="mt-1 truncate text-sm text-foreground/75 sm:text-base">{track.artist}</p>
        </div>
        <div className="-mr-2 self-start">
          <NotInterested title={title} onPutAway={onPutAway} />
        </div>
      </div>
      <div className="mt-6 flex items-center justify-between gap-4">
        <PreviewButton trackId={track.track_id} title={track.title} url={track.preview_url} size="lg" />
        <Link to={kind === "album" ? `/albums/${deezer_id}` : `/playlists/${playlist_id}`} className={buttonVariants({ variant: "secondary" })}>
          {kind === "album" ? t("See the album") : t("See the playlist")}
        </Link>
      </div>
    </Part>
  );
}
