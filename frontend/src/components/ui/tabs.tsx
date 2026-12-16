import type { ReactNode } from "react";
import { Link } from "react-router";

/** The parts of a page, each with its own address. */
export function Tabs({ label, children }: { label: string; children: ReactNode }) {
  return (
    <nav aria-label={label} className="-mx-4 mb-8 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      {children}
    </nav>
  );
}

export function Tab({ to, active, children }: { to: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      to={to}
      aria-current={active ? "page" : undefined}
      replace
      preventScrollReset
      className="shrink-0 rounded-full bg-card px-4 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-foreground aria-[current=page]:text-page"
    >
      {children}
    </Link>
  );
}
