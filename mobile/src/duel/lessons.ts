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

/** Decided once: whoever had already chosen on this phone when the introduction came is not shown it as if they were new. */
const NEW_HERE = "new-here";
if (kept.getItemSync(NEW_HERE) === null) kept.setItemSync(NEW_HERE, knows ? "no" : "yes");
const PRACTISED = "duel-practised";
const PAGES = "pages-swiped";

/** What one may never find alone: "much better", "Equal", and the finger that holds a cover to hear it twice as fast. */
export type Unused = "strong" | "equal" | "fast";
/**
 * After how many duels without it one is told, for someone new then for everyone, and how many times at most. "Skip" is not there: not
 * needing it is good news.
 */
const REMINDERS: Record<Unused, { young: number; after: number; most: number }> = {
  fast: { young: 10, after: 100, most: 1 },
  strong: { young: 20, after: 100, most: 2 },
  equal: { young: 100, after: 100, most: 2 },
};
const NAMES = Object.keys(REMINDERS) as Unused[];
const UNUSED = "duel-unused";
type Counts = Record<Unused, { duels: number; told: number }>;
const none = (): Counts => ({ strong: { duels: 0, told: 0 }, equal: { duels: 0, told: 0 }, fast: { duels: 0, told: 0 } });
const unused: Counts = { ...none(), ...(JSON.parse(kept.getItemSync(UNUSED) ?? "{}") as Partial<Counts>) };
const keep = () => kept.setItemSync(UNUSED, JSON.stringify(unused));
/** What is being told now. */
let reminder: Unused | null = null;

const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());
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
    tell();
  },
  /** One more duel is answered, with `used` or with none of them. `isYoung`: of someone who has not ranked much yet. What was not used for long is told, if nothing else was a moment ago. */
  answered(used: Unused | null, isYoung: boolean) {
    for (const name of NAMES) unused[name].duels = name === used ? 0 : unused[name].duels + 1;
    if (used !== null && reminder === used) reminder = null;
    const due = NAMES.find((name) => unused[name].told < REMINDERS[name].most && unused[name].duels >= REMINDERS[name][isYoung ? "young" : "after"]);
    if (due && reminder === null && lessons.hasRoom()) {
      reminder = due;
      unused[due] = { duels: 0, told: unused[due].told + 1 };
      lessons.told();
    }
    keep();
    tell();
  },
  /** Found alone: it is not told. */
  held() {
    unused.fast = { duels: 0, told: REMINDERS.fast.most };
    if (reminder === "fast") reminder = null;
    keep();
    tell();
  },
  /** What was told has been read. */
  reminded() {
    reminder = null;
    tell();
  },
  /** Whether something may be explained now. */
  hasRoom: () => nb >= CONFIRMED && sinceLast >= APART,
  told() {
    sinceLast = 0;
  },
  /** Whether the practice duels are still to come, for someone new. */
  isToPractise: () => kept.getItemSync(NEW_HERE) === "yes" && kept.getItemSync(PRACTISED) === null,
  /** They are over, or were passed. */
  practised: () => kept.setItemSync(PRACTISED, "yes"),
  /** Whether someone new, who has played, has not found yet that the pages follow the finger. */
  arePagesToTell: () => nb >= CONFIRMED && kept.getItemSync(NEW_HERE) === "yes" && kept.getItemSync(PAGES) === null,
  /** By a finger, or told once. */
  pagesKnown: () => {
    if (kept.getItemSync(PAGES) === null) kept.setItemSync(PAGES, "yes");
  },
};

/** Whether one has already chosen once, on this phone. */
export const useKnows = () => useSyncExternalStore(subscribe, () => knows);
export const useConfirmed = () => useSyncExternalStore(subscribe, () => confirmed);
export const useReminder = () => useSyncExternalStore(subscribe, () => reminder);
