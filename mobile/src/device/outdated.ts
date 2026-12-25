import { useSyncExternalStore } from "react";

let isOutdated = false;
const listeners = new Set<() => void>();

/** The server refuses this version from now on. */
export function outdate() {
  if (isOutdated) return;
  isOutdated = true;
  listeners.forEach((listener) => listener());
}

const watch = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** Whether this version is too old to go on. A new one starts afresh. */
export const useIsOutdated = () => useSyncExternalStore(watch, () => isOutdated);
