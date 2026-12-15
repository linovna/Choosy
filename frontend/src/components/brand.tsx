import { cn } from "@/lib/cn";

/** Two bars, one taller: the duel and the ranking. */
export function Logo({ className, onPrimary = false }: { className?: string; /** Placed on a purple ground. */ onPrimary?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight", className)}>
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
        <rect width="32" height="32" rx="9" className={onPrimary ? "fill-page" : "fill-primary"} />
        <rect x="7" y="13" width="7" height="12" rx="2.5" fill="#fff" opacity=".6" />
        <rect x="18" y="7" width="7" height="18" rx="2.5" fill="#fff" />
      </svg>
      Music Rankings
    </span>
  );
}
