import { useQuery, useQueryClient } from "@tanstack/react-query";
import { XIcon } from "lucide-react";
import { type CSSProperties, memo, useCallback, useDeferredValue, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { AlbumChart } from "@/components/album-chart";
import { Avatar, profilePath } from "@/components/avatar";
import { DuelIcon } from "@/components/brand";
import { CommonRanking } from "@/components/common-ranking";
import { Count } from "@/components/count";
import { ErrorState, Skeleton } from "@/components/feedback";
import { FriendFaces } from "@/components/friend-faces";
import { Halo } from "@/components/halo";
import { Cover } from "@/components/cover";
import { Equalizer, PreviewButton } from "@/components/media";
import { PlaylistMenu } from "@/components/playlist-menu";
import { RatingHistoryChart } from "@/components/rating-history";
import { ShareButton } from "@/components/share-button";
import { RankingBadge } from "@/components/ranking-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { SearchField } from "@/components/ui/search-field";
import { Tab, Tabs } from "@/components/ui/tabs";
import { HiddenSign } from "@/components/visibility";
import { Perch } from "@/components/visits";
import { ComesIn, useMine, WhoseRanking } from "@/components/whose-ranking";
import { api, ApiError, type Playlist, type RankedTrack } from "@/lib/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@/lib/cover-size";
import { compact, exact, formatPlaylistDuration, formatTrackDuration, normalize, percent } from "@/lib/format";
import { authorOf } from "@/lib/kinds";
import { usePlayingTrackId, usePreviewStatus } from "@/lib/player";
import { usePreference } from "@/lib/preferences";
import { albumQuery, historyQuery, keep, tracksQuery, usePlaylist, usePlaylistMutation } from "@/lib/queries";
import { PLACEMENT_MATCHES, PODIUM_FROM, recordOf } from "@/lib/ranking";
import { useStartRanking } from "@/lib/use-my-album";

export function PlaylistPage() {
  const id = Number(useParams().playlistId);
  const playlist = usePlaylist(id);
  const tracks = useQuery(tracksQuery(id));
  const error = playlist.error ?? tracks.error;

  if (error && !(playlist.data && tracks.data)) {
    return <ErrorState error={error} onRetry={() => void Promise.all([playlist.refetch(), tracks.refetch()])} />;
  }
  if (!playlist.data) return <PlaylistSkeleton />;

  return (
    <>
      <title>{`${playlist.data.title} · Choosy`}</title>
      <Header playlist={playlist.data} tracks={tracks.data ?? []} />
      <ComesIn key={id} playlist={playlist.data}>
        <Views playlist={playlist.data} tracks={tracks.data} />
      </ComesIn>
    </>
  );
}

/** The ranking, and the other ways to look at it. */
function Views({ playlist, tracks }: { playlist: Playlist; tracks: RankedTrack[] | undefined }) {
  const { playlist_id: id, deezer_id: deezerId, kind, role, nb_comparisons, placement_progress } = playlist;
  const client = useQueryClient();
  const [search, setSearch] = useState("");
  const [corner, setCorner] = useState<HTMLElement | null>(null);
  const view = useLocation().pathname.split("/")[3];
  const hasPodium = placement_progress >= PODIUM_FROM && tracks !== undefined && tracks.length >= 3;
  const hasChart = hasPodium && kind === "album";
  // The duels are shown to those who play them only.
  const hasHistory = nb_comparisons > 0 && role !== "viewer";
  const hasEveryone = kind === "album";
  const shown =
    hasChart && view === "chart" ? "chart" : hasHistory && view === "history" ? "history" : hasEveryone && view === "everyone" ? "everyone" : "ranking";
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        {(hasEveryone || hasHistory) && (
          <Tabs label="Views" className="mb-0">
            <Tab to={`/playlists/${id}`} active={shown === "ranking"}>Ranking</Tab>
            {hasChart && <Tab to={`/playlists/${id}/chart`} active={shown === "chart"}>Track by track</Tab>}
            {hasHistory && (
              <Tab to={`/playlists/${id}/history`} active={shown === "history"} load={() => void client.prefetchQuery(historyQuery(id))}>
                History
              </Tab>
            )}
            {hasEveryone && (
              <Tab to={`/playlists/${id}/everyone`} active={shown === "everyone"} load={() => void client.prefetchQuery(albumQuery(deezerId))}>
                Everyone
              </Tab>
            )}
          </Tabs>
        )}
        {shown === "ranking" && (
          <SearchField
            label={`Search in this ${kind}`}
            placeholder={`Search in this ${kind}`}
            value={search}
            onChange={setSearch}
            className="w-full sm:w-60"
          />
        )}
        <div ref={setCorner} className="empty:hidden max-sm:w-full" />
      </div>
      {!tracks ? (
        <TracksSkeleton />
      ) : shown === "chart" ? (
        <AlbumChart tracks={tracks} />
      ) : shown === "history" ? (
        <HistoryView playlist={playlist} tracks={tracks} corner={corner} />
      ) : shown === "everyone" ? (
        <EveryoneView albumId={deezerId} />
      ) : (
        <>
          <Standout kind={kind} tracks={tracks} />
          <TrackList playlist={playlist} tracks={tracks} search={search} hasPodium={hasPodium} />
        </>
      )}
    </>
  );
}

