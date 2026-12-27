import { useState, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";

interface Axis {
  title: string;
  from: number;
  to: number;
  ticks: number[];
  format?: (value: number) => string;
}

interface PlotFrameProps {
  x: Axis;
  y: Axis;
  /** What the chart shows, for who cannot see it. */
  label: string;
  onPoint?: (x: number | null) => void;
  children: ReactNode;
}

const share = ({ from, to }: Axis, value: number) => (value - from) / (to - from);

/** The axes, their titles and their grid. The inside is drawn in shares of the width and of the height. */
export function PlotFrame({ x, y, label, onPoint, children }: PlotFrameProps) {
  const point = (event: PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const at = Math.min(Math.max((event.clientX - left) / width, 0), 1);
    onPoint?.(x.from + at * (x.to - x.from));
  };
  const text = ({ format = String }: Axis, value: number) => format(value);
  return (
    <div role="img" aria-label={label} className="text-xs text-muted-foreground tabular-nums">
      <p>{y.title}</p>
      <div className="mt-3 pl-10">
        <div className="relative h-56 touch-pan-y sm:h-72" onPointerMove={point} onPointerDown={point} onPointerLeave={() => onPoint?.(null)}>
          {y.ticks.map((tick) => (
            <div key={tick} className="pointer-events-none absolute inset-x-0 border-t border-foreground/8" style={{ bottom: `${share(y, tick) * 100}%` }}>
              <span className="absolute right-full mr-2 -translate-y-1/2">{text(y, tick)}</span>
            </div>
          ))}
          {children}
        </div>
        <div className="relative mt-2 h-4">
          {x.ticks.map((tick) => (
            <span key={tick} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${share(x, tick) * 100}%` }}>
              {text(x, tick)}
            </span>
          ))}
        </div>
        <p className="mt-1 text-center">{x.title}</p>
      </div>
    </div>
  );
}

export interface Curve {
  name: string;
  /** Classes of the line or of the band, then of its mark in the legend. */
  line: string;
  fill: string;
  value: (x: number) => number;
}

interface CurvesProps {
  x: Axis;
  y: Axis;
  label: string;
  curves: Curve[];
  /** Bands on top of each other, instead of lines. */
  stacked?: boolean;
  /** Where the figures of the legend are read until one points at the chart. */
  at: number;
  format: (value: number) => string;
  /** The place read, in words. */
  place: (x: number) => string;
  children?: ReactNode;
}

const STEPS = 160;

/** Curves with their legend, which gives their values where one points. */
export function Curves({ x, y, label, curves, stacked = false, at, format, place, children }: CurvesProps) {
  const [pointed, setPointed] = useState<number | null>(null);
  const read = pointed ?? at;
  const places = Array.from({ length: STEPS + 1 }, (_, i) => x.from + (i / STEPS) * (x.to - x.from));
  const down = (value: number) => 1 - share(y, value);
  const path = (value: (x: number) => number) => places.map((p, i) => `${i ? "L" : "M"}${i / STEPS} ${down(value(p))}`).join("");
  return (
    <>
      <div className="mb-5 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm tabular-nums">
        <span className="min-w-32 text-muted-foreground">{place(read)}</span>
        {curves.map(({ name, fill, value }) => (
          <span key={name} className="flex items-center gap-2">
            <span className={cn("size-2.5 rounded-full", fill)} aria-hidden />
            {name} <span className="font-semibold">{format(value(read))}</span>
          </span>
        ))}
      </div>
      <PlotFrame x={x} y={y} label={label} onPoint={setPointed}>
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
          {stacked
            ? curves.map(({ name, line }, i) => {
                const under = (n: number) => (p: number) => curves.slice(0, n).reduce((sum, curve) => sum + curve.value(p), 0);
                const back = places.map((p, k) => `L${k / STEPS} ${down(under(i)(p))}`).toReversed().join("");
                return <path key={name} d={`${path(under(i + 1))}${back}Z`} className={cn("stroke-card", line)} strokeWidth={2} vectorEffect="non-scaling-stroke" />;
              })
            : curves.map(({ name, line, value }) => (
                <path key={name} d={path(value)} fill="none" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" className={line} />
              ))}
        </svg>
        <div className="pointer-events-none absolute inset-y-0 border-l border-foreground/50" style={{ left: `${share(x, read) * 100}%` }} />
        {!stacked &&
          curves.map(({ name, fill, value }) => (
            <span
              key={name}
              className={cn("pointer-events-none absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full ring-2 ring-card", fill)}
              style={{ left: `${share(x, read) * 100}%`, bottom: `${share(y, value(read)) * 100}%` }}
            />
          ))}
      </PlotFrame>
      {children}
    </>
  );
}
