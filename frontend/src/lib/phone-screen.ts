import { useSyncExternalStore } from "react";

/** A phone held upright, where one thing above another has more room than side by side. */
const PHONE = "(max-width: 39.99rem) and (orientation: portrait)";

function subscribe(listener: () => void) {
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

export const usePhone = () => useSyncExternalStore(subscribe, () => window.matchMedia(PHONE).matches);
