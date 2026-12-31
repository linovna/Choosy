import kept from "expo-sqlite/kv-store";
import { useSyncExternalStore } from "react";

/** Whether the ratings are shown, for those who like figures. Kept on this phone, whoever signs in. */
const KEY = "shows-numbers";
let answer = kept.getItemSync(KEY);
const listeners = new Set<() => void>();

export function showNumbers(next: boolean) {
  answer = next ? "yes" : "no";
  kept.setItemSync(KEY, answer);
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useNumbers = () => useSyncExternalStore(subscribe, () => answer === "yes");
/** Whether they ever said if they want them: whoever leaves before the end of the sign-up did not, nor did a guest. */
export const useNumbersAsked = () => useSyncExternalStore(subscribe, () => answer !== null);
