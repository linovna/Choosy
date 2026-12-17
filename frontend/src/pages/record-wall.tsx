import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Disc3Icon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Cover } from "@/components/cover";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback";
import { RecordDisc } from "@/components/ranking-badge";
import { buttonVariants } from "@/components/ui/button";
import type { Playlist, RecordName } from "@/lib/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@/lib/cover-size";
import { plural } from "@/lib/format";
import { onIntent } from "@/lib/intent";
import { playlistsQuery, prefetchPlaylist, skinsQuery, useMe } from "@/lib/queries";
import { duelsLeft, RECORD_NAMES, recordOf } from "@/lib/ranking";
import { isKnown, skinOf, wallSkins, type SkinName } from "@/lib/trophies";

const FRAMES: Record<RecordName, string> = { gold: "frame-gold", platinum: "frame-platinum", diamond: "frame-prism" };
const METALS: Record<RecordName, string> = { gold: "text-gold", platinum: "text-platinum", diamond: "text-diamond" };
const GRID = "grid grid-flow-dense grid-cols-2 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(11.5rem,1fr))] sm:gap-6";
/** Those that move when the page opens, one after the other: the first rows, not the whole wall. */
const ARRIVING = 12;

/**
 * Every ranking that earned a record, framed like the records on the walls of a studio. The rarest first, and the first one
 * larger. The skins found share the wall: the more one has, the richer it looks.
 */
export function RecordWall() {
  const { data: playlists, error, refetch } = useQuery(playlistsQuery);
  const { data: skins, isError: skinsFailed } = useQuery(skinsQuery);
  const { data: me } = useMe();
  if (error && !playlists) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!playlists || (!skins && !skinsFailed))
    return (
      <div className={GRID} aria-label="Loading">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="aspect-4/5 rounded-xl" />
        ))}
      </div>
    );

  const rarity = (playlist: Playlist) => RECORD_NAMES.indexOf(recordOf(playlist).record!);
  const framed = playlists
    .filter((p) => recordOf(p).record)
    .sort((a, b) => rarity(b) - rarity(a) || (b.last_duel_at ?? "").localeCompare(a.last_duel_at ?? ""));
  const dressed = wallSkins(
    framed.map((p) => p.playlist_id),
    skinOf(me?.record_skin),
    (skins ?? []).filter((skin) => skin.is_earned).map((skin) => skin.name).filter(isKnown),
  );
  // A single one, the closest: a list of what is missing would look like falling behind.
  const [next] = playlists
    .filter((p) => p.role !== "viewer" && p.nb_tracks >= 2 && recordOf(p).next)
    .sort((a, b) => duelsLeft(a) - duelsLeft(b));

  if (framed.length === 0 && !next)
    return (
      <EmptyState icon={<Disc3Icon />} title="Your wall is waiting" action={<Link to="/" className={buttonVariants({ variant: "secondary" })}>Pick albums</Link>}>
        Rank an album, and its gold record hangs here.
      </EmptyState>
    );
  return (
    <ul aria-label="Your records" className={GRID}>
      {framed.map((playlist, i) => (
        <FramedRecord key={playlist.playlist_id} playlist={playlist} record={recordOf(playlist).record!} skin={dressed[i]!} place={i} />
      ))}
      {next && <NextRecord playlist={next} record={recordOf(next).next!.name} />}
    </ul>
  );
}

function FramedRecord({ playlist, record, skin, place }: { playlist: Playlist; record: RecordName; skin: SkinName; place: number }) {
  const client = useQueryClient();
  const cover = thumbnail(playlist.picture_big ?? playlist.picture_med);
  return (
    <li
      className={cn(
        "group relative flex rounded-xl p-1.5 shadow-xl shadow-black/50 transition-transform duration-300 ease-out-soft focus-within:-translate-y-1 hover:-translate-y-1 motion-reduce:transition-none",
        FRAMES[record],
        place === 0 && "col-span-2 row-span-2",
      )}
    >
      <Mat>
        {cover && <img src={cover} alt="" loading="lazy" className="absolute inset-0 size-full scale-150 object-cover opacity-75 blur-2xl" />}
        <RecordDisc
          record={record}
          skin={skin}
          twinkles
          ranking={playlist.playlist_id}
          arrives={place < ARRIVING ? place * 70 : undefined}
          className="relative m-auto aspect-square w-3/4 drop-shadow-[0_6px_10px_rgb(0_0_0/0.5)]"
        />
        <div className="relative flex items-center gap-2 bg-page/60 p-2 sm:gap-2.5 sm:p-2.5">
          <Cover src={cover} className="size-8 shrink-0 rounded sm:size-10" />
          <div className="min-w-0">
            <Link
              to={`/playlists/${playlist.playlist_id}`}
              title={playlist.title}
              {...onIntent(() => prefetchPlaylist(client, playlist))}
              className="block truncate text-sm font-semibold after:absolute after:-inset-96"
            >
              {playlist.title}
            </Link>
            <p className="truncate text-xs text-muted-foreground">
              {/* The frame says it too, and a phone has no room for both. */}
              <span className="max-sm:sr-only">
                <span className={cn("font-semibold capitalize", METALS[record])}>{record}</span> ·{" "}
              </span>
              {plural(playlist.nb_comparisons, "duel")}
            </p>
          </div>
        </div>
        {/* The light on the glass. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-linear-to-r from-transparent via-white/25 to-transparent group-hover:left-[150%] group-hover:transition-[left] group-hover:duration-700 motion-reduce:hidden"
        />
      </Mat>
    </li>
  );
}

/** An empty place on the wall: it invites, and says how close it is. */
function NextRecord({ playlist, record }: { playlist: Playlist; record: RecordName }) {
  return (
    <li className="group relative rounded-xl border-2 border-dashed border-border p-1 transition-colors focus-within:border-foreground/40 hover:border-foreground/40">
      <Mat>
        <RecordDisc record={record} ranking={playlist.playlist_id} className="m-auto aspect-square w-3/4 opacity-15 brightness-0 invert" />
        <div className="flex items-center gap-2 p-2 sm:gap-2.5 sm:p-2.5">
          <Cover src={thumbnail(playlist.picture_big ?? playlist.picture_med)} className="size-8 shrink-0 rounded sm:size-10" />
          <div className="min-w-0">
            <Link
              to={`/playlists/${playlist.playlist_id}/duel`}
              state={{ from: "/collection" }}
              title={`Rank ${playlist.title}`}
              className="block truncate text-sm font-semibold after:absolute after:-inset-96"
            >
              {playlist.title}
            </Link>
            <p className="text-xs text-muted-foreground">
              {plural(duelsLeft(playlist), "duel")} to <span className={cn("font-semibold", METALS[record])}>{record}</span>
            </p>
          </div>
        </div>
      </Mat>
    </li>
  );
}

const Mat = ({ children }: { children: ReactNode }) => (
  <div className="relative isolate flex aspect-4/5 grow flex-col overflow-hidden rounded-md bg-page">{children}</div>
);
