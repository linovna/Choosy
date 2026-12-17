import { useEffect, useRef, useState } from "react";
import { MascotSymbol } from "@/components/mascot";
import { Perch } from "@/components/visits";
import { cn } from "@/lib/cn";

/** For the button or the link: as high as the buttons next to it. */
export const RANK_BUTTON = "relative h-12 rounded-2xl px-9 font-display text-xl font-extrabold tracking-tight";

/** How close the mouse comes before the eyes do, then how far it goes before they leave, in pixels from the button. */
const COMES = 80;
const LEAVES = 120;

/**
 * The eyes behind the main button of a playlist: they come up when the mouse is close, and now and then by surprise. Up, they
 * stand on its edge, so that looking down does not hide their pupils. They take no room: the button is placed as if it had
 * none. A thin gap keeps them apart from it, since both are purple. Not on small screens, where those of the logo are too close.
 */
export function RankEyes() {
  const place = useRef<HTMLSpanElement>(null);
  const [isUp, setIsUp] = useState(false);

  useEffect(() => {
    const move = ({ pointerType, clientX, clientY }: PointerEvent) => {
      const button = place.current?.parentElement?.getBoundingClientRect();
      if (pointerType !== "mouse" || !button) return;
      const away = Math.hypot(
        Math.max(button.left - clientX, clientX - button.right, 0),
        Math.max(button.top - clientY, clientY - button.bottom, 0),
      );
      setIsUp((was) => away < (was ? LEAVES : COMES));
    };
    const leave = () => setIsUp(false);
    window.addEventListener("pointermove", move);
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <>
      {/* Never two pairs at once. */}
      <Perch className={cn("h-7 max-lg:hidden", isUp && "invisible")} />
      <span ref={place} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-full mb-[3px] h-9 overflow-hidden max-lg:hidden">
        <span className={cn("absolute top-full left-1/2 -translate-x-1/2 transition-transform duration-300 ease-out-soft", isUp && "-translate-y-[calc(100%-2px)]")}>
          <MascotSymbol follow className="size-auto h-7" />
        </span>
      </span>
    </>
  );
}
