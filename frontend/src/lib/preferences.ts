import { useSyncExternalStore } from "react";

/** Preferences kept in this browser. */
export interface Preferences {
  volume: number;
  /** In a duel, start one of the two previews at random, then the other each time one ends. */
  autoplay: boolean;
  /** Ask before removing a track from a playlist. */
  confirmTrackRemoval: boolean;
  /** Show how precise each rating is. */
  showMargins: boolean;
}

const KEY = "choosy_settings";
const DEFAULTS: Preferences = { volume: 0.6, autoplay: true, confirmTrackRemoval: true, showMargins: false };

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

export function usePreferences() {
  return useSyncExternalStore(preferences.subscribe, preferences.get);
}
