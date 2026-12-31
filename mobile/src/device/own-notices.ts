import { session } from "@choosy/shared/api";
import { dailyQuery, finalQuery, friendActivityQuery, playlistsQuery, weeksQuery } from "@choosy/shared/queries";
import * as Notifications from "expo-notifications";
import kept from "expo-sqlite/kv-store";
import { useEffect, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { queries } from "@/device/queries";
import { newsOf } from "@/notices/news";
import { type Memory, NOTHING, opened, planOf, reminderOf } from "@/notices/plan";

/**
 * What my own music says: planned by the phone when the app is left, cancelled when it comes back. The server has no part in it.
 */

const MEMORY = "own-notices";
const SWITCHES = "notice-switches";

function read<T extends object>(key: string, otherwise: T): T {
  try {
    return { ...otherwise, ...(JSON.parse(kept.getItemSync(key) ?? "{}") as Partial<T>) };
  } catch {
    return otherwise;
  }
}
const remember = (memory: Memory) => kept.setItemSync(MEMORY, JSON.stringify(memory));

/** What this phone may say, once the system agreed. */
export interface Switches {
  friends: boolean;
  music: boolean;
  /** The goal of the day. */
  day: boolean;
}
const ON: Switches = { friends: true, music: true, day: true };
let switches = read(SWITCHES, ON);
const listeners = new Set<() => void>();

export const noticeSwitches = {
  get: () => switches,
  set(change: Partial<Switches>) {
    switches = { ...switches, ...change };
    kept.setItemSync(SWITCHES, JSON.stringify(switches));
    // Asked for again: what was ignored before no longer counts.
    if (change.music || change.day) remember({ ...read(MEMORY, NOTHING), ignored: 0 });
    listeners.forEach((listener) => listener());
  },
};

export const useNoticeSwitches = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => switches,
  );

/** Leaving and coming back at once must not cross: one after the other. */
let last: Promise<unknown> = Promise.resolve();
const inTurn = (what: () => Promise<unknown>) => (last = last.then(what).catch(() => undefined));

/** What is planned, and what already came out: its figures are no longer those of the app. */
const takeAway = () =>
  inTurn(async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    const shown = await Notifications.getPresentedNotificationsAsync();
    await Promise.all(shown.filter(({ request }) => request.content.data?.isOwn === true).map(({ request }) => Notifications.dismissNotificationAsync(request.identifier)));
  });

/** One was just touched: known before or after the app says that it opened. */
let touchedAt = 0;
export function noticeTouched() {
  touchedAt = Date.now();
  remember({ ...read(MEMORY, NOTHING), ignored: 0 });
}

function come() {
  remember(opened(read(MEMORY, NOTHING), new Date(), { byNotice: Date.now() - touchedAt < 60_000 }));
  void takeAway();
}

function leave() {
  const playlists = queries.getQueryData(playlistsQuery.queryKey);
  if (session.get() === null || !playlists) return;
  const final = queries.getQueryData(finalQuery.queryKey);
  const friends = queries.getQueryData(friendActivityQuery.queryKey);
  const weeks = queries.getQueryData(weeksQuery.queryKey);
  const daily = queries.getQueryData(dailyQuery().queryKey);
  void inTurn(async () => {
    const { granted } = await Notifications.getPermissionsAsync();
    // Already back.
    if (!granted || AppState.currentState !== "background") return;
    const memory = read(MEMORY, NOTHING);
    const reminder = switches.day && daily ? reminderOf(memory, new Date(), daily) : undefined;
    const ofMusic = switches.music ? planOf(memory, new Date(), (day) => newsOf({ playlists, final, friends, weeks }, day)) : [];
    const planned = [...(reminder ? [reminder] : []), ...ofMusic];
    remember({ ...memory, told: [...memory.told, ...planned.map(({ key, kind, at }) => ({ key, kind, at }))] });
    for (const { title, body, path, at } of planned) {
      const day = new Date(at);
      await Notifications.scheduleNotificationAsync({
        content: { title, body, sound: "default", data: { path, isOwn: true } },
        // By the clock of the phone, wherever it is by then: never at night.
        trigger: { type: Notifications.SchedulableTriggerInputTypes.CALENDAR, year: day.getFullYear(), month: day.getMonth() + 1, day: day.getDate(), hour: day.getHours(), minute: day.getMinutes() },
      });
    }
  });
}

/** Before someone else comes: neither the plans nor the habits of this one, and their choices only when they do not stay. */
export function forgetOwnNotices({ keepsChoices }: { keepsChoices: boolean }) {
  remember(NOTHING);
  if (!keepsChoices) noticeSwitches.set(ON);
  void takeAway();
}

export function useOwnNotices() {
  useEffect(() => {
    come();
    let isAway = false;
    const heard = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        isAway = true;
        leave();
      } else if (state === "active" && isAway) {
        isAway = false;
        come();
      }
    });
    return () => heard.remove();
  }, []);
}
