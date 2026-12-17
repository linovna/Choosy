import { Cover } from "@/components/cover";
import { HowLink, HowWord, MATHS_PATH } from "@/components/how-link";
import { Equalizer, PreviewButton } from "@/components/media";
import { TieBracket, TieLegend, tiesOf } from "@/components/ties";
import type { AlbumRanking } from "@/lib/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@/lib/cover-size";
import { usePreview } from "@/lib/player";
import { rarityOf, TOP_THREE } from "@/lib/ranking";

/** The tracks of an album as everyone ranks them, with what the figures mean. */
export function CommonRanking({ album }: { album: AlbumRanking }) {
  const rated = album.tracks.filter((row) => row.score !== null);
  const ties = tiesOf(album.tracks);
  return (
    <>
      {rated.length === 0 && (
        <p className="mb-4 text-sm text-muted-foreground">
          The common ranking appears once {album.people_needed === 1 ? "someone has" : `${album.people_needed} people have`} ranked this album.
        </p>
      )}
      <section aria-label="Tracks">
        {rated.length > 0 && (
          <p className="mb-3 text-sm text-muted-foreground">
            How often people prefer each track to another one of the album. At 50%, as often as not.
          </p>
        )}
        {album.one_in !== null && rated[0] && (
          <p className="mb-5 max-w-2xl text-sm text-balance">
            <strong className="font-semibold">{rated[0].track.title}</strong> stands out for everyone.{" "}
            <span className="text-muted-foreground">
              <HowWord to={`${MATHS_PATH}#standout`}>{rarityOf(album.one_in, "album")}</HowWord>
            </span>
          </p>
        )}
        <ol>
          {album.tracks.map((row, i) => (
            <Row key={row.track.track_id} row={row} {...ties[i]!} rank={row.score === null ? null : i + 1} />
          ))}
        </ol>
        <TieLegend rows={album.tracks}>Tied for now: more rankings will tell them apart.</TieLegend>
        {rated.length > 0 && (
          <HowLink section="everyone" className="mt-6 ml-3 inline-block">
            How is this calculated?
          </HowLink>
        )}
      </section>
    </>
  );
}

interface RowProps {
  row: AlbumRanking["tracks"][number];
  rank: number | null;
  tiedAbove: boolean;
  tiedBelow: boolean;
}

function Row({ row: { track, score }, rank, tiedAbove, tiedBelow }: RowProps) {
  const { status } = usePreview(track.track_id);
  const playing = status === "playing";
  return (
    <li
      className={cn(
        "group relative grid grid-cols-[1.75rem_3rem_minmax(0,1fr)_3rem] items-center gap-x-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-foreground/5 sm:grid-cols-[2rem_3rem_minmax(0,1fr)_minmax(0,1fr)_3rem] sm:gap-x-4 sm:px-3",
        status !== "idle" && "bg-foreground/5",
      )}
    >
      <TieBracket tiedAbove={tiedAbove} tiedBelow={tiedBelow} />
      <span
        className={cn(
          "flex items-center justify-center text-sm text-muted-foreground tabular-nums",
          rank && TOP_THREE[rank - 1],
        )}
      >
        {playing ? <Equalizer className="text-primary-text" /> : (rank ?? "–")}
      </span>
      <div className="relative">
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
      <div className={cn("h-1.5 overflow-hidden rounded-full max-sm:hidden", score !== null && "bg-foreground/10")} aria-hidden>
        {score !== null && <div className="h-full rounded-full bg-foreground/60" style={{ width: `${score * 100}%` }} />}
      </div>
      <span className="text-right font-semibold tabular-nums">{score === null ? "–" : `${Math.round(score * 100)}%`}</span>
    </li>
  );
}
