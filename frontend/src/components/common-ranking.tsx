import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { useLocation } from "react-router";
import { AlbumChart } from "@/components/album-chart";
import { ComparedWith, Moved, type Subject, useRival } from "@/components/compare";
import { Count } from "@/components/count";
import { Cover } from "@/components/cover";
import { Skeleton } from "@/components/feedback";
import { Favourites } from "@/components/favourites";
import { HowLink } from "@/components/how-link";
import { Equalizer, PreviewButton } from "@/components/media";
import { PersonRow } from "@/components/person-row";
import { PopularityDots } from "@/components/popularity";
import { SongDialog } from "@/components/song-dialog";
import { TieBracket, TieLegend } from "@/components/ties";
import { Dialog } from "@/components/ui/dialog";
import { Ways } from "@/components/ways";
import type { AlbumRanking, Track } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@choosy/shared/cover-size";
import { plural } from "@choosy/shared/format";
import { albumPeopleQuery, useMe } from "@choosy/shared/queries";
import { TOP_THREE } from "@/lib/top-three";
import { usePreview } from "@/lib/player";
import { formatMark, movesFrom, popularityOf, tiesOf } from "@choosy/shared/ranking";
import { ofEveryone, useSongs } from "@choosy/shared/versions";

interface CommonRankingProps {
  album: AlbumRanking;
  subject: Subject;
  /** Its address: track by track, it is at `/chart` under it. */
  base: string;
}

/** The tracks of an album as everyone ranks them, with what the figures mean, or in the order of the album. */
export function CommonRanking({ album, subject, base }: CommonRankingProps) {
  const { pathname } = useLocation();
  const [opened, setOpened] = useState<Track | null>(null);
  const isRated = album.tracks.some((row) => row.score !== null);
  const isChart = isRated && pathname === `${base}/chart`;
  const rival = useRival(subject, "everyone");
  const { data: mySongs } = useSongs(isChart && subject.mine?.nb_comparisons ? { source: { from: "playlist", id: subject.mine.playlist_id } } : undefined);
  const songs = ofEveryone(album);
  const moves = rival?.tracks && movesFrom(rival.tracks, songs);
  // The favourites have their own place, above the list.
  const others = album.tracks.slice(album.nb_favourites);
  const ties = tiesOf(others);
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div>
          {album.nb_people > 0 && (
            <WhoRanks album={album} />
          )}
          {isRated && !isChart && (
            <div className="flex text-sm text-muted-foreground">
              <ComparedWith subject={subject} shown="everyone" />
            </div>
          )}
        </div>
        {isRated && (
          <Ways
            label="Views of the common ranking"
            ways={[
              { to: base, name: "Ranking", active: !isChart },
              { to: `${base}/chart`, name: "Track by track", active: isChart },
            ]}
          />
        )}
      </div>
      {isChart ? (
        <AlbumChart tracks={songs} mine={mySongs} isPopularity />
      ) : (
        <>
          {!isRated && (
            <p className="mb-4 text-sm text-muted-foreground">
              The common ranking appears once {album.people_needed === 1 ? "someone has" : `${album.people_needed} people have`} ranked this album.
            </p>
          )}
          <Favourites album={album} movedOf={rival && ((id) => <Moved move={moves?.get(id)} whose={rival.whose} />)} />
          <section aria-label="Tracks" className={rival ? "[--first:2.75rem] sm:[--first:5.5rem]" : "[--first:1.75rem] sm:[--first:2rem]"}>
            {isRated && (
              <div className={cn(ROW, "border-b py-2 text-xs font-medium text-muted-foreground")} aria-hidden>
                <span className={cn("text-center", rival && WITH_MOVE)}>
                  <span>#</span>
                  {rival && <span className="max-sm:hidden" data-tip={`Places above or below ${rival.whose} ranking`}>Moved</span>}
                </span>
                <span className="col-span-2">Track</span>
                <span className="text-right" data-tip="How often it is preferred to the other tracks of the album">
                  Popularity
                </span>
              </div>
            )}
            <ol className="pt-1">
              {others.map((row, i) => (
                <Row
                  key={row.track.track_id}
                  row={row}
                  {...ties[i]!}
                  rank={row.score === null ? null : album.nb_favourites + i + 1}
                  moved={rival && row.score !== null && <Moved move={moves?.get(row.track.track_id)} whose={rival.whose} />}
                  onOpen={setOpened}
                />
              ))}
            </ol>
            <TieLegend rows={others}>Tied for now: more rankings will tell them apart.</TieLegend>
            {isRated && (
              <HowLink section="everyone" className="mt-6 ml-3 inline-block">
                How is this calculated?
              </HowLink>
            )}
          </section>
        </>
      )}
      <SongDialog subject={subject} row={opened && { track: opened }} onClose={() => setOpened(null)} />
    </>
  );
}

