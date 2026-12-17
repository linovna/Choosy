import type { ReactNode } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/cn";
import { onIntent } from "@/lib/intent";

/** The parts of a page, each with its own address. */
export function Tabs({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <nav aria-label={label} className={cn("-mx-4 mb-8 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0", className)}>
      {children}
    </nav>
  );
}

interface TabProps {
  to: string;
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
      className="shrink-0 rounded-full bg-card px-4 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-foreground aria-[current=page]:text-page"
    >
      {children}
    </Link>
  );
}
