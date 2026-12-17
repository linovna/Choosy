import type { ReactNode } from "react";
import { Link, type To } from "react-router";
import { cn } from "@/lib/cn";
import { onIntent } from "@/lib/intent";

/** The parts of a page, each with its own address. Text only: a filled one would compete with the main button. */
export function Tabs({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <nav aria-label={label} className={cn("-mx-4 mb-6 flex gap-4 overflow-x-auto px-4 max-[22rem]:gap-2 sm:mx-0 sm:gap-6 sm:px-0", className)}>
      {children}
    </nav>
  );
}

interface TabProps {
  to: To;
  active: boolean;
  /** Loads what the tab shows, once the mouse rests on it. */
  load?: () => void;
  children: ReactNode;
}

export function Tab({ to, active, load, children }: TabProps) {
  return (
    <Link
      to={to}
      aria-current={active ? "page" : undefined}
      {...(load && onIntent(load))}
      replace
      preventScrollReset
      className="shrink-0 border-b-2 border-transparent py-2 text-sm font-semibold text-muted-foreground -outline-offset-2 transition-colors hover:text-foreground aria-[current=page]:border-foreground aria-[current=page]:text-foreground sm:text-base"
    >
      {children}
    </Link>
  );
}
