import kept from "expo-sqlite/kv-store";
import { useSyncExternalStore } from "react";

/** Whether the ratings are shown, for those who like figures. Kept on this phone, whoever signs in. */
const KEY = "shows-numbers";
let isShown = kept.getItemSync(KEY) === "yes";
const listeners = new Set<() => void>();

export function showNumbers(next: boolean) {
  isShown = next;
  kept.setItemSync(KEY, next ? "yes" : "no");
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useNumbers = () => useSyncExternalStore(subscribe, () => isShown);
