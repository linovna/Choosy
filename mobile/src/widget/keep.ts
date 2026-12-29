import { api, session, type Pair } from "@choosy/shared/api";
import { doses } from "@choosy/shared/doses";
import { finalQuery, playlistsQuery, putAwayQuery, toRankQuery, weeksQuery } from "@choosy/shared/queries";
import { hashKey } from "@tanstack/react-query";
import { requireOptionalNativeModule } from "expo";
import { Image } from "expo-image";
import { AppState } from "react-native";
import { queries } from "@/device/queries";
import { pictureAt } from "@/device/site";
import { readyFor } from "@/duel/lines";
import { ready } from "@/widget/ready";
import { apart, pairText, rankingFor, shownOf } from "@/widget/shown";

/** `modules/home-widget`. Not in Expo Go, where there is no widget. */
const widget = requireOptionalNativeModule<{ show: (text: string, covers: Record<string, string>) => Promise<void>; clear: () => Promise<void> }>("HomeWidget");

/** Duels that take turns while the app is closed. */
const DUELS = 5;
/** What was just loaded settles, and the page that shows it goes first. In ms. */
const CALM = 2500;

const PLAYLISTS = hashKey(playlistsQuery.queryKey);

/** Counts the sessions: what was begun for one is not shown in another. */
let who = 0;
let isAtWork = false;
let isAsked = false;
/** The system stops the app a few seconds after one leaves it: no time to wait for the network. */
let isLeaving = false;
let last = "";

/** Those that wait in the app come first, then those that the widget had, then new ones. */
async function pairsOf(playlistId: number): Promise<Pair[]> {
  const pairs = apart([...readyFor(playlistId), ...ready.of(playlistId)]).slice(0, DUELS);
  try {
    while (pairs.length < (isLeaving ? 1 : DUELS)) {
      const more = apart([...pairs, await api.nextMatchup(playlistId, pairs.map(pairText))]);
      // The music is too short for another one.
      if (more.length === pairs.length) break;
      pairs.push(more.at(-1)!);
    }
  } catch {
    // Without the network, those there are.
  }
  return pairs.map(({ track_a, track_b }) => ({ track_a, track_b }));
}

async function onPhone(url: string): Promise<string | null> {
  try {
    const address = pictureAt(url);
    await Image.prefetch(address, "disk");
    const path = await Image.getCachePathAsync(address);
    return path && `file://${path}`;
  } catch {
    return null;
  }
}

async function refresh() {
  const playlists = queries.getQueryData(playlistsQuery.queryKey);
  if (!widget || !playlists || session.get() === null) return;
  const mine = who;
  const found = queries.getQueryData(toRankQuery.queryKey);
  const ranking = rankingFor(playlists, found?.to_start ?? [], doses.isResting);
  const pairs = ranking ? await pairsOf(ranking.playlist_id) : [];
  // No time for the network when one leaves: what it said last.
  const weeks = isLeaving ? undefined : await queries.fetchQuery(weeksQuery).catch(() => undefined);
  if (mine !== who || (ranking && pairs.length === 0)) return;
  if (ranking) ready.keep(ranking.playlist_id, pairs);
  const away = queries.getQueryData(putAwayQuery.queryKey) ?? [];
  const { shown, covers } = shownOf({
    playlists,
    ranking,
    pairs,
    weeks: weeks ?? queries.getQueryData(weeksQuery.queryKey),
    final: queries.getQueryData(finalQuery.queryKey),
    mixes: found?.mixes,
    albums: found?.albums.filter((a) => !away.some((put) => put.kind === "album" && put.target_id === a.album_id)),
  });
  // Nothing came: what the widget has is better than nothing.
  if (shown.duels.length === 0 && shown.others.length === 0) return;
  const now = JSON.stringify(shown);
  if (now === last) return;
  const files = await Promise.all([...covers].map(async ([name, url]) => [name, await onPhone(url)] as const));
  if (mine !== who) return;
  const there = files.filter((file): file is [string, string] => file[1] !== null);
  await widget.show(now, Object.fromEntries(there));
  // A cover that did not come is asked again the next time.
  last = there.length === files.length ? now : "";
}

/** One at a time. Asked meanwhile, it is done again. */
async function keep() {
  if (isAtWork) return void (isAsked = true);
  isAtWork = true;
  do {
    isAsked = false;
    await refresh().catch(() => undefined);
  } while (isAsked);
  isAtWork = false;
}

if (widget) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  // My music came from the server: at the opening, after duels, after an import. Not at each answer, which only changes its figures.
  queries.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success" || event.action.manual || event.query.queryHash !== PLAYLISTS) return;
    clearTimeout(timer);
    timer = setTimeout(() => void keep(), CALM);
  });
  AppState.addEventListener("change", (state) => {
    isLeaving = state === "background";
    if (!isLeaving) return;
    clearTimeout(timer);
    void keep();
  });
  session.subscribe(() => {
    who++;
    last = "";
    clearTimeout(timer);
    ready.clear();
    void widget.clear().catch(() => undefined);
  });
}
