import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, type ReactNode } from "react";
import { ArrowDownIcon, ArrowUpIcon, ChevronRightIcon } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { Avatar, AvatarCircle } from "@/components/avatar";
import { Cover } from "@/components/cover";
import { Halo } from "@/components/halo";
import { PreviewButton } from "@/components/media";
import { NotInterested } from "@/components/not-interested";
import { Button, buttonVariants } from "@/components/ui/button";
import type { ActiveGroup, DividingDuel, HomeToday, LovedSong, Playlist, SongOfTheDay } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { groupMusicPath } from "@/lib/groups";
import { player } from "@/lib/player";
import { thumbnail } from "@choosy/shared/cover-size";
import { partsOfDuel } from "@choosy/shared/duel-title";
import { heardNow } from "@choosy/shared/home-memory";
import { daySongLine, divisionLine, divisionTitle, playedLately, withMe, type Camp } from "@choosy/shared/home-today";
import { t } from "@choosy/shared/i18n";
import { HOME_TODAY, useMe } from "@choosy/shared/queries";
import { playlistDuels } from "@choosy/shared/use-duel";

const FACES = 4;

/** Under a title, a block with the colours of a cover. */
function Part({ title, before, note, cover, children }: { title: string; before?: ReactNode; note?: string; cover: string | null; children: ReactNode }) {
  return (
    <section aria-label={title} className="mb-9">
      <div className="mb-4 flex items-center gap-3">
        {before}
        <h2 className="min-w-0 flex-1 truncate text-xl sm:text-2xl">{title}</h2>
        {note && <p className="max-w-2/5 truncate text-sm text-muted-foreground">{note}</p>}
      </div>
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
  const navigate = useNavigate();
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
                disabled={(chosen !== null && chosen !== side) || answer.isPending}
                aria-label={chosen === side ? t("Keep ranking {title}", { title: playlist.title }) : t("Prefer {title} by {artist}", { title: track.title, artist: track.artist })}
                // Once chosen, it goes on with its ranking.
                onClick={() => (chosen ? void navigate(`/playlists/${playlist_id}/duel`, { state: { from: "/" }, viewTransition: true }) : answer.mutate(side))}
                className="block w-full touch-manipulation rounded-cover transition-transform duration-300 ease-out-soft enabled:pointer-fine:hover:scale-[1.02]"
              >
                <Cover src={track.cover_url} className="w-full shadow-xl" />
                <span className="absolute inset-0 flex flex-col justify-end rounded-cover bg-linear-to-t from-page/95 via-page/60 via-35% to-transparent to-70% p-3 text-left sm:p-4">
                  <span className="line-clamp-3 font-display text-lg leading-[1.05] font-extrabold tracking-tight wrap-break-word sm:text-2xl">{name}</span>
                  {more && <span className="mt-0.5 line-clamp-1 text-sm">{more}</span>}
                  {playlist.kind !== "album" && <span className="mt-1 truncate text-sm text-foreground/75">{track.artist}</span>}
                </span>
                {chosen === side && (
                  <span className="absolute inset-0 rounded-cover ring-4 ring-primary" aria-hidden>
                    <span className="absolute right-3 bottom-3 grid size-10 place-items-center rounded-full bg-foreground text-page sm:size-11">
                      <ChevronRightIcon className="size-6" />
                    </span>
                  </span>
                )}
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
  useHeard(track.track_id);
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

/** The next visits leave the place to something else. */
function useHeard(trackId: number) {
  const { data: me } = useMe();
  const user = me?.user_id;
  useEffect(() => (user ? player.subscribe(() => player.getPlayingTrackId() === trackId && heardNow(user, trackId)) : undefined), [user, trackId]);
}

/** One song, the same for everyone. The line under it is about me. */
export function DaySong({ song }: { song: SongOfTheDay }) {
  const { track, album_id, friend } = song;
  useHeard(track.track_id);
  return (
    <Part title={t("Song of the day")} cover={track.cover_url}>
      <div className="flex items-center gap-5 max-sm:flex-col max-sm:items-stretch sm:gap-8">
        <Link to={`/albums/${album_id}`} aria-label={t("See the album")} className="shrink-0 transition-transform duration-300 ease-out-soft pointer-fine:hover:scale-[1.02]">
          <Cover src={track.cover_url} className="w-full shadow-xl sm:size-56" />
        </Link>
        <div className="flex min-w-0 flex-1 items-end gap-4">
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 font-display text-2xl leading-tight font-extrabold tracking-tight wrap-break-word sm:text-4xl">{track.title}</p>
            <p className="mt-1 truncate text-foreground/75">{track.artist}</p>
            <p className="mt-3 flex items-center gap-2 text-sm sm:text-base">
              {friend && <Avatar person={friend} className="size-7 shrink-0" />}
              {daySongLine(song)}
            </p>
          </div>
          <PreviewButton trackId={track.track_id} title={track.title} url={track.preview_url} size="lg" />
        </div>
      </div>
    </Part>
  );
}

/** The ranking of a group that lives: its first songs, how each one moved, and who played. */
export function LivingGroup({ group: { code, name, people, music, moves, players } }: { group: ActiveGroup }) {
  return (
    <Part title={name} before={<AvatarCircle people={people} className="size-9" />} note={music.title} cover={music.picture_med}>
      <ol>
        {moves.map(({ track, place, moved }) => (
          <li key={track.track_id} className="flex items-center gap-4 py-2.5">
            <span className="w-8 font-display text-2xl font-extrabold tabular-nums">{place}</span>
            <span className="min-w-0 flex-1 truncate font-semibold sm:text-lg">{track.title}</span>
            {moved !== 0 && (
              <span className={cn("flex items-center gap-0.5 text-sm font-bold tabular-nums", moved > 0 ? "text-emerald-300" : "text-red-300")}>
                {moved > 0 ? <ArrowUpIcon className="size-4" aria-hidden /> : <ArrowDownIcon className="size-4" aria-hidden />}
                {Math.abs(moved)}
              </span>
            )}
          </li>
        ))}
      </ol>
      <p className="mt-3 flex items-center gap-2.5 text-sm">
        <span className="flex shrink-0 -space-x-2">
          {players.slice(0, 3).map((person) => (
            <Avatar key={person.user_id} person={person} className="size-7" />
          ))}
        </span>
        <span className="truncate">{playedLately(players)}</span>
      </p>
      {/* The whole block leads to it. */}
      <Link to={groupMusicPath(code, music)} aria-label={t("The ranking of {title}", { title: music.title })} className="absolute inset-0 rounded-3xl transition-colors hover:bg-foreground/5" />
    </Part>
  );
}
