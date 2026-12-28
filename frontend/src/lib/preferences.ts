import { useSyncExternalStore } from "react";

/** Preferences kept in this browser. */
export interface Preferences {
  volume: number;
  /** What unmuting goes back to. */
  volumeBeforeMute: number;
  /** In a duel, start one of the two previews at random, then the other each time one ends. */
  autoplay: boolean;
  /** The rating of each song, and what each duel changes. */
  showRatings: boolean;
  /** Show how precise each rating is. */
  showMargins: boolean;
  /** "Your music" as lines with every figure, or as a wall of covers. */
  musicView: "list" | "covers";
  /** The rankings of a group, the same way. */
  groupView: "list" | "covers";
}

const KEY = "choosy_settings";
const DEFAULTS: Preferences = { volume: 0.6, volumeBeforeMute: 0.6, autoplay: true, showRatings: true, showMargins: false, musicView: "list", groupView: "covers" };

function read(): Preferences {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Preferences>) };
  } catch {
    return DEFAULTS;
  }
}

let current = read();
const listeners = new Set<() => void>();

export const preferences = {
  get: () => current,
  set(patch: Partial<Preferences>) {
    current = { ...current, ...patch };
    localStorage.setItem(KEY, JSON.stringify(current));
    listeners.forEach((l) => l());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

/** One preference: the others, like the volume while its slider moves, change nothing. */
export function usePreference<K extends keyof Preferences>(name: K): Preferences[K] {
  return useSyncExternalStore(preferences.subscribe, () => current[name]);
}
