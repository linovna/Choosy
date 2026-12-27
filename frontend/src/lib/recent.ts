import { useSyncExternalStore } from "react";
import type { Album, Person } from "@choosy/shared/api";

/** What was opened from the search lately in this browser, the last one first. */
export type Recent = { album: Album } | { person: Person };

const KEY = "choosy_recent";
const MOST = 6;
const idOf = (recent: Recent) => ("album" in recent ? `album ${recent.album.album_id}` : `person ${recent.person.code}`); // not shown

function read(): Recent[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Recent[];
  } catch {
    return [];
  }
}

let all = read();
const listeners = new Set<() => void>();
const put = (next: Recent[]) => {
  all = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((listener) => listener());
};

export const remember = (recent: Recent) => put([recent, ...all.filter((r) => idOf(r) !== idOf(recent))].slice(0, MOST));
/** Someone else may sign in here. */
export const forgetRecent = () => put([]);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useRecent = () => useSyncExternalStore(subscribe, () => all);
