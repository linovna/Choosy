import type { Album, Person } from "@choosy/shared/api";
import kept from "expo-sqlite/kv-store";
import { useSyncExternalStore } from "react";

/** What was opened from the search lately, the last one first. */
export type Recent = { album: Pick<Album, "album_id" | "title" | "artist" | "picture_med" | "picture_big"> } | { person: Person };

const KEY = "recent-searches";
const MOST = 8;
const idOf = (recent: Recent) => ("album" in recent ? `album ${recent.album.album_id}` : `person ${recent.person.code}`); // not shown

function read(): Recent[] {
  try {
    return JSON.parse(kept.getItemSync(KEY) ?? "[]") as Recent[];
  } catch {
    return [];
  }
}
let all = read();
const listeners = new Set<() => void>();
const put = (next: Recent[]) => {
  all = next;
  kept.setItemSync(KEY, JSON.stringify(next));
  listeners.forEach((listener) => listener());
};

export const remember = (recent: Recent) => put([recent, ...all.filter((r) => idOf(r) !== idOf(recent))].slice(0, MOST));
export const forgetRecent = () => put([]);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useRecent = () => useSyncExternalStore(subscribe, () => all);
