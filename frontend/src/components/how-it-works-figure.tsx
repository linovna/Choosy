import type { ReactNode } from "react";
import { Slider } from "@/components/ui/slider";
import { decimal, plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";

/** What the figures of "How it works" share: their frame, their settings, their results. */
export function Figure({ title, children, note }: { title: string; children: ReactNode; note?: ReactNode }) {
  return (
    <figure className="my-2 rounded-3xl bg-card p-5 sm:p-6">
      <p className="mb-4 font-display text-lg font-extrabold tracking-tight">{title}</p>
      {children}
      {note && <figcaption className="mt-4 text-sm text-muted-foreground">{note}</figcaption>}
    </figure>
  );
}

/** 45 → "45%", in French "45 %". */
export const hundredths = (n: number | string) => t("{n}%", { n });
export const rounded = (share: number) => hundredths(Math.round(share * 100));
export const apart = (gap: number) => plural(Math.round(gap), "point", "points", String);
/** 0.5 → "0.5", in French "0,5". */
export const asTick = (n: number) => decimal(n, Number.isInteger(n) ? 0 : 1);
export const PURPLE = { line: "stroke-line-1", fill: "bg-line-1" };
export const ORANGE = { line: "stroke-line-2", fill: "bg-line-2" };
export const GREEN = { line: "stroke-line-3", fill: "bg-line-3" };

interface SettingProps {
  /** The value in words, beside the slider. */
  text: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max: number;
}

export function Setting({ text, label, value, onChange, min = 0, max }: SettingProps) {
  return (
    <div className="mt-5 flex items-center gap-4 text-sm tabular-nums">
      <span className="w-36 shrink-0 text-muted-foreground sm:w-44">{text}</span>
      <Slider label={label} value={value} onChange={onChange} min={min} max={max} className="flex-1" />
    </div>
  );
}

interface ChoiceProps<T extends string> {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
}

export function Choice<T extends string>({ label, options, value, onChange }: ChoiceProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex rounded-full bg-foreground/5 p-1">
      {options.map(([id, name]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className="rounded-full px-4 py-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-foreground/15 aria-pressed:text-foreground"
        >
          {name}
        </button>
      ))}
    </div>
  );
}

export const Results = ({ children }: { children: ReactNode }) => <dl className="mt-5 grid grid-cols-2 gap-4 tabular-nums">{children}</dl>;

export function Result({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{name}</dt>
      <dd className="font-display text-3xl font-extrabold">{children}</dd>
    </div>
  );
}

/** While its figures are worked out, as tall as what comes. `className`: its height. */
export const Pending = ({ title, className }: { title: string; className: string }) => (
  <Figure title={title}>
    <div className={className} role="status" aria-label={t("Working it out")} />
  </Figure>
);
