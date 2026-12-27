import { t } from "@choosy/shared/i18n";
import { CloudOffIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { RecordName } from "@choosy/shared/api";
import { cn } from "@/lib/cn";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-cover bg-muted", className)} aria-hidden />;
}

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ icon, title, children, action }: EmptyStateProps) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-20 text-center">
      <div className="mb-2 grid size-16 place-items-center rounded-full bg-primary/15 text-primary-text [&_svg]:size-7">{icon}</div>
      <h2 className="text-2xl">{title}</h2>
      <div className="text-muted-foreground">{children}</div>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div role="alert">
      <EmptyState icon={<CloudOffIcon />} title={t("That didn't load")} action={<Button onClick={onRetry}>{t("Try again")}</Button>}>
        {error.message}
      </EmptyState>
    </div>
  );
}

const TOWARDS: Record<RecordName, string> = { gold: "bg-primary", platinum: "bg-platinum", diamond: "bg-diamond" };

/** Share of the way to the next record, 0 to 1. After the first one, in the colour of the next, as on the covers. */
export function RankingProgress({ value, towards = "gold", label = t("Ranking progress"), className }: { value: number; label?: string; towards?: RecordName; className?: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.floor(value * 100)}
      className={cn("h-1 overflow-hidden rounded-full bg-foreground/15", className)}
    >
      <div
        className={cn("h-full origin-left rounded-full transition-transform duration-500 ease-out-soft", TOWARDS[towards])}
        style={{ transform: `scaleX(${value})` }}
      />
    </div>
  );
}
