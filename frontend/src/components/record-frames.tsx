import { useQueryClient } from "@tanstack/react-query";
import { PaletteIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Cover } from "@/components/cover";
import { RecordDisc } from "@/components/ranking-badge";
import type { Playlist, ProfilePlaylist, RecordName } from "@/lib/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@/lib/cover-size";
import { plural } from "@/lib/format";
import { onIntent } from "@/lib/intent";
import { prefetchPlaylist } from "@/lib/queries";
import { RECORD_NAMES, recordOf } from "@/lib/ranking";
import { isKnown, skinOf, wallSkins, type SkinName } from "@/lib/trophies";

const FRAMES: Record<RecordName, string> = { gold: "frame-gold", platinum: "frame-platinum", diamond: "frame-ice" };
export const METALS: Record<RecordName, string> = { gold: "text-gold", platinum: "text-platinum", diamond: "text-diamond" };
export const WALL_GRID = "grid grid-flow-dense grid-cols-2 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(11.5rem,1fr))] sm:gap-6";
/** Those that move when the page opens, one after the other: the first rows, not the whole wall. */
const ARRIVING = 12;

interface RecordFramesProps {
  playlists: (Playlist | ProfilePlaylist)[];
  /** The skin this person wears, and those they found. */
  worn: string | null | undefined;
  found: string[];
  label: string;
  /** On one's own wall: to choose the skin of a record. */
  onDress?: (playlist: Playlist) => void;
  /** After the last frame. */
  children?: ReactNode;
}

/**
 * The rankings that earned a record, framed like the records on the walls of a studio. The rarest first, then in the order
 * given. The skins found share the wall: the more there are, the richer it looks.
 */
export function RecordFrames({ playlists, worn, found, label, onDress, children }: RecordFramesProps) {
  const rarity = (playlist: Playlist | ProfilePlaylist) => RECORD_NAMES.indexOf(recordOf(playlist).record!);
  const framed = playlists.filter((p) => recordOf(p).record).sort((a, b) => rarity(b) - rarity(a));
  const dressed = wallSkins(
    framed.map((p) => p.playlist_id),
    skinOf(worn),
    found.filter(isKnown),
  );
  return (
    <ul aria-label={label} className={WALL_GRID}>
      {framed.map((playlist, i) => (
        <FramedRecord
          key={playlist.playlist_id}
          playlist={playlist}
          record={recordOf(playlist).record!}
          skin={playlist.record_skin && isKnown(playlist.record_skin) ? playlist.record_skin : dressed[i]!}
          place={i}
          onDress={onDress && "role" in playlist && playlist.role === "owner" ? () => onDress(playlist) : undefined}
        />
      ))}
      {children}
    </ul>
  );
}

interface FramedRecordProps {
  playlist: Playlist | ProfilePlaylist;
  record: RecordName;
  skin: SkinName;
  place: number;
  onDress?: () => void;
}

function FramedRecord({ playlist, record, skin, place, onDress }: FramedRecordProps) {
  const client = useQueryClient();
  const cover = thumbnail(playlist.picture_big ?? playlist.picture_med);
  return (
    <li
      className={cn(
        "group relative flex rounded-2xl p-1.25 shadow-xl shadow-black/50 transition-transform duration-300 ease-out-soft focus-within:-translate-y-1 hover:-translate-y-1 motion-reduce:transition-none",
        FRAMES[record],
      )}
    >
      <Mat>
        {cover && <img src={cover} alt="" loading="lazy" className="absolute inset-0 size-full scale-170 object-cover blur-[36px] brightness-55 saturate-200" />}
        {/* Darker under the title, without an edge. */}
        <span aria-hidden className="absolute inset-0 bg-linear-to-b from-page/10 from-45% to-page/70" />
        <RecordDisc
          record={record}
          skin={skin}
          twinkles
          ranking={playlist.playlist_id}
          cover={playlist.picture_med}
          arrives={place < ARRIVING ? place * 70 : undefined}
          shadow="drop-shadow-[0_6px_10px_rgb(0_0_0/0.5)]"
          className="relative m-auto aspect-square w-3/4"
        />
        <div className="relative flex items-center gap-2 p-2 sm:gap-2 sm:p-2">
          <Cover src={cover} className="size-8 shrink-0 rounded sm:size-10" />
          <div className="min-w-0">
            <Link
              to={`/playlists/${playlist.playlist_id}`}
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
        {onDress && (
          // Above the link of the whole frame.
          <button
            type="button"
            onClick={onDress}
            aria-label={`Skin of the record of ${playlist.title}`}
            data-tip="Change its skin"
            className="absolute top-2 right-2 z-10 grid size-9 place-items-center rounded-full bg-page/60 text-foreground opacity-0 backdrop-blur transition-opacity group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
          >
            <PaletteIcon className="size-4" aria-hidden />
          </button>
        )}
        {/* The light on the glass. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-linear-to-r from-transparent via-white/25 to-transparent group-hover:left-[150%] group-hover:transition-[left] group-hover:duration-700 motion-reduce:hidden"
        />
      </Mat>
    </li>
  );
}

/** The picture in a frame, with a dark gap before the metal. Out of sight, nothing in it is drawn, nor sparkles. */
export const Mat = ({ children }: { children: ReactNode }) => (
  <div className="relative isolate flex aspect-4/5 grow flex-col overflow-hidden rounded-[0.6875rem] [content-visibility:auto] border-3 border-page bg-page">{children}</div>
);
