import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { FeedbackKind } from "./api";
import { phrase, type Phrase } from "./i18n";
import { playlistsQuery } from "./queries";

/** What people may write to those who run Choosy. Nobody answers inside the app: nothing here may promise it. */
export const FEEDBACK: Record<FeedbackKind, { title: Phrase; ask: Phrase; thanks: Phrase }> = {
  idea: { title: phrase("Suggest an idea"), ask: phrase("What would make Choosy better?"), thanks: phrase("Ideas like yours make Choosy better.") },
  problem: { title: phrase("Get help"), ask: phrase("What does not work?"), thanks: phrase("We will look into it.") },
};

/** When an idea was last asked for, and when that was last answered, by an idea or by a no. 0: never. */
export interface IdeaMemory {
  askedAt: number;
  settledAt: number;
}

const DAY = 24 * 60 * 60 * 1000;
const FROM_DUELS = 100;
const DAYS_BETWEEN = 30;
const DAYS_AFTER_ANSWER = 90;

/** Whether to ask for an idea at the end of something: to someone who knows Choosy, and rarely. */
export const isIdeaWelcome = ({ askedAt, settledAt }: IdeaMemory, nbDuels: number, now: number) =>
  nbDuels >= FROM_DUELS && now - askedAt >= DAYS_BETWEEN * DAY && now - settledAt >= DAYS_AFTER_ANSWER * DAY;

/** Kept on the device, where each app keeps the rest. */
export function keepIdeaMemory(store: { read: () => string | null; write: (text: string) => void }) {
  const read = (): IdeaMemory => {
    const never = { askedAt: 0, settledAt: 0 };
    try {
      return { ...never, ...(JSON.parse(store.read() ?? "{}") as Partial<IdeaMemory>) };
    } catch {
      return never;
    }
  };
  let memory = read();
  const listeners = new Set<() => void>();
  const put = (change: Partial<IdeaMemory>) => {
    memory = { ...memory, ...change };
    store.write(JSON.stringify(memory));
    listeners.forEach((listener) => listener());
  };
  return {
    get: () => memory,
    asked: () => put({ askedAt: Date.now() }),
    settled: () => put({ settledAt: Date.now() }),
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

/** Whether to show the invitation here. It stays until it is answered or the screen goes, and counts as asked. */
export function useIdeaInvitation(kept: ReturnType<typeof keepIdeaMemory>): boolean {
  const { data: playlists } = useQuery(playlistsQuery);
  const [{ before, now }] = useState(() => ({ before: kept.get(), now: Date.now() }));
  const { settledAt } = useSyncExternalStore(kept.subscribe, kept.get, kept.get);
  const nbDuels = playlists?.reduce((sum, { nb_comparisons }) => sum + nb_comparisons, 0) ?? 0;
  const isShown = settledAt === before.settledAt && isIdeaWelcome(before, nbDuels, now);
  useEffect(() => {
    if (isShown) kept.asked();
  }, [kept, isShown]);
  return isShown;
}
