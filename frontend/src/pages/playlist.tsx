import { useQuery } from "@tanstack/react-query";
import { XIcon } from "lucide-react";
import { type CSSProperties, memo, useCallback, useDeferredValue, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { AlbumChart } from "@/components/album-chart";
import { Avatar, profilePath } from "@/components/avatar";
import { DuelIcon } from "@/components/brand";
import { Count } from "@/components/count";
import { ErrorState, RankingProgress, Skeleton } from "@/components/feedback";
import { FriendFaces } from "@/components/friend-faces";
import { Halo } from "@/components/halo";
import { Cover } from "@/components/cover";
import { Equalizer, PreviewButton } from "@/components/media";
import { PlaylistMenu } from "@/components/playlist-menu";
import { Podium } from "@/components/podium";
import { ShareButton } from "@/components/share-button";
import { SyncButton } from "@/components/sync-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { SearchField } from "@/components/ui/search-field";
import { Tab, Tabs } from "@/components/ui/tabs";
import { Volume } from "@/components/ui/volume";
import { HiddenSign } from "@/components/visibility";
import { Perch } from "@/components/visits";
import { api, type Playlist, type RankedTrack } from "@/lib/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@/lib/cover-size";
import { compact, exact, formatDaysAgo, formatPlaylistDuration, formatTrackDuration, normalize, percent } from "@/lib/format";
import { authorOf } from "@/lib/kinds";
import { usePlayingTrackId, usePreviewStatus } from "@/lib/player";
import { preferences, usePreference } from "@/lib/preferences";
import { keep, tracksQuery, usePlaylist, usePlaylistMutation } from "@/lib/queries";
import { PLACEMENT_MATCHES, PODIUM_FROM } from "@/lib/ranking";
import { useStartRanking } from "@/lib/use-my-album";

export function PlaylistPage() {
  const id = Number(useParams().playlistId);
  const playlist = usePlaylist(id);
  const tracks = useQuery(tracksQuery(id));
  const onChart = useLocation().pathname.endsWith("/chart");
  const error = playlist.error ?? tracks.error;

  if (error && !(playlist.data && tracks.data)) {
    return <ErrorState error={error} onRetry={() => void Promise.all([playlist.refetch(), tracks.refetch()])} />;
  }
  if (!playlist.data) return <PlaylistSkeleton />;

  const rows = tracks.data;
  const hasPodium = playlist.data.placement_progress >= PODIUM_FROM && rows !== undefined && rows.length >= 3;
  const hasChart = hasPodium && playlist.data.kind === "album";
  return (
    <>
      <title>{`${playlist.data.title} · Choosy`}</title>
      <Header playlist={playlist.data} tracks={rows ?? []} />
      {hasChart && (
        <Tabs label="Album">
          <Tab to={`/playlists/${id}`} active={!onChart}>Ranking</Tab>
          <Tab to={`/playlists/${id}/chart`} active={onChart}>Track by track</Tab>
        </Tabs>
      )}
      {!rows ? (
        <TracksSkeleton />
      ) : hasChart && onChart ? (
        <AlbumChart tracks={rows} />
      ) : (
        <>
          {hasPodium && <Podium kind={playlist.data.kind} tracks={rows.slice(0, 3)} />}
          <Standout kind={playlist.data.kind} tracks={rows} />
          <TrackList key={id} playlist={playlist.data} tracks={rows} />
        </>
      )}
    </>
  );
}

function Header({ playlist, tracks }: { playlist: Playlist; tracks: RankedTrack[] }) {
  const navigate = useNavigate();
  // The halo takes the colours of the track being heard, then those of the playlist again.
  const playingId = usePlayingTrackId();
  const playing = playingId === null ? undefined : tracks.find(({ track }) => track.track_id === playingId);
  const { nb_tracks, nb_comparisons, placement_progress, role } = playlist;
  return (
    <header className="relative isolate pt-6 pb-8">
      {/* It goes under the header, over the tabs: it must let the clicks through. */}
      <div className="pointer-events-none absolute inset-x-[-50vw] -top-8 -bottom-10 -z-10 overflow-hidden mask-b-from-20%" aria-hidden>
        <Halo src={thumbnail(playing?.track.cover_url ?? playlist.picture_med)} opacity={0.25} className="scale-150 blur-[100px] saturate-150" />
      </div>
      <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:items-end sm:gap-8 sm:text-left">
        <div className="relative shrink-0">
          <Perch />
          <Cover src={playlist.picture_big ?? playlist.picture_med} className="w-48 shadow-2xl sm:w-56" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-4xl leading-[1.05] wrap-break-word sm:text-5xl xl:text-6xl">{playlist.title}</h1>
          {authorOf(playlist) && <p className="mt-2 text-xl font-semibold wrap-break-word text-muted-foreground">{[authorOf(playlist), playlist.release_date?.slice(0, 4)].filter(Boolean).join(", ")}</p>}
          {role !== "owner" && (
            <Link
              to={profilePath(playlist.owner.username)}
              className="mt-4 inline-flex items-center gap-2 rounded-full pr-3 font-semibold transition-colors hover:bg-foreground/10"
            >
              <Avatar person={playlist.owner} className="size-8" /> {playlist.owner.username}
            </Link>
          )}
          <p className="mt-3 text-muted-foreground">
            <Count n={nb_tracks} one="track" />, {formatPlaylistDuration(playlist.duration_sec)}
            {nb_comparisons > 0 && (
              <>
                , <Count n={nb_comparisons} one="duel" /> played
              </>
            )}
            {/* The tracks of an album do not change. */}
            {playlist.kind === "playlist" && (
              <>
                , <span className="whitespace-nowrap">updated {formatDaysAgo(playlist.synced_at)}</span>
              </>
            )}
            {role === "owner" && playlist.is_hidden && <HiddenSign className="ml-2" />}
          </p>
          {playlist.kind === "album" && (
            <Link to={`/albums/${playlist.deezer_id}`} className="mt-2 inline-block font-semibold text-primary-text hover:underline">
              See everyone's ranking
            </Link>
          )}
          <FriendFaces
            key={playlist.playlist_id}
            kind={playlist.kind}
            deezerId={playlist.deezer_id}
            except={playlist.playlist_id}
            className="mt-4 justify-center sm:justify-start"
          />
          <div className="mt-6 flex items-center justify-center gap-2 sm:justify-start">
            {role === "viewer" && <RankItToo playlist={playlist} />}
            {role !== "viewer" && nb_tracks >= 2 && (
              <div className="relative">
                <Perch className="h-6 sm:h-7" />
                <Link to={`/playlists/${playlist.playlist_id}/duel`} className={buttonVariants({ size: "lg" })}>
                  <DuelIcon className="size-7" /> {nb_comparisons === 0 ? "Start ranking" : "Keep ranking"}
                </Link>
              </div>
            )}
            <ShareButton key={`share-${playlist.playlist_id}`} playlist={playlist} />
            {role === "owner" && <SyncButton key={playlist.playlist_id} playlistId={playlist.playlist_id} />}
            <PlaylistMenu playlist={playlist} onGone={() => void navigate("/")} />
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

/** The server does not count further: beyond, the figure would mean nothing. */
const MOST_RARE = 1000;

/** A favourite so far ahead that few rankings have one. */
function Standout({ kind, tracks: [first, ...others] }: { kind: Playlist["kind"]; tracks: RankedTrack[] }) {
  if (!first?.one_in) return null;
  const lead = first.elo_rating - others.reduce((sum, row) => sum + row.elo_rating, 0) / others.length;
  return (
    <p className="mx-auto mb-8 max-w-xl text-center text-balance">
      <strong className="font-semibold">{first.track.title}</strong> stands out, {Math.round(lead)} points above the average.{" "}
      <span className="text-muted-foreground">
        {first.one_in < MOST_RARE ? "Only one" : "Fewer than one"} {kind} in {first.one_in} has such a clear favourite.
      </span>
    </p>
  );
}

/** Someone else's playlist or album: the same one from Deezer, to rank on one's own side. */
function RankItToo({ playlist }: { playlist: Playlist }) {
  const navigate = useNavigate();
  const { start, isStarting } = useStartRanking(playlist, ({ playlist_id }) => void navigate(`/playlists/${playlist_id}`));
  return (
    <Button size="lg" busy={isStarting} onClick={start}>
      <DuelIcon className="size-7" /> Rank it too
    </Button>
  );
}

/** The rank and W / D / L columns grow with their figures, see `figures`. */
const ROW =
  "grid grid-cols-[max(1.75rem,var(--rank-width))_minmax(0,1fr)_auto_2rem] items-center gap-x-3 px-2 sm:grid-cols-[max(2rem,var(--rank-width))_minmax(0,5fr)_4.5rem_4rem_2rem] sm:gap-x-4 sm:px-3 xl:grid-cols-[max(2rem,var(--rank-width))_minmax(0,5fr)_minmax(0,3fr)_max(5.5rem,var(--record-width))_4.5rem_4rem_2rem]";

/** Room for that many figures. `ch` is measured on the list, in the base size; the figures are in `text-sm`. */
const figures = (count: number) => `${count * 0.875}ch`;
const record = (row: RankedTrack, format = compact) => [row.wins, row.draws, row.losses].map(format).join(" / ");

function TrackList({ playlist, tracks }: { playlist: Playlist; tracks: RankedTrack[] }) {
  const [search, setSearch] = useState("");
  const needle = normalize(useDeferredValue(search));
  const [toRemove, setToRemove] = useState<RankedTrack | null>(null);
  const [dontAsk, setDontAsk] = useState(false);
  const remove = usePlaylistMutation(
    (trackId: number) => api.removeTrack(playlist.playlist_id, trackId),
    keep.withoutTrack,
    `remove-${playlist.playlist_id}`,
  );

  const { mutate, reset } = remove;

  const confirmRemoval = useCallback(
    ({ track }: RankedTrack) =>
      mutate(track.track_id, {
        onSuccess: () => {
          if (dontAsk) preferences.set({ confirmTrackRemoval: false });
          setToRemove(null);
          toast.success(`${track.title} removed`);
        },
        onError: (error) => {
          if (!preferences.get().confirmTrackRemoval) toast.error(error.message);
        },
      }),
    [mutate, dontAsk, setToRemove],
  );

  // The same function from one render to the next: the rows depend on it.
  const askRemoval = useCallback(
    (row: RankedTrack) => {
      reset();
      if (preferences.get().confirmTrackRemoval) setToRemove(row);
      else confirmRemoval(row);
    },
    [reset, confirmRemoval, setToRemove],
  );

  const tied = (row: RankedTrack, other: RankedTrack | undefined) => row.tie_group !== null && row.tie_group === other?.tie_group;
  const rows = tracks
    .map((row, i) => ({
      row,
      rank: row.matches_played > 0 ? i + 1 : null,
      tiedAbove: tied(row, tracks[i - 1]),
      tiedBelow: tied(row, tracks[i + 1]),
    }))
    .filter(({ row: { track } }) => !needle || normalize(`${track.title} ${track.artist} ${track.album}`).includes(needle));

  const columns = {
    "--rank-width": figures(String(tracks.length).length),
    // The two " / " are about as wide as three figures.
    "--record-width": figures(tracks.reduce((longest, row) => Math.max(longest, record(row).length), 0) - 3),
  } as CSSProperties;

  return (
    <section aria-label="Tracks" style={columns}>
      <div className="mb-3 flex items-center justify-between gap-4">
        <SearchField
          label={`Search in this ${playlist.kind}`}
          placeholder={`Search in this ${playlist.kind}`}
          value={search}
          onChange={setSearch}
          className="flex-1 sm:max-w-xs"
        />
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
        {rows.map(({ row, ...place }) => (
          <TrackRow key={row.track.track_id} row={row} {...place} onRemove={playlist.role === "owner" ? askRemoval : undefined} />
        ))}
      </ol>
      {tracks.some((row) => row.tie_group !== null) && (
        <p className="mt-4 flex items-center gap-2.5 px-3 text-sm text-muted-foreground">
          <span className="h-5 w-1.5 rounded-l-sm border-y-2 border-l-2 border-foreground/30" aria-hidden />
          Tied for now: more duels will tell them apart.
        </p>
      )}
      {rows.length === 0 && <p className="py-12 text-center text-muted-foreground">No track matches “{search}”.</p>}

      <ConfirmDialog
        open={toRemove !== null}
        onOpenChange={(open) => !open && setToRemove(null)}
        title={`Remove ${toRemove?.track.title ?? "this track"}?`}
        description={`It comes back at the next update if it is still in the Deezer ${playlist.kind}.`}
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

interface TrackRowProps {
  row: RankedTrack;
  rank: number | null;
  /** In the same group of ties as the track above, or below. */
  tiedAbove: boolean;
  tiedBelow: boolean;
  onRemove?: (row: RankedTrack) => void;
}

/** There may be hundreds: a search or a dialog does not draw them again. */
const TrackRow = memo(function TrackRow({ row, rank, tiedAbove, tiedBelow, onRemove }: TrackRowProps) {
  const { track } = row;
  const status = usePreviewStatus(track.track_id);
  const playing = status === "playing";
  return (
    <li className={cn(ROW, "group relative rounded-xl py-1.5 transition-colors hover:bg-foreground/5", status !== "idle" && "bg-foreground/5")}>
      {(tiedAbove || tiedBelow) && (
        // A bracket along the group.
        <span
          title="Tied for now"
          className={cn(
            "absolute inset-y-0 left-0 w-1.5 border-l-2 border-foreground/30",
            !tiedAbove && "top-3 rounded-tl-sm border-t-2",
            !tiedBelow && "bottom-3 rounded-bl-sm border-b-2",
          )}
        >
          <span className="sr-only">Tied for now</span>
        </span>
      )}
      <span className="flex justify-end text-sm text-muted-foreground tabular-nums">
        {playing ? <Equalizer className="text-primary-text" /> : (rank ?? <span title="Not ranked yet">–</span>)}
      </span>
      <div className="flex min-w-0 items-center gap-3">
        <div className="relative shrink-0">
          <Cover src={thumbnail(track.cover_url)} className="size-12 rounded-lg" />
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
      {onRemove && (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onRemove(row)}
          aria-label={`Remove ${track.title}`}
          className="pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100"
        >
          <XIcon />
        </Button>
      )}
    </li>
  );
});

/** The rating, dimmed while the track is still being placed. */
function Rating({ row }: { row: RankedTrack }) {
  const placing = row.matches_played < PLACEMENT_MATCHES;
  const showMargins = usePreference("showMargins");
  return (
    <span
      className={cn("text-right font-semibold tabular-nums", placing && "font-normal text-muted-foreground")}
      title={placing ? `${row.matches_played} of ${PLACEMENT_MATCHES} placement duels` : undefined}
    >
      {row.matches_played > 0 ? Math.round(row.elo_rating) : "–"}
      {showMargins && row.matches_played > 0 && (
        <span className="block text-xs font-normal text-muted-foreground">±{Math.round(2 * row.doubt)}</span>
      )}
    </span>
  );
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
      <TracksSkeleton />
    </div>
  );
}

function TracksSkeleton() {
  return (
    <div aria-label="Loading">
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="mb-2 h-14" />
      ))}
    </div>
  );
}
