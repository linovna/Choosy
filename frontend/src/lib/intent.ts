import type { PointerEvent } from "react";

/** Crossing a list on the way to something else asks for nothing. */
const REST_MS = 100;

/** One mouse, so one wait. */
let timer: ReturnType<typeof setTimeout> | undefined;

/** For a link: loads what is behind it once the mouse rests on it. Not for a finger, which also scrolls the page. */
export const onIntent = (load: () => void) => ({
  onPointerEnter: (event: PointerEvent) => {
    clearTimeout(timer);
    if (event.pointerType === "mouse") timer = setTimeout(load, REST_MS);
  },
  onPointerLeave: () => clearTimeout(timer),
});
