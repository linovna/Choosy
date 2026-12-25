import type { ReactNode } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/cn";

export const HOW_PATH = "/how-it-works";
export const MATHS_PATH = `${HOW_PATH}/maths`;
export const TASTES_PATH = `${HOW_PATH}/tastes`;
export const PRIVACY_PATH = "/privacy";
/** Open to visitors too. */
export const OPEN_PATHS = [HOW_PATH, MATHS_PATH, TASTES_PATH, PRIVACY_PATH];

/** The way to the page that explains the figures: for whoever looks for it, so it stays quiet, and in few places. */
export function HowLink({ section, className, children }: { section?: string; className?: string; children: string }) {
  return (
    <Link
      to={section ? `${HOW_PATH}#${section}` : HOW_PATH}
      className={cn("rounded-sm text-xs text-muted-foreground/80 underline-offset-4 transition-colors hover:text-foreground hover:underline", className)}
    >
      {children}
    </Link>
  );
}

/**
 * Words already in a sentence that lead to what explains them. They keep the look of the sentence, but for a faint dotted line: nothing
 * is added to the page. `to`: the path of a tab, with its section.
 */
export function HowWord({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="rounded-sm underline decoration-current/35 decoration-dotted underline-offset-4 transition-colors hover:text-foreground hover:decoration-current"
    >
      {children}
    </Link>
  );
}