/** The same album as everyone ranks it, next to one's own ranking. */
function EveryoneView({ albumId }: { albumId: number }) {
  const { data, error, refetch } = useQuery(albumQuery(albumId));
  if (data)
    return (
      <>
        {data.nb_people > 0 && (
          <p className="mb-1 font-semibold">
            Ranked by <Count n={data.nb_people} one="person" many="people" />
          </p>
        )}
        <CommonRanking album={data} />
      </>
    );
  if (error instanceof ApiError && error.status === 404) return <p className="py-12 text-center text-muted-foreground">Nobody shows a ranking of this album yet.</p>;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  return <TracksSkeleton />;
}

function HistoryView({ playlist: { playlist_id: playlistId, title }, tracks, corner }: { playlist: Playlist; tracks: RankedTrack[]; corner: HTMLElement | null }) {
  const { data, error, refetch } = useQuery(historyQuery(playlistId));
  // Every track that played may have been removed since.
  if (data && Object.keys(data.ratings).length === 0) return <p className="py-12 text-center text-muted-foreground">None of these tracks has played yet.</p>;
  if (data) return <RatingHistoryChart title={title} history={data} tracks={tracks} corner={corner} />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  return (
    <div aria-label="Loading">
      <Skeleton className="mt-7 mb-24 h-72 sm:h-96" />
    </div>
  );
}

