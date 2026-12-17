import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** For the button or the link around the cards: they are its whole shape. The spinner of a busy one goes over them. */
export const RANK_CARDS =
  "group/rank relative isolate mx-3 h-auto bg-transparent p-0 hover:bg-transparent [&>[data-slot=spinner]]:absolute [&>[data-slot=spinner]]:left-2.5";

const BEHIND = "absolute inset-0 -z-10 rounded-2xl transition-transform duration-300 ease-out-soft";

/** The main button of a playlist: a hand of cards, which opens under the mouse. */
export function RankCards({ children }: { children: ReactNode }) {
  return (
    <>
      <span
        aria-hidden
        className={cn(
          BEHIND,
          "origin-bottom-left -translate-x-1 -rotate-7 bg-[color-mix(in_oklab,var(--color-primary)_45%,var(--color-page))] group-hover/rank:-translate-x-3 group-hover/rank:-rotate-14",
        )}
      />
      <span
        aria-hidden
        className={cn(
          BEHIND,
          "origin-bottom-right translate-x-1 rotate-5 bg-[color-mix(in_oklab,var(--color-primary)_68%,var(--color-page))] group-hover/rank:translate-x-3 group-hover/rank:rotate-12",
        )}
      />
      <span className="grid h-13 place-items-center rounded-2xl bg-primary px-8 font-display text-xl font-extrabold tracking-tight shadow-lg">{children}</span>
    </>
  );
}
