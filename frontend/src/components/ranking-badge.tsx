import { cn } from "@/lib/cn";
import { percent } from "@/lib/format";

/**
 * How far a ranking is, in a corner of its cover: an empty ring to fill, then, once every track is placed, a gold
 * record to keep. The figure shows when the mouse is over the card, which must be a `group`.
 */
export function RankingBadge({ value, className }: { value: number; className?: string }) {
  const place = cn("pointer-events-none absolute size-8 rounded-full bg-page shadow-lg sm:size-9", className);
  if (value >= 1) {
    return (
      <div role="img" aria-label="Fully ranked" className={cn(place, "p-0.5")}>
        <div className="gold-record size-full rounded-full transition-transform duration-1000 ease-out-soft group-hover:rotate-360" />
      </div>
    );
  }
  return (
    <div role="img" aria-label={value > 0 ? `${percent(value)} ranked` : "Not ranked yet"} className={place}>
      <svg viewBox="-20 -20 40 40" className="size-full -rotate-90" fill="none" strokeWidth={4}>
        <circle r={14} className="stroke-foreground/25" />
        {value > 0 && (
          <circle
            r={14}
            pathLength={1}
            strokeLinecap="round"
            strokeDasharray={`${value} 1`}
            className="stroke-primary"
          />
        )}
      </svg>
      {value > 0 && (
        <span
          aria-hidden
          className="absolute inset-0 grid place-items-center text-[0.625rem] font-semibold tabular-nums opacity-0 transition-opacity group-hover:opacity-100"
        >
          {Math.floor(value * 100)}
        </span>
      )}
    </div>
  );
}
