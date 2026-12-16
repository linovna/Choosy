import { cn } from "@/lib/cn";

/** Two bars, one taller: the duel and the ranking. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight", className)}>
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
        <rect width="32" height="32" rx="9" className="fill-primary" />
        <rect x="7" y="13" width="7" height="12" rx="2.5" fill="#fff" opacity=".6" />
        <rect x="18" y="7" width="7" height="18" rx="2.5" fill="#fff" />
      </svg>
      Music Rankings
    </span>
  );
}

/** Two covers side by side, one in front: a duel. Marks the buttons that start one. */
export function DuelIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <rect x="2.2" y="6" width="10.5" height="13" rx="2.6" opacity=".5" transform="rotate(-9 7.5 12.5)" />
      <rect x="11.3" y="5" width="10.5" height="13" rx="2.6" transform="rotate(9 16.5 11.5)" />
    </svg>
  );
}
