import { useEffect, useRef, type RefObject } from "react";
import { BigMascot, type MascotHandle } from "@/components/mascot";
import { cn } from "@/lib/cn";
import { CLIMB } from "@choosy/shared/sign-up";
import { BACK_OUT, reducedMotion } from "@/lib/motion";

/** The eyes come up from behind an edge and stand on it, like those of the visits. */
export function Perched({ eyes, onPoint, className }: { eyes: RefObject<MascotHandle | null>; /** The pointer, which they follow, moved. */ onPoint: () => void; className?: string }) {
  const body = useRef<HTMLDivElement>(null);
  const point = useRef(onPoint);
  useEffect(() => {
    const move = () => point.current();
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, []);
  useEffect(() => {
    if (reducedMotion()) return;
    const y = (percent: number) => `translateY(${percent}%)`;
    const climb = body.current?.animate?.(
      [
        { transform: y(110), easing: BACK_OUT },
        { transform: y(52), offset: 0.3 },
        { transform: y(52), offset: 0.62, easing: BACK_OUT },
        { transform: y(8) },
      ],
      { duration: CLIMB, delay: 120, fill: "backwards" },
    );
    return () => climb?.cancel();
  }, []);
  return (
    <div className={cn("pointer-events-none relative z-10 h-18 shrink-0 [clip-path:inset(-8rem_-8rem_0)]", className)} aria-hidden>
      {/* 8% is the empty margin of the symbol: the eyes stand on the edge. */}
      <div ref={body} className="flex h-full justify-center" style={{ transform: "translateY(8%)" }}>
        <BigMascot ref={eyes} className="pointer-events-auto block h-full" />
      </div>
    </div>
  );
}
