import type { Playlist } from "@choosy/shared/api";
import { useSyncExternalStore } from "react";

/** Something on Deezer that one wants to rank. */
export interface Pick {
  kind: Playlist["kind"];
  /** On Deezer. */
  id: number;
  title: string;
  cover?: string | null;
  /** Only I see how I rank it. Not told, only the favourite tracks of someone are hidden. */
  isHidden?: boolean;
}

/** The same for what was picked and for the ranking it becomes. */
export const keyOf = ({ kind, id }: Pick) => `${kind}/${id}`;
export const keyOfRanking = ({ kind, deezer_id }: Playlist) => `${kind}/${deezer_id}`;

/** What was picked and is still being added, in the order it was picked. */
let coming: Pick[] = [];
const listeners = new Set<() => void>();
const put = (next: Pick[]) => {
  coming = next;
  listeners.forEach((listener) => listener());
};
export const willCome = (picks: Pick[]) => put(picks);
export const came = (pick: Pick) => put(coming.filter((p) => p !== pick));

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useComing = () => useSyncExternalStore(subscribe, () => coming);
