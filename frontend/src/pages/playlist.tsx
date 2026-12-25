import { useQuery, useQueryClient } from "@tanstack/react-query";
import { XIcon } from "lucide-react";
import { type CSSProperties, memo, useCallback, useDeferredValue, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { AlbumChart } from "@/components/album-chart";
import { useShell } from "@/components/app-shell";
import { CommonRanking } from "@/components/common-ranking";
import { Moved, type Rival, useMine, useRival, useTogether } from "@/components/compare";
import { Count } from "@/components/count";
import { ErrorState, Skeleton } from "@/components/feedback";
import { FriendFaces } from "@/components/friend-faces";
import { HowLink, HowWord, MATHS_PATH } from "@/components/how-link";
import { Halo } from "@/components/halo";
import { Cover } from "@/components/cover";
import { Equalizer, PreviewButton } from "@/components/media";
import { PlaylistMenu } from "@/components/playlist-menu";
import { RatingHistoryChart } from "@/components/rating-history";
import { ShareButton } from "@/components/share-button";
import { RecordSkinDialog } from "@/components/record-skin-dialog";
import { SharedRanking } from "@/components/shared-ranking";
import { RankCover } from "@/components/rank-cover";
import { RANK_BUTTON, RankEyes } from "@/components/rank-button";
import { COVER_NOTCH, NOTCH_BADGE, RankingBadge } from "@/components/ranking-badge";
import { TieBracket, TieLegend, tiesOf } from "@/components/ties";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { SearchField } from "@/components/ui/search-field";
import { Tab, Tabs } from "@/components/ui/tabs";
import { Tooltip, TooltipLines } from "@/components/ui/tooltip";
import { HiddenSign } from "@/components/visibility";
import { Perch } from "@/components/visits";
import { ComesIn, WhoseRanking } from "@/components/whose-ranking";
import { api, ApiError, type Playlist, type RankedTrack } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@/lib/cover-size";
import { TOP_THREE } from "@/lib/top-three";
import { compact, exact, formatPlaylistDuration, formatTrackDuration, normalize, percent } from "@choosy/shared/format";
import { authorOf } from "@/lib/kinds";
import { usePlayingTrackId, usePreviewStatus } from "@/lib/player";
import { usePreference } from "@/lib/preferences";
import { albumQuery, historyQuery, keep, memberTracksQuery, tracksQuery, usePlaylist, usePlaylistMutation } from "@choosy/shared/queries";
import { PLACEMENT_MATCHES, placementOf, PODIUM_FROM, rarityOf, recordOf, type Move, movesFrom } from "@choosy/shared/ranking";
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
function Views({ playlist, tracks: all }: { playlist: Playlist; tracks: RankedTrack[] | undefined }) {
  const { playlist_id: id, deezer_id: deezerId, kind, role, nb_comparisons } = playlist;
  const { chosen } = useTogether(playlist);
  const own = useQuery({ ...memberTracksQuery(id, chosen?.user_id ?? 0), enabled: chosen !== undefined });
  const tracks = chosen ? own.data : all;
  const placement = chosen ? placementOf(own.data ?? []) : playlist.placement_progress;
  const by = chosen ? `?by=${chosen.user_id}` : "";
  const { rival } = useRival(playlist);
  const client = useQueryClient();
  const [search, setSearch] = useState("");
  const [corner, setCorner] = useState<HTMLElement | null>(null);
  const view = useLocation().pathname.split("/")[3];
  const hasPodium = placement >= PODIUM_FROM && tracks !== undefined && tracks.length >= 3;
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
            <Tab to={`/playlists/${id}${by}`} active={shown === "ranking"}>Ranking</Tab>
            {hasChart && <Tab to={`/playlists/${id}/chart${by}`} active={shown === "chart"}>Track by track</Tab>}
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
      {chosen && own.error && !tracks ? (
        <ErrorState error={own.error} onRetry={() => void own.refetch()} />
      ) : !tracks ? (
        <TracksSkeleton />
      ) : chosen?.nb_comparisons === 0 && shown === "ranking" ? (
        <p className="py-12 text-center text-muted-foreground">No duel here yet.</p>
      ) : shown === "chart" ? (
        <AlbumChart tracks={tracks} />
      ) : shown === "history" ? (
        <HistoryView playlist={playlist} tracks={tracks} corner={corner} />
      ) : shown === "everyone" ? (
        <EveryoneView albumId={deezerId} />
      ) : (
        <>
          {rival ? rival.error && !rival.tracks && <ErrorState error={rival.error} onRetry={() => void rival.refetch()} /> : <Standout kind={kind} tracks={tracks} />}
          <TrackList playlist={playlist} tracks={tracks} search={search} hasPodium={hasPodium} canRemove={role === "owner" && !chosen && !rival} rival={rival} />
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
  const { openSignUp } = useShell();
  const navigate = useNavigate();
  // The halo takes the colours of the track being heard, then those of the playlist again.
  const playingId = usePlayingTrackId();
  const playing = playingId === null ? undefined : tracks.find(({ track }) => track.track_id === playingId);
  const { nb_tracks, role } = playlist;
  const mine = useMine(playlist);
  const badge = useRef<HTMLDivElement>(null);
  const [dressing, setDressing] = useState(false);
  const { record, next, progress } = recordOf(playlist);
  // Its owner changes the look of its record by touching it.
  const canDress = role === "owner" && record !== undefined;
  const reached = record ? `${record} record` : `${percent(progress)} ranked`;
  return (
    <header className="relative isolate pt-5 pb-6 lg:pt-0">
      {/* It goes under the header, over the tabs: it must let the clicks through. */}
      <div className="pointer-events-none absolute inset-x-[-50vw] -top-8 -bottom-10 -z-10 overflow-hidden mask-b-from-20%" aria-hidden>
        <Halo src={thumbnail(playing?.track.cover_url ?? playlist.picture_med)} opacity={0.25} className="scale-150 saturate-150" />
      </div>
      {role === "viewer" && <WhoseRanking key={playlist.playlist_id} playlist={playlist} mine={mine} />}
      <SharedRanking key={`shared-${playlist.playlist_id}`} playlist={playlist} />
      {/* The title is level with the top of the cover, what is under it with the bottom. */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-5 sm:grid-rows-[1fr_auto] sm:gap-x-7 sm:gap-y-3 xl:grid-cols-[auto_minmax(0,1fr)_auto]">
        <Tooltip
          anchor={badge}
          content={
            <TooltipLines
              title={<span className="inline-block first-letter:uppercase">{reached}</span>}
              detail={next && <span className="inline-block first-letter:uppercase">{`${next.name} at ${next.rounds} duels per track`}</span>}
            />
          }
        >
          <div className="group relative self-start sm:row-span-2">
            <Perch />
            {role === "viewer" ? (
              <Cover src={playlist.picture_big ?? playlist.picture_med} className={cn("w-28 sm:w-36", COVER_NOTCH)} />
            ) : (
              <RankCover playlist={playlist} isRepeated coverClassName={cn("w-28 sm:w-36", COVER_NOTCH)} />
            )}
            <RankingBadge ref={badge} isMain playlist={playlist} skin={role === "viewer" ? playlist.owner.record_skin : undefined} className={NOTCH_BADGE} />
            {canDress && (
              <button
                type="button"
                onClick={() => setDressing(true)}
                aria-label="Skin of the record"
                className={cn(NOTCH_BADGE, "cursor-pointer rounded-full")}
              />
            )}
          </div>
        </Tooltip>
        <div className="min-w-0 xl:row-span-2">
          <h1 className="-mt-1 xl:-mt-1.5 line-clamp-3 text-2xl leading-[1.1] wrap-break-word sm:line-clamp-2 sm:text-4xl xl:text-[2.75rem]" data-tip={playlist.title}>
            {playlist.title}
          </h1>
          {authorOf(playlist) && (
            <p className="mt-2 font-semibold wrap-break-word">{[authorOf(playlist), playlist.release_date?.slice(0, 4)].filter(Boolean).join(", ")}</p>
          )}
          <p className="mt-0.5 text-sm text-muted-foreground">
            <Count n={nb_tracks} one="track" />, {formatPlaylistDuration(playlist.duration_sec)}
            {role === "owner" && playlist.is_hidden && <HiddenSign className="ml-2" />}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 max-sm:col-span-2 xl:row-span-2 xl:flex-col xl:flex-nowrap xl:items-end">
          <div className="flex items-center gap-2 max-sm:w-full xl:flex-row-reverse">
            {role === "viewer" && !mine && <RankItToo playlist={playlist} />}
            {role !== "viewer" && nb_tracks >= 2 && (
              <div className="max-sm:flex-1 xl:ml-2">
                <Link to={`/playlists/${playlist.playlist_id}/duel`} viewTransition className={cn(buttonVariants(), RANK_BUTTON)}>
                  <RankEyes /> Rank
                </Link>
              </div>
            )}
            {/* The ranking of someone else is not mine to send: there, the button sends mine, once there is one. */}
            {role !== "viewer" ? (
              <ShareButton key={`share-${playlist.playlist_id}`} playlist={playlist} onSignUp={openSignUp} />
            ) : (
              mine && <ShareButton key={`share-${mine.playlist_id}`} playlist={mine} title="Share your ranking" onSignUp={openSignUp} />
            )}
            <PlaylistMenu key={`menu-${playlist.playlist_id}`} playlist={playlist} onGone={() => void navigate("/")} />
          </div>
          <FriendFaces key={playlist.playlist_id} kind={playlist.kind} deezerId={playlist.deezer_id} except={playlist.playlist_id} />
        </div>
      </div>
      {canDress && <RecordSkinDialog playlist={playlist} open={dressing} onOpenChange={setDressing} />}
    </header>
  );
}

/** A favourite so far ahead that few rankings have one. */
function Standout({ kind, tracks: [first, ...others] }: { kind: Playlist["kind"]; tracks: RankedTrack[] }) {
  if (!first?.one_in) return null;
  const lead = first.elo_rating - others.reduce((sum, row) => sum + row.elo_rating, 0) / others.length;
  return (
    <p className="mb-5 max-w-2xl text-sm text-balance">
      <strong className="font-semibold">{first.track.title}</strong> stands out, {Math.round(lead)} points above the average.{" "}
      <span className="text-muted-foreground">
        <HowWord to={`${MATHS_PATH}#standout`}>{rarityOf(first.one_in, kind)}</HowWord>
      </span>
    </p>
  );
}

/** Someone else's playlist or album: the same one from Deezer, to rank on one's own side. */
function RankItToo({ playlist }: { playlist: Playlist }) {
  const navigate = useNavigate();
  const { start, isStarting } = useStartRanking(playlist, ({ playlist_id }) => void navigate(`/playlists/${playlist_id}`));
  return (
    <Button busy={isStarting} onClick={start} className={RANK_BUTTON}>
      <RankEyes /> Rank it too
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

/** The rank, and how far the track moved: beside it, or under it on a phone, where the titles need the room. */
const WITH_MOVE = "grid items-center text-center sm:grid-cols-[minmax(0,1fr)_3.25rem]";
const MOVE_WIDTH = "[--move-width:0.75rem] sm:[--move-width:3.75rem]";

/** On a phone, the titles take the room of the button that removes a track, for those who have none. */
const ROW_TO_READ = "max-sm:grid-cols-[max(1.75rem,var(--rank-width))_minmax(0,1fr)_auto]";

/** Room for that many figures. `ch` is measured on the list, in the base size; the figures are in `text-sm`. */
const figures = (count: number) => `${count * 0.875}ch`;
const record = (row: RankedTrack, format = compact) => [row.wins, row.draws, row.losses].map(format).join(" / ");

const FIRST_ROWS = 20;
/** The height of a row, in rem, until it is drawn: a guess is enough. */
const ROW_REM = 3.75;

interface TrackListProps {
  playlist: Playlist;
  tracks: RankedTrack[];
  search: string;
  /** The first three are sure enough to stand out. */
  hasPodium: boolean;
  canRemove: boolean;
  /** Another ranking of the same tracks: each row says how far it is from its place there. */
  rival: Rival | undefined;
}

function TrackList({ playlist, tracks, search, hasPodium, canRemove, rival }: TrackListProps) {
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

  const moves = rival?.tracks && movesFrom(rival.tracks, tracks);
  const ties = tiesOf(tracks);
  const rows = tracks
    .map((row, i) => ({
      row,
      rank: row.matches_played > 0 ? i + 1 : null,
      ...ties[i]!,
    }))
    .filter(({ row: { track } }) => !needle || normalize(`${track.title} ${track.artist} ${track.album}`).includes(needle));

  const columns = {
    "--rank-width": rival ? `calc(${figures(String(tracks.length).length)} + var(--move-width))` : figures(String(tracks.length).length),
    // The two " / " are about as wide as three figures.
    "--record-width": figures(tracks.reduce((longest, row) => Math.max(longest, record(row).length), 0) - 3),
  } as CSSProperties;

  // The first screen at once, the others just after, little by little: hundreds of rows together would freeze the page.
  const drawn = useDeferredValue(rows.length, FIRST_ROWS);

  return (
    <section aria-label="Tracks" className={MOVE_WIDTH} style={columns}>
      <div className={cn(ROW[playlist.kind], "border-b py-2 text-xs font-medium text-muted-foreground max-sm:hidden")} aria-hidden>
        <span className={cn("text-center", rival && WITH_MOVE)}>
          <span>#</span>
          {rival && <span data-tip={`Places above or below ${rival.whose} ranking`}>Moved</span>}
        </span>
        <span>Track</span>
        {playlist.kind === "playlist" && <span className="max-xl:hidden">Album</span>}
        <span className="text-right max-xl:hidden" data-tip="Wins, draws, losses">
          W / D / L
        </span>
        <span className="text-right">Length</span>
        <span className="text-right">Rating</span>
      </div>
      {/* As tall as the whole list from the start: Back returns to where one was in it. */}
      <ol className="pt-1" style={drawn < rows.length ? { minHeight: `${rows.length * ROW_REM}rem` } : undefined}>
        {rows.slice(0, drawn).map(({ row, ...place }) => (
          <TrackRow
            key={row.track.track_id}
            kind={playlist.kind}
            row={row}
            {...place}
            onPodium={hasPodium && place.rank !== null && place.rank <= 3}
            onRemove={canRemove ? askRemoval : undefined}
            whose={moves && rival?.whose}
            move={moves?.get(row.track.track_id)}
          />
        ))}
      </ol>
      <TieLegend rows={tracks}>Tied for now: more duels will tell them apart.</TieLegend>
      {playlist.nb_comparisons > 0 && rows.length > 0 && (
        <HowLink section="ratings" className="mt-6 ml-3 inline-block">
          How is this calculated?
        </HowLink>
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
  /** Whose ranking it is compared with, and how far the track is from its place there. */
  whose?: string;
  move?: Move;
}

/** There may be hundreds: a search or a dialog does not draw them again. */
const TrackRow = memo(function TrackRow({ kind, row, rank, tiedAbove, tiedBelow, onPodium, onRemove, whose, move }: TrackRowProps) {
  const { track } = row;
  const status = usePreviewStatus(track.track_id);
  const playing = status === "playing";
  return (
    // Not drawn out of sight. On its own element: it cuts what it holds to its shape, and the rounded corners would cut the brackets of the ties.
    <li className="[contain-intrinsic-size:auto_3.75rem] [content-visibility:auto]">
      <div className={cn(ROW[kind], !onRemove && ROW_TO_READ, "group relative rounded-xl py-1.5 transition-colors hover:bg-foreground/5", status !== "idle" && "bg-foreground/5")}>
        <TieBracket tiedAbove={tiedAbove} tiedBelow={tiedBelow} />
        <span className={cn("text-sm tabular-nums", whose ? WITH_MOVE : "flex items-center justify-center")}>
          <span className={cn("flex justify-center text-muted-foreground", onPodium && TOP_THREE)}>
            {playing ? <Equalizer className="text-primary-text" /> : (rank ?? <span role="img" aria-label="Not ranked yet" data-tip="Not ranked yet">–</span>)}
          </span>
          {whose && rank && <Moved move={move} whose={whose} />}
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
            <p className={cn("truncate font-medium", playing && "text-primary-text")} data-tip={track.title}>
              {track.title}
            </p>
            <p className="truncate text-sm text-muted-foreground">{track.artist}</p>
          </div>
        </div>
        {kind === "playlist" && (
          <span className="truncate text-sm text-muted-foreground max-xl:hidden" data-tip={track.album}>
            {track.album}
          </span>
        )}
        <span
          className="text-right text-sm text-muted-foreground tabular-nums max-xl:hidden"
          data-tip={record(row) === record(row, exact) ? undefined : record(row, exact)}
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
      </div>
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
      data-tip={placing ? `${row.matches_played} of ${PLACEMENT_MATCHES} placement duels` : undefined}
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