function Header({ playlist, tracks }: { playlist: Playlist; tracks: RankedTrack[] }) {
  const navigate = useNavigate();
  // The halo takes the colours of the track being heard, then those of the playlist again.
  const playingId = usePlayingTrackId();
  const playing = playingId === null ? undefined : tracks.find(({ track }) => track.track_id === playingId);
  const { nb_tracks, nb_comparisons, role } = playlist;
  const mine = useMine(playlist);
  const { record, next, progress } = recordOf(playlist);
  const reached = record ? `${record} record` : `${percent(progress)} ranked`;
  return (
    <header className="relative isolate pt-5 pb-6 lg:pt-0">
      {/* It goes under the header, over the tabs: it must let the clicks through. */}
      <div className="pointer-events-none absolute inset-x-[-50vw] -top-8 -bottom-10 -z-10 overflow-hidden mask-b-from-20%" aria-hidden>
        <Halo src={thumbnail(playing?.track.cover_url ?? playlist.picture_med)} opacity={0.25} className="scale-150 blur-[100px] saturate-150" />
      </div>
      {role === "viewer" && <WhoseRanking key={playlist.playlist_id} playlist={playlist} mine={mine} />}
      {/* The title is level with the top of the cover, what is under it with the bottom. */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-5 sm:grid-rows-[1fr_auto] sm:gap-x-7 sm:gap-y-3 xl:grid-cols-[auto_minmax(0,1fr)_auto]">
        <div
          className="group relative self-start sm:row-span-2"
          title={next && record ? `${reached}, ${next.name} at ${next.rounds} duels per track` : reached}
        >
          <Perch />
          <Cover src={playlist.picture_big ?? playlist.picture_med} className="w-28 shadow-2xl sm:w-36" />
          <RankingBadge playlist={playlist} className="-right-2.5 -bottom-2.5" />
        </div>
        <div className="min-w-0 xl:row-span-2">
          <h1 className="-mt-1 line-clamp-3 text-2xl leading-[1.1] wrap-break-word sm:line-clamp-2 sm:text-4xl xl:text-[2.75rem]" title={playlist.title}>
            {playlist.title}
          </h1>
          {authorOf(playlist) && (
            <p className="mt-2 font-semibold wrap-break-word">{[authorOf(playlist), playlist.release_date?.slice(0, 4)].filter(Boolean).join(", ")}</p>
          )}
          <p className="mt-0.5 text-sm text-muted-foreground">
            <Count n={nb_tracks} one="track" />, {formatPlaylistDuration(playlist.duration_sec)}
            {role === "owner" && playlist.is_hidden && <HiddenSign className="ml-2" />}
          </p>
          {role === "member" && (
            <Link
              to={profilePath(playlist.owner.username)}
              className="mt-1 -mb-1 -ml-1 inline-flex items-center gap-2 rounded-full p-1 pr-3 text-sm font-semibold transition-colors hover:bg-foreground/10"
            >
              <Avatar person={playlist.owner} className="size-7" /> {playlist.owner.username}
            </Link>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 max-sm:col-span-2 xl:row-span-2 xl:flex-col xl:flex-nowrap xl:items-end">
          <div className="flex items-center gap-2 max-sm:w-full xl:flex-row-reverse">
            {role === "viewer" && !mine && <RankItToo playlist={playlist} />}
            {role !== "viewer" && nb_tracks >= 2 && (
              <div className="relative max-sm:flex-1 xl:ml-2">
                <Perch className="h-6 sm:h-7" />
                <Link to={`/playlists/${playlist.playlist_id}/duel`} className={cn(buttonVariants({ size: "lg" }), "max-sm:w-full")}>
                  <DuelIcon className="size-7" /> {nb_comparisons === 0 ? "Start ranking" : "Keep ranking"}
                </Link>
              </div>
            )}
            <ShareButton key={`share-${playlist.playlist_id}`} playlist={playlist} />
            <PlaylistMenu key={`menu-${playlist.playlist_id}`} playlist={playlist} onGone={() => void navigate("/")} />
          </div>
          <FriendFaces key={playlist.playlist_id} kind={playlist.kind} deezerId={playlist.deezer_id} except={playlist.playlist_id} />
        </div>
      </div>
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
    <p className="mb-5 max-w-2xl text-sm text-balance">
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

/** The rank and W / D / L columns grow with their figures, see `figures`. An album would repeat its title on every row. */
const ROW = {
  playlist:
    "grid grid-cols-[max(1.75rem,var(--rank-width))_minmax(0,1fr)_auto_2rem] items-center gap-x-3 px-2 sm:grid-cols-[max(2rem,var(--rank-width))_minmax(0,5fr)_4.5rem_4rem_2rem] sm:gap-x-4 sm:px-3 xl:grid-cols-[max(2rem,var(--rank-width))_minmax(0,5fr)_minmax(0,3fr)_max(5.5rem,var(--record-width))_4.5rem_4rem_2rem]",
  album:
    "grid grid-cols-[max(1.75rem,var(--rank-width))_minmax(0,1fr)_auto_2rem] items-center gap-x-3 px-2 sm:grid-cols-[max(2rem,var(--rank-width))_minmax(0,1fr)_4.5rem_4rem_2rem] sm:gap-x-4 sm:px-3 xl:grid-cols-[max(2rem,var(--rank-width))_minmax(0,1fr)_max(5.5rem,var(--record-width))_4.5rem_4rem_2rem]",
};

/** Room for that many figures. `ch` is measured on the list, in the base size; the figures are in `text-sm`. */
const figures = (count: number) => `${count * 0.875}ch`;
const record = (row: RankedTrack, format = compact) => [row.wins, row.draws, row.losses].map(format).join(" / ");

interface TrackListProps {
  playlist: Playlist;
  tracks: RankedTrack[];
  search: string;
  /** The first three are sure enough to stand out. */
  hasPodium: boolean;
}

function TrackList({ playlist, tracks, search, hasPodium }: TrackListProps) {
  const needle = normalize(useDeferredValue(search));
  const [toRemove, setToRemove] = useState<RankedTrack | null>(null);
  const remove = usePlaylistMutation(
    (trackId: number) => api.removeTrack(playlist.playlist_id, trackId),
    keep.withoutTrack,
    `remove-${playlist.playlist_id}`,
  );

  // `isPending` comes a little after the click: a double click could be faster.
  const sent = useRef(false);
  const confirmRemoval = ({ track }: RankedTrack) => {
    if (sent.current) return;
    sent.current = true;
    remove.mutate(track.track_id, {
      onSuccess: () => {
        setToRemove(null);
        toast.success(`${track.title} removed`);
      },
      onSettled: () => {
        sent.current = false;
      },
    });
  };

  const { reset } = remove;
  // The same function from one render to the next: the rows depend on it.
  const askRemoval = useCallback(
    (row: RankedTrack) => {
      // A removal still on its way goes on, but no longer answers here.
      reset();
      sent.current = false;
      setToRemove(row);
    },
    [reset, setToRemove],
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
      <div className={cn(ROW[playlist.kind], "border-b py-2 text-xs font-medium text-muted-foreground max-sm:hidden")} aria-hidden>
        <span className="text-right">#</span>
        <span>Track</span>
        {playlist.kind === "playlist" && <span className="max-xl:hidden">Album</span>}
        <span className="text-right max-xl:hidden" title="Wins, draws, losses">
          W / D / L
        </span>
        <span className="text-right">Length</span>
        <span className="text-right">Rating</span>
      </div>
      <ol className="pt-1">
        {rows.map(({ row, ...place }) => (
          <TrackRow
            key={row.track.track_id}
            kind={playlist.kind}
            row={row}
            {...place}
            onPodium={hasPodium && place.rank !== null && place.rank <= 3}
            onRemove={playlist.role === "owner" ? askRemoval : undefined}
          />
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
      />
    </section>
  );
}

interface TrackRowProps {
  kind: Playlist["kind"];
  row: RankedTrack;
  rank: number | null;
  /** In the same group of ties as the track above, or below. */
  tiedAbove: boolean;
  tiedBelow: boolean;
  onPodium: boolean;
  onRemove?: (row: RankedTrack) => void;
}

/** There may be hundreds: a search or a dialog does not draw them again. */
const TrackRow = memo(function TrackRow({ kind, row, rank, tiedAbove, tiedBelow, onPodium, onRemove }: TrackRowProps) {
  const { track } = row;
  const status = usePreviewStatus(track.track_id);
  const playing = status === "playing";
  return (
    <li className={cn(ROW[kind], "group relative rounded-xl py-1.5 transition-colors hover:bg-foreground/5", status !== "idle" && "bg-foreground/5")}>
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
      <span
        className={cn(
          "flex items-center justify-end text-sm text-muted-foreground tabular-nums",
          onPodium && "font-display text-2xl leading-none font-extrabold text-foreground",
          onPodium && rank === 1 && "text-primary-text",
        )}
      >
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
      {kind === "playlist" && (
        <span className="truncate text-sm text-muted-foreground max-xl:hidden" title={track.album}>
          {track.album}
        </span>
      )}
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
      <div className="flex gap-5 pt-5 pb-6 sm:gap-7 lg:pt-0">
        <Skeleton className="size-28 shrink-0 sm:size-36" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-9 w-2/3 rounded-2xl" />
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
