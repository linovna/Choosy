import { cn } from "@/lib/cn";
import type { Playlist, RecordName } from "@/lib/api";
import { compact, percent, plural } from "@/lib/format";
import { RECORD_NAMES, recordOf } from "@/lib/ranking";

const DISCS: Record<RecordName, string> = {
  gold: "record-gold",
  platinum: "record-platinum",
  diamond: "record-diamond record-cut",
};
const STROKES: Record<RecordName, string> = { gold: "stroke-gold", platinum: "stroke-platinum", diamond: "stroke-diamond" };

export function RecordDisc({ record, className }: { record: RecordName; className?: string }) {
  return <span aria-hidden className={cn("block rounded-full", DISCS[record], className)} />;
}

/**
 * How far a ranking is, in a corner of its cover: an empty ring to fill, then a gold record once every track is placed,
 * with a thin ring around it that fills up to the next record. The figure shows when the mouse is over the card, which
 * must be a `group`.
 */
export function RankingBadge({ playlist, className }: { playlist: Pick<Playlist, "placement_progress" | "nb_rounds">; className?: string }) {
  const { record, next, progress } = recordOf(playlist);
  const label = record ? `${record} record` : progress > 0 ? `${percent(progress)} ranked` : "Not ranked yet";
  const [radius, width] = record ? [17.5, 2] : [14, 4];
  return (
    <div
      role="img"
      aria-label={label}
      className={cn("pointer-events-none absolute grid size-8 place-items-center rounded-full bg-page shadow-lg sm:size-9", className)}
    >
      <svg viewBox="-20 -20 40 40" className="absolute inset-0 size-full -rotate-90" fill="none" strokeWidth={width}>
        {!record && <circle r={radius} className="stroke-foreground/25" />}
        {next && progress > 0 && (
          <circle
            r={radius}
            pathLength={1}
            strokeLinecap="round"
            strokeDasharray={`${progress} 1`}
            className={record ? STROKES[next.name] : "stroke-primary"}
          />
        )}
      </svg>
      {record ? (
        <RecordDisc record={record} className="size-4/5 transition-transform duration-1000 ease-out-soft group-hover:rotate-360" />
      ) : (
        progress > 0 && (
          <span aria-hidden className="text-[0.625rem] font-semibold tabular-nums opacity-0 transition-opacity group-hover:opacity-100">
            {Math.floor(progress * 100)}
          </span>
        )
      )}
    </div>
  );
}

/** As many discs as records, up to a small pile; beyond, their number goes with it. */
const MOST_DISCS = 3;

/** The records someone has, best first. Never out of how many: adding an album must not look like falling behind. */
export function RecordShelf({ records, className }: { records: Record<RecordName, number>; className?: string }) {
  const owned = RECORD_NAMES.filter((name) => records[name] > 0).reverse();
  if (owned.length === 0) return null;
  return (
    <ul aria-label="Records" className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", className)}>
      {owned.map((name) => {
        const n = records[name];
        const label = plural(n, `${name} record`);
        return (
          <li key={name} title={label} className="flex items-center">
            <span className="sr-only">{label}</span>
            <span aria-hidden className="flex -space-x-4">
              {Array.from({ length: Math.min(n, MOST_DISCS) }, (_, i) => (
                <RecordDisc key={i} record={name} className="size-7 ring-2 ring-page" />
              ))}
            </span>
            {n > MOST_DISCS && (
              <span aria-hidden className="ml-2 font-display text-lg font-extrabold tabular-nums">
                {compact(n)}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
