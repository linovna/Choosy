import kept from "expo-sqlite/kv-store";
import { useSyncExternalStore } from "react";

/** The first answers over the whole screen, on this phone, whose result stays: time to see which side won. */
const CONFIRMED = 2;
/** Choices between two explanations, at least. */
const APART = 3;

const LEARNT = "duel-learnt";
const CONFIRMATIONS = "duel-confirmed";
const learnt = kept.getItemSync(LEARNT);
let knows = learnt !== null;
/** "yes" is what the phones said that learnt before the second answer was confirmed. */
let nb = Number(kept.getItemSync(CONFIRMATIONS) ?? (learnt === "yes" ? CONFIRMED : 0));
let sinceLast = APART;
/** The duel whose result stays, for every screen that shows it. */
let confirmed: number | null = null;

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** What the first duels teach, one thing at a time: which side was chosen, then the other answers and "much better", never close together. */
export const lessons = {
  /** A song was just chosen. `isWhole`: over the whole screen. On the small card of Home, one leaves for the duels at once: nothing is confirmed there. */
  chose(id: number, isWhole: boolean) {
    sinceLast++;
    if (!knows) {
      knows = true;
      kept.setItemSync(LEARNT, "1");
    }
    if (isWhole && nb < CONFIRMED) {
      kept.setItemSync(CONFIRMATIONS, String(++nb));
      confirmed = id;
    }
    listeners.forEach((listener) => listener());
  },
  /** Whether something may be explained now. */
  hasRoom: () => nb >= CONFIRMED && sinceLast >= APART,
  told() {
    sinceLast = 0;
  },
};

/** Whether one has already chosen once, on this phone. */
export const useKnows = () => useSyncExternalStore(subscribe, () => knows);
export const useConfirmed = () => useSyncExternalStore(subscribe, () => confirmed);
