import { MascotSymbol } from "@/components/mascot";

/** For the button or the link: as high as the buttons next to it. */
export const RANK_BUTTON = "group/rank relative h-12 rounded-2xl px-9 font-display text-xl font-extrabold tracking-tight";

/**
 * The eyes that look over the top edge of the main button of a playlist, and come up under the mouse. They take no room: the
 * button is placed as if it had none. A thin gap keeps them apart from it, since both are purple.
 */
export function RankEyes() {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-full mb-[3px] flex h-10 justify-center overflow-hidden">
      <span className="absolute top-full -translate-y-4 transition-transform duration-300 ease-out-soft sm:-translate-y-4.5 group-hover/rank:-translate-y-5 sm:group-hover/rank:-translate-y-7">
        <MascotSymbol life="lively" follow="everywhere" className="size-auto h-7 sm:h-8.5" />
      </span>
    </span>
  );
}
