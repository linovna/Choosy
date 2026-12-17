import { Cover } from "@/components/cover";
import { HowLink, HowWord, MATHS_PATH } from "@/components/how-link";
import { Equalizer, PreviewButton } from "@/components/media";
import { PopularityDots } from "@/components/popularity";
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
        {album.one_in !== null && rated[0] && (
          <p className="mb-5 max-w-2xl text-sm text-balance">
            <strong className="font-semibold">{rated[0].track.title}</strong> stands out for everyone.{" "}
            <span className="text-muted-foreground">
              <HowWord to={`${MATHS_PATH}#standout`}>{rarityOf(album.one_in, "album")}</HowWord>
            </span>
          </p>
        )}
        {rated.length > 0 && (
          <div className={cn(ROW, "border-b py-2 text-xs font-medium text-muted-foreground")} aria-hidden>
            <span className="text-center">#</span>
            <span className="col-span-2">Track</span>
            <span className="text-right" data-tip="How often it is preferred to the other tracks of the album">
              Popularity
            </span>
          </div>
        )}
        <ol className="pt-1">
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

/** The marks are as wide as each other, so that the dots line up. */
const ROW = "grid grid-cols-[1.75rem_3rem_minmax(0,1fr)_auto] items-center gap-x-3 px-2 sm:grid-cols-[2rem_3rem_minmax(0,1fr)_auto] sm:gap-x-4 sm:px-3";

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
        ROW,
        "group relative rounded-xl py-1.5 transition-colors hover:bg-foreground/5",
        status !== "idle" && "bg-foreground/5",
      )}
    >
      <TieBracket tiedAbove={tiedAbove} tiedBelow={tiedBelow} />
      <span className={cn("flex items-center justify-center text-sm text-muted-foreground tabular-nums", rank && rank <= 3 && TOP_THREE)}>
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
      {/* On a phone, the dots go under the mark: the title keeps its room. */}
      <div className="flex flex-col-reverse items-end gap-1.5 sm:flex-row sm:items-center sm:gap-4">
        {score !== null && <PopularityDots mark={score * 10} className="h-1.5 sm:h-2.5" />}
        <span className="text-right leading-none font-semibold tabular-nums sm:w-9 sm:text-lg sm:leading-none">
          {score === null ? "–" : (score * 10).toFixed(1)}
          {score !== null && <span className="sr-only"> out of 10</span>}
        </span>
      </div>
    </li>
  );
}