/** How many people, and who. */
function WhoRanks({ album: { album_id, nb_people } }: { album: AlbumRanking }) {
  const [open, setOpen] = useState(false);
  const { data: me } = useMe();
  const { data: people } = useQuery({ ...albumPeopleQuery(album_id), enabled: open });
  const count = <Count n={nb_people} one="person" many="people" />;
  // A guest has no profile, and sees none.
  if (!me || me.is_guest) return <p className="font-semibold">Ranked by {count}</p>;
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="cursor-pointer rounded-lg font-semibold underline-offset-4 hover:underline">
        Ranked by {count}
      </button>
      <Dialog open={open} onOpenChange={setOpen} title="Who ranks it">
        {!people ? (
          <Skeleton className="h-40" />
        ) : people.length === 0 ? (
          <p className="text-muted-foreground">Nobody else yet.</p>
        ) : (
          <ul className="-mx-3 max-h-96 overflow-y-auto px-3">
            {people.map((person) => (
              <PersonRow key={person.user_id} person={person} to={`/playlists/${person.playlist_id}`} detail={plural(person.nb_comparisons, "duel")} onOpen={() => setOpen(false)} />
            ))}
          </ul>
        )}
      </Dialog>
    </>
  );
}

/** The rank, and how far the track moved: beside it, or under it on a phone. */
const WITH_MOVE = "grid items-center text-center sm:grid-cols-[minmax(0,1fr)_3.25rem]";

/** The marks are as wide as each other, so that the dots line up. */
const ROW = "grid grid-cols-[var(--first)_3rem_minmax(0,1fr)_auto] items-center gap-x-3 px-2 sm:gap-x-4 sm:px-3";

interface RowProps {
  row: AlbumRanking["tracks"][number];
  rank: number | null;
  tiedAbove: boolean;
  tiedBelow: boolean;
  /** How far it is from its place in another ranking. */
  moved: ReactNode;
  onOpen: (track: Track) => void;
}

function Row({ row: { track, score }, rank, tiedAbove, tiedBelow, moved, onOpen }: RowProps) {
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
      <span className={cn("text-sm tabular-nums", moved ? WITH_MOVE : "flex items-center justify-center")}>
        <span className={cn("flex justify-center text-muted-foreground", rank && rank <= 3 && TOP_THREE)}>{playing ? <Equalizer className="text-primary-text" /> : (rank ?? "–")}</span>
        {moved}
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
      <button type="button" aria-haspopup="dialog" onClick={() => onOpen(track)} className="min-w-0 cursor-pointer rounded-lg text-left">
        <span className={cn("block truncate font-medium", playing && "text-primary-text")} data-tip={track.title}>
          {track.title}
        </span>
        <span className="block truncate text-sm text-muted-foreground">{track.artist}</span>
      </button>
      {/* On a phone, the dots go under the mark: the title keeps its room. */}
      <div className="flex flex-col-reverse items-end gap-1.5 sm:flex-row sm:items-center sm:gap-4">
        {score !== null && <PopularityDots mark={popularityOf(score)} className="h-1.5 sm:h-2.5" />}
        <span className="text-right leading-none font-semibold tabular-nums sm:w-9 sm:text-lg sm:leading-none">
          {score === null ? "–" : formatMark(popularityOf(score))}
          {score !== null && <span className="sr-only"> out of 10</span>}
        </span>
      </div>
    </li>
  );
}
