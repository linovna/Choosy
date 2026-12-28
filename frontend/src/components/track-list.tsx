import { XIcon } from "lucide-react";
import { type CSSProperties, memo, useCallback, useDeferredValue, useRef, useState } from "react";
import { toast } from "sonner";
import { Moved, type Rival, type Subject } from "@/components/compare";
import { Cover } from "@/components/cover";
import { HowLink } from "@/components/how-link";
import { Equalizer, PreviewButton } from "@/components/media";
import { SongDialog } from "@/components/song-dialog";
import { TieBracket, TieLegend } from "@/components/ties";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { api, type Playlist, type RankedTrack } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@choosy/shared/cover-size";
import { TOP_THREE } from "@/lib/top-three";
import { compact, exact, formatTrackDuration, normalize } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { usePreviewStatus } from "@/lib/player";
import { usePreference } from "@/lib/preferences";
import { keep, usePlaylistMutation } from "@choosy/shared/queries";
import { duelsOf, PLACEMENT_MATCHES, type Move, movesFrom, tiesOf } from "@choosy/shared/ranking";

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
  subject: Subject;
  tracks: RankedTrack[];
  search: string;
  /** The first three are sure enough to stand out. */
  hasPodium: boolean;
  /** My own ranking: its tracks can be taken out of it, and tell their duels. */
  isMine?: boolean;
  /** Another ranking of the same tracks: each row says how far it is from its place there. */
  rival: Rival | undefined;
}

