import { useQuery } from "@tanstack/react-query";
import { SearchIcon, SwordsIcon, XIcon } from "lucide-react";
import { type CSSProperties, useDeferredValue, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { Count } from "@/components/count";
import { ErrorState, RankingProgress, Skeleton } from "@/components/feedback";
import { Cover, Equalizer, PreviewButton } from "@/components/media";
import { PlaylistMenu } from "@/components/playlist-menu";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Volume } from "@/components/ui/volume";
import { api, type Playlist, type RankedTrack } from "@/lib/api";
import { cn } from "@/lib/cn";
import { compact, exact, formatPlaylistDuration, formatTrackDuration, percent } from "@/lib/format";
import { usePreview } from "@/lib/player";
import { preferences } from "@/lib/preferences";
import { playlistQuery, tracksQuery, usePlaylistMutation } from "@/lib/queries";

const PLACEMENT_MATCHES = 5;
/** Two duels per track on average: before that, the top 3 is mostly luck. */
const PODIUM_FROM = 0.4;

export function PlaylistPage() {
  const id = Number(useParams().playlistId);
  const playlist = useQuery(playlistQuery(id));
  const tracks = useQuery(tracksQuery(id));
  const error = playlist.error ?? tracks.error;

  if (error && !(playlist.data && tracks.data)) {
    return <ErrorState error={error} onRetry={() => void Promise.all([playlist.refetch(), tracks.refetch()])} />;
  }
  if (!playlist.data || !tracks.data) return <PlaylistSkeleton />;

  return (
    <>
      <title>{`${playlist.data.title} · Music Rankings`}</title>
      <Header playlist={playlist.data} />
      {playlist.data.placement_progress >= PODIUM_FROM && tracks.data.length >= 3 && <Podium tracks={tracks.data.slice(0, 3)} />}
      <TrackList key={id} playlistId={id} tracks={tracks.data} />
    </>
  );
}

function Header({ playlist }: { playlist: Playlist }) {
  const navigate = useNavigate();
  const { nb_tracks, nb_comparisons, placement_progress } = playlist;
  return (
    <header className="relative isolate pt-6 pb-8">
      {playlist.picture_med && (
        <div className="absolute inset-x-[-50vw] -top-8 -bottom-10 -z-10 overflow-hidden mask-b-from-20%" aria-hidden>
          <img src={playlist.picture_med} alt="" className="size-full scale-150 object-cover opacity-25 blur-[100px] saturate-150" />
        </div>
      )}
      <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:items-end sm:gap-8 sm:text-left">
        <Cover src={playlist.picture_big ?? playlist.picture_med} className="w-48 shadow-2xl sm:w-56" />
        <div className="min-w-0 flex-1">
          <h1 className="text-4xl leading-[1.05] wrap-break-word sm:text-5xl xl:text-6xl">{playlist.title}</h1>
          <p className="mt-3 text-muted-foreground">
            <Count n={nb_tracks} one="track" />, {formatPlaylistDuration(playlist.duration_sec)}
            {nb_comparisons > 0 && (
              <>
                , <Count n={nb_comparisons} one="duel" /> played
              </>
            )}
          </p>
          <div className="mt-6 flex items-center justify-center gap-2 sm:justify-start">
            {nb_tracks >= 2 && (
              <Link to={`/playlists/${playlist.playlist_id}/duel`} className={buttonVariants({ size: "lg" })}>
                <SwordsIcon /> {nb_comparisons === 0 ? "Start ranking" : "Keep ranking"}
              </Link>
            )}
            <PlaylistMenu playlist={playlist} onDeleted={() => void navigate("/")} />
          </div>
        </div>
      </div>
      {nb_comparisons > 0 && placement_progress < 1 && (
        <div className="mt-8">
          <RankingProgress value={placement_progress} />
          <p className="mt-2 text-sm text-muted-foreground">
            {percent(placement_progress)} ranked. A track finds its level after {PLACEMENT_MATCHES} duels.
          </p>
        </div>
      )}
    </header>
  );
}

