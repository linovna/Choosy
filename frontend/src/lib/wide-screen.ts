import { useSyncExternalStore } from "react";

/** `xl` in Tailwind: room for a list and a profile next to the side bar. */
const WIDE = "(min-width: 80rem)";

export const isWide = () => window.matchMedia(WIDE).matches;

/** For what a small screen must not even load; CSS is enough to hide the rest. */
export const useWideScreen = () =>
  useSyncExternalStore((changed) => {
    const query = window.matchMedia(WIDE);
    query.addEventListener("change", changed);
    return () => query.removeEventListener("change", changed);
  }, isWide);
