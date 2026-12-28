import { useSyncExternalStore } from "react";
import type { InviteNews } from "./api";
import { device } from "./device";

/** How often the latest news of a kind was looked at. `ids`: all those of the kind that were there, so that an older one is not taken for a new one. */
export interface Looks {
  ids: string[];
  times: number;
}

/** What the home page remembers of its visits, on this device. */
export interface HomeMemory {
  /** Whoever signs in next starts afresh. */
  user: number;
  looks: Record<string, Looks>;
  /** The songs of the day that were heard: `day` as the calendar says it here. */
  heard: { day: string; tracks: number[] };
}

const KEY = "home";
const NOTHING_HEARD = { day: "", tracks: [] };
let memory: HomeMemory | undefined;
const listeners = new Set<() => void>();

function read(): HomeMemory | undefined {
  try {
    return (JSON.parse(device().kept.read(KEY) ?? "null") as HomeMemory | null) ?? undefined;
  } catch {
    return undefined;
  }
}

function of(user: number): HomeMemory {
  memory ??= read();
  if (memory?.user !== user) memory = { user, looks: {}, heard: NOTHING_HEARD };
  return memory;
}

function keep(next: HomeMemory) {
  memory = next;
  device().kept.write(KEY, JSON.stringify(next));
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
/** `user`: 0 while it is not known. */
export const useHomeMemory = (user: number) => useSyncExternalStore(subscribe, () => of(user), () => of(user));

/** Seen this many times without a touch, it does not insist. */
const ENOUGH = 2;

export const isTired = (looks: Looks | undefined, ids: string[]) => looks !== undefined && looks.times >= ENOUGH && ids.every((id) => looks.ids.includes(id));

/** One more visit with it on screen. `isOpened`: a touch says that it was understood. */
export function lookedAt(user: number, kind: string, ids: string[], isOpened = false) {
  const { looks, ...rest } = of(user);
  const before = looks[kind];
  const isSame = before && ids.every((id) => before.ids.includes(id));
  keep({ ...rest, looks: { ...looks, [kind]: { ids, times: isOpened ? ENOUGH : (isSame ? before.times : 0) + 1 } } });
}

/** Each person who answered one of my links. */
export const idsOf = (answers: InviteNews[]) => answers.flatMap(({ token, people }) => people.map((p) => `${token} ${p.user_id}`)); // not shown

const dayOf = (now: Date) => now.toDateString();
export const wasHeard = ({ heard }: HomeMemory, trackId: number, now = new Date()) => heard.day === dayOf(now) && heard.tracks.includes(trackId);
export function heardNow(user: number, trackId: number, now = new Date()) {
  const before = of(user);
  if (wasHeard(before, trackId, now)) return;
  const day = dayOf(now);
  keep({ ...before, heard: { day, tracks: [...(before.heard.day === day ? before.heard.tracks : []), trackId] } });
}
