import kept from "expo-sqlite/kv-store";
import { useSyncExternalStore } from "react";

/** The first answers, on this phone, whose result stays: time to see which side won. */
const CONFIRMED = 2;
/** Choices between two explanations, at least. */
const APART = 3;

const LEARNT = "duel-learnt";
/** How many choices were made on this phone, up to the last one that is confirmed. */
let nb = readNb();
function readNb() {
  const value = kept.getItemSync(LEARNT);
  // "yes" is what the phones said that learnt before the second one was confirmed.
  return value === "yes" ? CONFIRMED : Number(value ?? 0);
}
let sinceLast = APART;
/** The answer whose result stays: that of a duel, for every screen that shows it. */
let confirmed: { id: number; title: string } | null = null;

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** What the first duels teach, one thing at a time: which side was chosen, then the other answers and "much better", never close together. */
export const lessons = {
  /** A song was just chosen. */
  chose(id: number, title: string) {
    sinceLast++;
    if (nb >= CONFIRMED) return;
    kept.setItemSync(LEARNT, String(++nb));
    confirmed = { id, title };
    listeners.forEach((listener) => listener());
  },
  /** Whether something may be explained now. */
  hasRoom: () => nb >= CONFIRMED && sinceLast >= APART,
  told() {
    sinceLast = 0;
  },
};

/** Whether one has already chosen once, on this phone. */
export const useKnows = () => useSyncExternalStore(subscribe, () => nb > 0);
export const useConfirmed = () => useSyncExternalStore(subscribe, () => confirmed);