function Podium({ tracks }: { tracks: RankedTrack[] }) {
  return (
    <section aria-label="Your top 3" className="mb-10 grid grid-cols-3 items-end gap-3 sm:gap-6">
      {tracks.map(({ track, elo_rating }, i) => (
        <article
          key={track.track_id}
          // Read in order 1, 2, 3; drawn as a podium, the winner in the middle.
          className={cn("min-w-0 text-center", ["order-2", "order-1 px-2 sm:px-6", "order-3 px-2 sm:px-6"][i])}
        >
          <div className="relative">
            <Cover src={track.cover_url} className={cn("w-full", i === 0 && "ring-3 ring-primary")} />
            <PreviewButton trackId={track.track_id} title={track.title} className="absolute right-2 bottom-2" />
            <span
              className={cn(
                "absolute -bottom-3 left-1/2 grid size-8 -translate-x-1/2 place-items-center rounded-full font-display font-extrabold",
                i === 0 ? "bg-primary text-primary-foreground" : "bg-elevated",
              )}
            >
              {i + 1}
            </span>
          </div>
          <p className="mt-5 truncate font-semibold">{track.title}</p>
          <p className="truncate text-sm text-muted-foreground">{track.artist}</p>
          <p className="text-sm text-primary-text tabular-nums">{Math.round(elo_rating)}</p>
        </article>
      ))}
    </section>
  );
}

/** The rank and W / D / L columns grow with their figures, see `figures`. */
const ROW =
  "grid grid-cols-[max(1.75rem,var(--rank-width))_minmax(0,1fr)_auto_2rem] items-center gap-x-3 px-2 sm:grid-cols-[max(2rem,var(--rank-width))_minmax(0,5fr)_4.5rem_4rem_2rem] sm:gap-x-4 sm:px-3 xl:grid-cols-[max(2rem,var(--rank-width))_minmax(0,5fr)_minmax(0,3fr)_max(5.5rem,var(--record-width))_4.5rem_4rem_2rem]";

/** Room for that many figures. `ch` is measured on the list, in the base size; the figures are in `text-sm`. */
const figures = (count: number) => `${count * 0.875}ch`;
const record = (row: RankedTrack, format = compact) => [row.wins, row.draws, row.losses].map(format).join(" / ");

function TrackList({ playlistId, tracks }: { playlistId: number; tracks: RankedTrack[] }) {
  const [search, setSearch] = useState("");
  const needle = normalize(useDeferredValue(search));
  const [toRemove, setToRemove] = useState<RankedTrack | null>(null);
  const [dontAsk, setDontAsk] = useState(false);
  const remove = usePlaylistMutation((trackId: number) => api.removeTrack(playlistId, trackId));

  const confirmRemoval = ({ track }: RankedTrack) =>
    remove.mutate(track.track_id, {
      onSuccess: () => {
        if (dontAsk) preferences.set({ confirmTrackRemoval: false });
        setToRemove(null);
        toast.success(`${track.title} removed`);
      },
      onError: (error) => {
        if (!preferences.get().confirmTrackRemoval) toast.error(error.message);
      },
    });

  const askRemoval = (row: RankedTrack) => {
    remove.reset();
    if (preferences.get().confirmTrackRemoval) setToRemove(row);
    else confirmRemoval(row);
  };

  const rows = tracks
    .map((row, i) => ({ row, rank: row.matches_played > 0 ? i + 1 : null }))
    .filter(({ row: { track } }) => !needle || normalize(`${track.title} ${track.artist} ${track.album}`).includes(needle));

  const columns = {
    "--rank-width": figures(String(tracks.length).length),
    // The two " / " are about as wide as three figures.
    "--record-width": figures(tracks.reduce((longest, row) => Math.max(longest, record(row).length), 0) - 3),
  } as CSSProperties;

  return (
    <section aria-label="Tracks" style={columns}>
      <div className="mb-3 flex items-center justify-between gap-4">
        <label className="relative flex-1 sm:max-w-xs">
          <span className="sr-only">Search in this playlist</span>
          <SearchIcon className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search in this playlist"
            className="h-10 w-full rounded-full bg-muted pr-4 pl-10 text-base placeholder:text-muted-foreground sm:text-sm"
          />
        </label>
        <Volume className="max-sm:hidden" />
      </div>

      <div className={cn(ROW, "border-b py-2 text-xs font-medium text-muted-foreground max-sm:hidden")} aria-hidden>
        <span className="text-right">#</span>
        <span>Track</span>
        <span className="max-xl:hidden">Album</span>
        <span className="text-right max-xl:hidden" title="Wins, draws, losses">
          W / D / L
        </span>
        <span className="text-right">Length</span>
        <span className="text-right">Rating</span>
      </div>
      <ol className="pt-1">
        {rows.map(({ row, rank }) => (
          <TrackRow key={row.track.track_id} row={row} rank={rank} onRemove={() => askRemoval(row)} />
        ))}
      </ol>
      {rows.length === 0 && <p className="py-12 text-center text-muted-foreground">No track matches “{search}”.</p>}

      <ConfirmDialog
        open={toRemove !== null}
        onOpenChange={(open) => !open && setToRemove(null)}
        title={`Remove ${toRemove?.track.title ?? "this track"}?`}
        description="It leaves this ranking along with its duels. The playlist on Deezer is not touched."
        confirmLabel="Remove"
        busy={remove.isPending}
        error={remove.error?.message}
        onConfirm={() => toRemove && confirmRemoval(toRemove)}
      >
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <input type="checkbox" checked={dontAsk} onChange={(e) => setDontAsk(e.target.checked)} className="size-4 accent-primary" />
          Don't ask again
        </label>
      </ConfirmDialog>
    </section>
  );
}

