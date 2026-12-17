import { MascotSymbol, type MascotHandle } from "@/components/mascot";
import { cn } from "@/lib/cn";
import type { Ref } from "react";

interface PeepingEyesProps {
  isUp: boolean;
  /** Once they are hidden again. */
  onHidden?: () => void;
  /** In % of the width of what hides them. */
  at?: number;
  ref?: Ref<MascotHandle>;
  /** Their height. */
  className?: string;
}

/**
 * The eyes over the edge of what hides them: the bottom of their parent, which must cut what is under it. They come up
 * halfway, or they would no longer hide, and follow the pointer, but never look down: the edge would hide their pupils.
 */
export function PeepingEyes({ isUp, onHidden, at = 50, ref, className }: PeepingEyesProps) {
  return (
    <span
      style={{ left: `${at}%` }}
      onTransitionEnd={() => !isUp && onHidden?.()}
      className={cn("absolute top-full -translate-x-1/2 transition-transform duration-300 ease-out-soft", isUp && "-translate-y-[70%]")}
    >
      <MascotSymbol ref={ref} follow lowest={0.2} className={cn("block size-auto", className)} />
    </span>
  );
}
