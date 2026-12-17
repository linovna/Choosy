import { useSyncExternalStore } from "react";

/** `xl` in Tailwind: room for a list and a profile next to the side bar. */
const WIDE = "(min-width: 80rem)";
/** `lg`: room for the side bar. */
const LARGE = "(min-width: 64rem)";

export const isWide = () => window.matchMedia(WIDE).matches;

function useMedia(media: string) {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(media);
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    () => window.matchMedia(media).matches,
  );
}

/** For what a small screen must not even load, or draw when it is long; CSS is enough to hide the rest. */
export const useWideScreen = () => useMedia(WIDE);
export const useLargeScreen = () => useMedia(LARGE);