export function TrackList({ subject, tracks, search, hasPodium, isMine = false, rival }: TrackListProps) {
  const needle = normalize(useDeferredValue(search));
  const { kind } = subject.music;
  const showRatings = usePreference("showRatings");
  const playlistId = subject.mine?.playlist_id ?? 0;
  const [opened, setOpened] = useState<RankedTrack | null>(null);
  const [toRemove, setToRemove] = useState<RankedTrack | null>(null);
  const remove = usePlaylistMutation(
    (trackId: number) => api.removeTrack(playlistId, trackId),
    keep.withoutTrack,
    `remove-${playlistId}`,
  );

  // `isPending` comes a little after the click: a double click could be faster.
  const sent = useRef(false);
  const confirmRemoval = ({ track }: RankedTrack) => {
    if (sent.current) return;
    sent.current = true;
    remove.mutate(track.track_id, {
      onSuccess: () => {
        setToRemove(null);
        toast.success(t("{title} removed", { title: track.title }));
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

  const ranked = tracks.filter((row) => row.matches_played > 0);
  const waiting = tracks.filter((row) => row.matches_played === 0);
  // Before the first duel, none has a place: nothing to tell apart.
  const hasRanked = ranked.length > 0;
  const moves = rival?.tracks && movesFrom(rival.tracks.filter((row) => row.matches_played > 0), ranked);
  const inOrder = [...ranked, ...waiting];
  const ties = tiesOf(inOrder);
  const rows = inOrder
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
    <section aria-label={t("Tracks")} className={MOVE_WIDTH} style={columns}>
      <div className={cn(ROW[kind], "border-b py-2 text-xs font-medium text-muted-foreground max-sm:hidden")} aria-hidden>
        <span className={cn("text-center", rival && WITH_MOVE)}>
          <span>#</span>
          {rival && <span data-tip={t("Places above or below {ranking}", { ranking: rival.ranking })}>{t("Moved")}</span>}
        </span>
        <span>{t("Track")}</span>
        {kind === "playlist" && <span className="max-xl:hidden">{t("Album")}</span>}
        <span className="text-right max-xl:hidden" data-tip={t("Wins, draws, losses")}>
          {t("W / D / L")}
        </span>
        <span className="text-right">{t("Length")}</span>
        {showRatings ? <span className="text-right">{t("Rating")}</span> : <span />}
      </div>
      {/* As tall as the whole list from the start: Back returns to where one was in it. */}
      <ol className="pt-1" style={drawn < rows.length ? { minHeight: `${rows.length * ROW_REM}rem` } : undefined}>
        {rows.slice(0, drawn).map(({ row, ...place }) => (
          <TrackRow
            key={row.track.track_id}
            kind={kind}
            row={row}
            {...place}
            isWaiting={hasRanked && place.rank === null}
            isApart={hasRanked && row === waiting[0]}
            onPodium={hasPodium && place.rank !== null && place.rank <= 3}
            onOpen={setOpened}
            onRemove={isMine ? askRemoval : undefined}
            ranking={moves && rival?.ranking}
            move={moves?.get(row.track.track_id)}
          />
        ))}
      </ol>
      <TieLegend rows={tracks}>{t("Tied for now: more duels will tell them apart.")}</TieLegend>
      {rows.some(({ row }) => row.matches_played > 0) && rows.length > 0 && (
        <HowLink section="ratings" className="mt-6 ml-3 inline-block">
          {t("How is this calculated?")}
        </HowLink>
      )}
      {rows.length === 0 && <p className="py-12 text-center text-muted-foreground">{t("No track matches “{search}”.", { search })}</p>}

      <SongDialog subject={subject} row={opened} told={isMine && opened ? duelsOf(opened, tracks) : undefined} onClose={() => setOpened(null)} />
      <ConfirmDialog
        open={toRemove !== null}
        onOpenChange={(open) => !open && setToRemove(null)}
        title={toRemove ? t("Remove {name}?", { name: toRemove.track.title }) : t("Remove this track?")}
        description={t(kind === "album" ? "It comes back at the next update if it is still in the Deezer album." : "It comes back at the next update if it is still in the Deezer playlist.")}
        confirmLabel={t("Remove")}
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
  /** Without a duel yet, among others that have a place. */
  isWaiting: boolean;
  /** The first of those: a little space tells them from the others. */
  isApart: boolean;
  onOpen: (row: RankedTrack) => void;
  onRemove?: (row: RankedTrack) => void;
  /** The ranking it is compared with, as `Moved` says it, and how far the track is from its place there. */
  ranking?: string;
  move?: Move;
}

/** There may be hundreds: a search or a dialog does not draw them again. */
const TrackRow = memo(function TrackRow({ kind, row, rank, tiedAbove, tiedBelow, onPodium, isWaiting, isApart, onOpen, onRemove, ranking, move }: TrackRowProps) {
  const { track } = row;
  const status = usePreviewStatus(track.track_id);
  const playing = status === "playing";
  return (
    // Not drawn out of sight. On its own element: it cuts what it holds to its shape, and the rounded corners would cut the brackets of the ties.
    <li className={cn("[contain-intrinsic-size:auto_3.75rem] [content-visibility:auto]", isApart && "mt-3")}>
      <div className={cn(ROW[kind], !onRemove && ROW_TO_READ, "group relative rounded-xl py-1.5 transition-colors hover:bg-foreground/5", status !== "idle" && "bg-foreground/5")}>
        <TieBracket tiedAbove={tiedAbove} tiedBelow={tiedBelow} />
        <span className={cn("text-sm tabular-nums", ranking ? WITH_MOVE : "flex items-center justify-center")}>
          <span className={cn("flex justify-center text-muted-foreground", onPodium && TOP_THREE)}>
            {playing ? <Equalizer className="text-primary-text" /> : (rank ?? <span role="img" aria-label={t("Not in a duel yet")} data-tip={t("Not in a duel yet")}>–</span>)}
          </span>
          {ranking && rank && <Moved move={move} ranking={ranking} />}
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
          <button type="button" aria-haspopup="dialog" onClick={() => onOpen(row)} className="min-w-0 flex-1 cursor-pointer rounded-lg text-left">
            <span className={cn("block truncate font-medium", isWaiting && "text-muted-foreground", playing && "text-primary-text")} data-tip={track.title}>
              {track.title}
            </span>
            <span className="block truncate text-sm text-muted-foreground">{track.artist}</span>
          </button>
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
            aria-label={t("Remove {name}", { name: track.title })}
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
  // Its place stays, for the button beside it.
  if (!usePreference("showRatings")) return <span />;
  return (
    <span
      className={cn("text-right font-semibold tabular-nums", placing && "font-normal text-muted-foreground")}
      data-tip={placing ? t("{n} of {total} placement duels", { n: row.matches_played, total: PLACEMENT_MATCHES }) : undefined}
    >
      {row.matches_played > 0 ? Math.round(row.elo_rating) : "–"}
      {showMargins && row.matches_played > 0 && (
        <span className="block text-xs font-normal text-muted-foreground">±{Math.round(2 * row.doubt)}</span>
      )}
    </span>
  );
}
