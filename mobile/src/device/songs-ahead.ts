import type { Track } from "@choosy/shared/api";
import { freshPreview, isOver } from "@choosy/shared/previews";
import { Directory, File, Paths } from "expo-file-system";
import { previewFromDeezer } from "@/device/deezer-preview";

export type Song = Pick<Track, "track_id" | "preview_url">;

/** The songs of a duel, those of the next one, and those that were just heard. */
const KEPT = 6;

/** Whole, on the phone. */
const here = new Map<number, File>();
/** Those that will be played soon, the first one first. */
let wanted: Song[] = [];
/** One that may be played, once nothing else is left to load. It stays wanted: Home comes back often. */
let last: Song | undefined;
/** One at a time, so that it has the whole network. */
let loading: { id: number; stop: AbortController } | undefined;
let isHeld = false;
let home: Directory | undefined;
let count = 0;

/** A new file. Those of the last time go: their links are dead. */
function place() {
  if (!home) {
    home = new Directory(Paths.cache, "songs-ahead");
    if (home.exists) home.delete();
    home.create({ intermediates: true });
  }
  return new File(home, `${++count}.mp3`);
}

const isWanted = (id: number) => wanted.some((song) => song.track_id === id);
const isMissing = ({ track_id }: Song) => !here.has(track_id);

function keep(id: number, file: File) {
  here.set(id, file);
  for (const [old, file] of here) {
    if (here.size <= KEPT) return;
    if (isWanted(old) || old === last?.track_id) continue;
    here.delete(old);
    if (file.exists) file.delete();
  }
}

async function loadNext(): Promise<void> {
  const song = loading || isHeld ? undefined : [...wanted, ...(last ? [last] : [])].find(isMissing);
  if (!song) return;
  const { track_id: id, preview_url: url } = song;
  const stop = new AbortController();
  loading = { id, stop };
  try {
    const link = url && !isOver(url) ? url : await freshPreview(id, previewFromDeezer);
    if (stop.signal.aborted) return;
    keep(id, await File.downloadFileAsync(link, place(), { signal: stop.signal }));
  } catch {
    // It will be played as it comes.
    if (!stop.signal.aborted) {
      wanted = wanted.filter((other) => other !== song);
      if (last === song) last = undefined;
    }
  } finally {
    if (loading?.stop === stop) loading = undefined;
  }
  return loadNext();
}
/** Once all that happens now is known: a song may be about to take the network. */
const goOn = () => queueMicrotask(() => void loadNext());

function drop() {
  loading?.stop.abort();
  loading = undefined;
}

/** Has these songs on the phone before they are played, in this order: they then start at once. In place of those asked for before. */
export function loadAhead(songs: Song[]) {
  wanted = songs;
  // The last one gives way too, unless it is all that is left.
  if (loading && !isWanted(loading.id) && (loading.id !== last?.track_id || songs.some(isMissing))) drop();
  goOn();
}

/** The same for one song, after all the others: it never delays them. */
export function loadLast(song: Song) {
  if (last?.track_id === song.track_id) return;
  last = song;
  goOn();
}

/** While a song comes as it is played, the others leave it the whole network: on a slow one, it would start three times later. */
export function hold(isOn: boolean) {
  if (isHeld === isOn) return;
  isHeld = isOn;
  if (isOn) drop();
  else goOn();
}

/** Where this song is on the phone, if it is. */
export const fileOf = (trackId: number) => {
  const file = here.get(trackId);
  return file?.exists ? file.uri : undefined;
};
