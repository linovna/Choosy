import { cn } from "@/lib/cn";
import { t } from "@choosy/shared/i18n";

/** A bracket along a group of ties, on the left of each of its rows. */
export function TieBracket({ tiedAbove, tiedBelow }: { tiedAbove: boolean; tiedBelow: boolean }) {
  if (!tiedAbove && !tiedBelow) return null;
  return (
    <span
      data-tip={t("Tied for now")}
      className={cn(
        "absolute inset-y-0 left-0 w-1.5 border-l-2 border-foreground/30",
        !tiedAbove && "top-3 rounded-tl-sm border-t-2",
        !tiedBelow && "bottom-3 rounded-bl-sm border-b-2",
      )}
    >
      <span className="sr-only">{t("Tied for now")}</span>
    </span>
  );
}

/** What the bracket means, under the list. */
export function TieLegend({ rows, children }: { rows: { tie_group: number | null }[]; children: string }) {
  if (rows.every((row) => row.tie_group === null)) return null;
  return (
    <p className="mt-4 flex items-center gap-2.5 px-3 text-sm text-muted-foreground">
      <span className="h-5 w-1.5 rounded-l-sm border-y-2 border-l-2 border-foreground/30" aria-hidden />
      {children}
    </p>
  );
}
