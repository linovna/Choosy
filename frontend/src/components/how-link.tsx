import { Link } from "react-router";
import { cn } from "@/lib/cn";

export const HOW_PATH = "/how-it-works";
export const MATHS_PATH = `${HOW_PATH}/maths`;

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
