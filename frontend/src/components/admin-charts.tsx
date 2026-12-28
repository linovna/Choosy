import { ArrowDownRightIcon, ArrowUpRightIcon } from "lucide-react";
import { useState, type ComponentProps, type ReactNode } from "react";
import { PlotFrame } from "@/components/plot";
import { daysNamed, scaleOf } from "@/lib/admin";
import type { AdminDayFigure, AdminDeezer, AdminFigure } from "@choosy/shared/api";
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

type ButtonOf = Pick<ComponentProps<"button">, "aria-pressed" | "onClick">;

export interface TileProps {
  label: string;
  /** Null: there is nobody to measure it on. */
  value: number | null;
  /** The same figure over the period before, to compare; null when nobody was there. */
  before?: number | null;
  /** A part of the whole, 0 to 1. */
  isShare?: boolean;
  detail?: string;
  /** The whole tile is one, that shows more about the figure. */
  button?: ButtonOf;
}

/** One figure, and how it moved. */
export function Tile({ label, value, before, isShare = false, detail, button }: TileProps) {
  const text = value === null ? "–" : isShare ? percent(value) : compact(value);
  return (
    <div className={cn("relative min-w-0 rounded-3xl bg-card p-5", button && "transition-colors hover:bg-elevated", button?.["aria-pressed"] && "ring-2 ring-primary ring-inset")}>
      <dt className="text-sm text-muted-foreground">
        {button ? (
          <button type="button" {...button} className="cursor-pointer rounded-3xl text-left outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:ring-2 focus-visible:after:ring-ring">
            {label}
          </button>
        ) : (
          label
        )}
      </dt>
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
        {compact(Math.abs(change))}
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
  /** Null: nobody to measure it on. */
  days: AdminDayFigure[];
  /** Parts of a whole, 0 to 1. */
  isShare?: boolean;
  className?: string;
}

/** A figure for each day, up to today. */
export function DayColumns({ title, unit, days, isShare = false, className }: DayColumnsProps) {
  const [pointed, setPointed] = useState<number | null>(null);
  const ticks = isShare ? [0, 0.25, 0.5, 0.75, 1] : scaleOf(Math.max(...days.map(({ value }) => value ?? 0)));
  const inFull = (value: number | null) => (value === null ? "–" : isShare ? percent(value) : exact(value));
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
            {isLast ? "Today, so far" : formatShortDay(read.day)} <span className="ml-1 font-semibold text-foreground">{inFull(read.value)}</span>
          </>
        )
      }
    >
      <PlotFrame
        x={{ title: "Day", from: 0, to: days.length, ticks: daysNamed(days.length).map((n) => n + 0.5), format: (at) => formatShortDay(days[Math.floor(at)]?.day ?? "") }}
        y={{ title: unit, from: 0, to: top, ticks, format: isShare ? percent : compact }}
        label={`${title}, day by day`}
        onPoint={(at) => setPointed(at === null ? null : Math.min(Math.floor(at), days.length - 1))}
      >
        <div className="pointer-events-none absolute inset-0 flex items-end">
          {days.map(({ day, value }, i) => (
            <div key={day} className={cn("flex h-full min-w-0 flex-1 items-end pr-px", days.length <= 30 && "pl-px")}>
              <div
                className={cn("mx-auto w-full max-w-6 rounded-t-sm bg-line-1 transition-opacity", pointed !== null && pointed !== i && "opacity-45")}
                style={{ height: `${((value ?? 0) / top) * 100}%` }}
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
                <td>{isShare ? inFull(value) : (value ?? "–")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

/** Always in this order and in these colours. */
const LISTENED = [
  { kind: "album", name: "Albums", fill: "bg-line-1" },
  { kind: "playlist", name: "Playlists", fill: "bg-line-2" },
  { kind: "track", name: "Songs", fill: "bg-line-3" },
] as const;

/** Where people went on Deezer each day, one kind on top of the other. */
export function DeezerColumns({ all, days }: AdminDeezer) {
  const [pointed, setPointed] = useState<number | null>(null);
  const sum = (day: AdminDeezer["days"][number]) => LISTENED.reduce((total, { kind }) => total + day[kind], 0);
  const ticks = scaleOf(Math.max(...days.map(sum)));
  const top = ticks.at(-1) ?? 1;
  const read = pointed === null ? undefined : days[pointed];
  // Over a day, its figures; otherwise those of the period.
  const figureOf = (kind: (typeof LISTENED)[number]["kind"]) => (read ? read[kind] : days.reduce((total, day) => total + day[kind], 0));
  return (
    <Panel title="Opened on Deezer" aside={read ? formatShortDay(read.day) : "The whole period"}>
      <p className="mb-4 text-sm text-muted-foreground">
        <span className="mr-3 font-display text-4xl font-extrabold text-foreground tabular-nums">{compact(read ? sum(read) : (all.now ?? 0))}</span>
        {!read && <Change now={all.now} before={all.before} isShare={false} />}
      </p>
      <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {LISTENED.map(({ kind, name, fill }) => (
          <li key={kind} className="flex items-center gap-2 text-muted-foreground">
            <span className={cn("size-3 rounded-sm", fill)} aria-hidden />
            {name} <span className="font-semibold text-foreground tabular-nums">{compact(figureOf(kind))}</span>
          </li>
        ))}
      </ul>
      <PlotFrame
        x={{ title: "Day", from: 0, to: days.length, ticks: daysNamed(days.length).map((n) => n + 0.5), format: (at) => formatShortDay(days[Math.floor(at)]?.day ?? "") }}
        y={{ title: "Openings", from: 0, to: top, ticks, format: compact }}
        label="Openings of Deezer, day by day"
        onPoint={(at) => setPointed(at === null ? null : Math.min(Math.floor(at), days.length - 1))}
      >
        <div className="pointer-events-none absolute inset-0 flex items-end">
          {days.map((day, i) => (
            <div key={day.day} className={cn("flex h-full min-w-0 flex-1 items-end pr-px", days.length <= 30 && "pl-px")}>
              <div
                className={cn("mx-auto flex w-full max-w-6 flex-col-reverse gap-0.5 overflow-hidden rounded-t-sm transition-opacity", pointed !== null && pointed !== i && "opacity-45")}
                style={{ height: `${(sum(day) / top) * 100}%` }}
              >
                {LISTENED.map(({ kind, fill }) => day[kind] > 0 && <div key={kind} className={cn("min-h-px basis-0", fill)} style={{ flexGrow: day[kind] }} />)}
              </div>
            </div>
          ))}
        </div>
      </PlotFrame>
      <div className="sr-only">
        <table>
          <caption>Openings of Deezer</caption>
          <thead>
            <tr>
              <th scope="col">Day</th>
              {LISTENED.map(({ kind, name }) => (
                <th key={kind} scope="col">{name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map((day) => (
              <tr key={day.day}>
                <th scope="row">{formatShortDay(day.day)}</th>
                {LISTENED.map(({ kind }) => (
                  <td key={kind}>{day[kind]}</td>
                ))}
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
  /** Its name is one, that shows more about the figure. */
  button?: ButtonOf;
}

/** Figures of the same kind, compared by their length. `of`: what a full bar is worth; the largest of them by default. */
export function Bars({ bars, of }: { bars: Bar[]; of?: number }) {
  const full = of ?? Math.max(...bars.map(({ value }) => value), 1);
  return (
    <ul className="flex flex-col gap-4">
      {bars.map(({ name, value, detail, text, button }) => (
        <li key={name} className={cn(button && "relative -mx-3 -my-2 rounded-2xl px-3 py-2 transition-colors hover:bg-foreground/10", button?.["aria-pressed"] && "ring-2 ring-primary ring-inset")}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            {button ? (
              <button type="button" {...button} className="min-w-0 cursor-pointer truncate rounded-2xl text-left outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-ring">
                {name}
              </button>
            ) : (
              <span className="min-w-0 truncate" data-tip={name}>{name}</span>
            )}
            <span className="shrink-0 text-muted-foreground tabular-nums">
              <span className="font-semibold text-foreground">{text ?? compact(value)}</span>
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
