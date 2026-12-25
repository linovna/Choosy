import { ArrowDownRightIcon, ArrowUpRightIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { PlotFrame } from "@/components/plot";
import { daysNamed, scaleOf } from "@/lib/admin";
import type { AdminFigure } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { compact, exact, formatShortDay, percent } from "@choosy/shared/format";

export function Panel({ title, aside, className, children }: { title: string; aside?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className={cn("min-w-0 rounded-3xl bg-card p-5 sm:p-6", className)}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-xl">{title}</h2>
        {aside && <p className="text-sm text-muted-foreground tabular-nums">{aside}</p>}
      </div>
      {children}
    </section>
  );
}

export function Tiles({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-2 gap-3 sm:gap-4 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">{children}</dl>;
}

interface TileProps {
  label: string;
  /** Null: there is nobody to measure it on. */
  value: number | null;
  /** The same figure over the period before, to compare; null when nobody was there. */
  before?: number | null;
  /** A part of the whole, 0 to 1. */
  isShare?: boolean;
  detail?: string;
}

/** One figure, and how it moved. */
export function Tile({ label, value, before, isShare = false, detail }: TileProps) {
  const text = value === null ? "–" : isShare ? percent(value) : compact(value);
  return (
    <div className="min-w-0 rounded-3xl bg-card p-5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd>
        <span className="mt-1 block font-display text-3xl font-extrabold tabular-nums" data-tip={!isShare && value !== null && value > 999 ? exact(value) : undefined}>
          {text}
        </span>
        <span className="mt-1 block text-sm text-muted-foreground">
          {before === undefined ? detail : <Change now={value} before={before} isShare={isShare} />}
        </span>
      </dd>
    </div>
  );
}

function Change({ now, before, isShare }: { now: number | null; before: number | null; isShare: boolean }) {
  if (now === null || before === null) return <>Nothing to compare with</>;
  const past = `${isShare ? percent(before) : compact(before)} before`;
  const change = Math.round((isShare ? now - before : now / before - 1) * 100);
  // From nothing, there is no share to give.
  if (change === 0 || (before === 0 && !isShare)) return <>{past}</>;
  const Arrow = change > 0 ? ArrowUpRightIcon : ArrowDownRightIcon;
  return (
    <>
      <span className={cn("font-semibold whitespace-nowrap tabular-nums", change > 0 ? "text-success" : "text-destructive")}>
        <Arrow className="mr-0.5 inline size-4 align-[-0.15em]" aria-hidden />
        {change > 0 ? "+" : "−"}
        {exact(Math.abs(change))}
        {isShare ? (Math.abs(change) === 1 ? " point" : " points") : "%"}
        {","}
      </span>{" "}
      <span className="whitespace-nowrap">{past}</span>
    </>
  );
}

/** Over the same number of days just before. */
export const tileOf = ({ now, before }: AdminFigure) => ({ value: now, before });

interface DayColumnsProps {
  title: string;
  /** What the vertical axis counts. */
  unit: string;
  days: { day: string; value: number }[];
  className?: string;
}

/** A figure for each day, up to today. */
export function DayColumns({ title, unit, days, className }: DayColumnsProps) {
  const [pointed, setPointed] = useState<number | null>(null);
  const ticks = scaleOf(Math.max(...days.map(({ value }) => value)));
  const top = ticks.at(-1) ?? 1;
  const read = days[pointed ?? days.length - 1];
  const isLast = pointed === null || pointed === days.length - 1;
  return (
    <Panel
      title={title}
      className={className}
      aside={
        read && (
          <>
            {isLast ? "Today, so far" : formatShortDay(read.day)} <span className="ml-1 font-semibold text-foreground">{exact(read.value)}</span>
          </>
        )
      }
    >
      <PlotFrame
        x={{ title: "Day", from: 0, to: days.length, ticks: daysNamed(days.length).map((n) => n + 0.5), format: (at) => formatShortDay(days[Math.floor(at)]?.day ?? "") }}
        y={{ title: unit, from: 0, to: top, ticks, format: compact }}
        label={`${title}, day by day`}
        onPoint={(at) => setPointed(at === null ? null : Math.min(Math.floor(at), days.length - 1))}
      >
        <div className="pointer-events-none absolute inset-0 flex items-end">
          {days.map(({ day, value }, i) => (
            <div key={day} className={cn("flex h-full min-w-0 flex-1 items-end pr-px", days.length <= 30 && "pl-px")}>
              <div
                className={cn("mx-auto w-full max-w-6 rounded-t-sm bg-line-1 transition-opacity", pointed !== null && pointed !== i && "opacity-45")}
                style={{ height: `${(value / top) * 100}%` }}
              />
            </div>
          ))}
        </div>
      </PlotFrame>
      <div className="sr-only">
        <table>
          <caption>{title}</caption>
          <tbody>
            {days.map(({ day, value }) => (
              <tr key={day}>
                <th scope="row">{formatShortDay(day)}</th>
                <td>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

interface Bar {
  name: string;
  value: number;
  /** Written after the figure. */
  detail?: string;
  /** The figure in words, instead of its count. */
  text?: string;
}

/** Figures of the same kind, compared by their length. `of`: what a full bar is worth; the largest of them by default. */
export function Bars({ bars, of }: { bars: Bar[]; of?: number }) {
  const full = of ?? Math.max(...bars.map(({ value }) => value), 1);
  return (
    <ul className="flex flex-col gap-4">
      {bars.map(({ name, value, detail, text }) => (
        <li key={name}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate" data-tip={name}>{name}</span>
            <span className="shrink-0 text-muted-foreground tabular-nums">
              <span className="font-semibold text-foreground">{text ?? exact(value)}</span>
              {detail && ` · ${detail}`}
            </span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-foreground/8">
            <div className="h-full rounded-full bg-line-1" style={{ width: `${Math.min(value / full, 1) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