function TrackRow({ row, rank, onRemove }: { row: RankedTrack; rank: number | null; onRemove: () => void }) {
  const { track } = row;
  const { status } = usePreview(track.track_id);
  const playing = status === "playing";
  return (
    <li className={cn(ROW, "group rounded-xl py-1.5 transition-colors hover:bg-foreground/5", status !== "idle" && "bg-foreground/5")}>
      <span className="flex justify-end text-sm text-muted-foreground tabular-nums">
        {playing ? <Equalizer className="text-primary-text" /> : (rank ?? <span title="Not ranked yet">–</span>)}
      </span>
      <div className="flex min-w-0 items-center gap-3">
        <div className="relative shrink-0">
          <Cover src={track.cover_url} className="size-12 rounded-lg" />
          <PreviewButton
            trackId={track.track_id}
            title={track.title}
            className={cn(
              "absolute inset-0 m-auto transition-opacity",
              status === "idle" && "pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100",
            )}
          />
        </div>
        <div className="min-w-0">
          <p className={cn("truncate font-medium", playing && "text-primary-text")} title={track.title}>
            {track.title}
          </p>
          <p className="truncate text-sm text-muted-foreground">{track.artist}</p>
        </div>
      </div>
      <span className="truncate text-sm text-muted-foreground max-xl:hidden" title={track.album}>
        {track.album}
      </span>
      <span
        className="text-right text-sm text-muted-foreground tabular-nums max-xl:hidden"
        title={record(row) === record(row, exact) ? undefined : record(row, exact)}
      >
        {row.matches_played > 0 && record(row)}
      </span>
      <span className="text-right text-sm text-muted-foreground tabular-nums max-sm:hidden">{formatTrackDuration(track.duration_sec)}</span>
      <Rating row={row} />
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={onRemove}
        aria-label={`Remove ${track.title}`}
        className="pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100"
      >
        <XIcon />
      </Button>
    </li>
  );
}

/** The rating, dimmed while the track is still being placed. */
function Rating({ row }: { row: RankedTrack }) {
  const placing = row.matches_played < PLACEMENT_MATCHES;
  return (
    <span
      className={cn("text-right font-semibold tabular-nums", placing && "font-normal text-muted-foreground")}
      title={placing ? `${row.matches_played} of ${PLACEMENT_MATCHES} placement duels` : undefined}
    >
      {row.matches_played > 0 ? Math.round(row.elo_rating) : "–"}
    </span>
  );
}

function normalize(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

function PlaylistSkeleton() {
  return (
    <div aria-label="Loading">
      <div className="flex flex-col items-center gap-8 pt-6 pb-8 sm:flex-row sm:items-end">
        <Skeleton className="size-48 sm:size-56" />
        <div className="w-full flex-1 space-y-4">
          <Skeleton className="h-12 w-2/3 rounded-2xl" />
          <Skeleton className="h-4 w-1/3 rounded-full" />
        </div>
      </div>
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="mb-2 h-14" />
      ))}
    </div>
  );
}
