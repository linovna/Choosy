import { Directory, File, Paths } from "expo-file-system";

/** Where Deezer keeps its previews. */
const DEEZER = "https://cdnt-preview.dzcdn.net/";
/** The songs of a duel, and those of the next one. */
const KEPT = 4;
/** Beyond, in ms, the network may be too slow to have it whole before it starts. */
const PATIENCE = 2000;

const songs = new Map<string, Promise<File | null>>();
let home: Directory | undefined;
let count = 0;
/** The song being loaded, and those that wait: each has the whole network, so that the first one asked for is there first. */
let line: Promise<unknown> = Promise.resolve();

/** A new file. Those of the last time go: their links are dead. */
function place() {
  if (!home) {
    home = new Directory(Paths.cache, "songs-ahead");
    if (home.exists) home.delete();
    home.create({ intermediates: true });
  }
  return new File(home, `${++count}.mp3`);
}

async function load(url: string): Promise<File | null> {
  try {
    return await File.downloadFileAsync(url, place());
  } catch {
    return null;
  }
}

/** Opens the way to Deezer, which takes longer than a song: for when the first one is about to be known. What it answers does not matter. */
export const openTheWay = () => void load(DEEZER);

/** Has a song on the phone before it is played: it then starts at once. */
export function loadAhead(url: string) {
  if (songs.has(url)) return;
  const song = line.then(() => (songs.has(url) ? load(url) : null));
  line = song;
  songs.set(url, song);
  for (const [old, file] of songs) {
    if (songs.size <= KEPT) break;
    songs.delete(old);
    void file.then((f) => f?.exists && f.delete());
  }
}

/** Where this song is on the phone, once it is there. Null when it was not loaded ahead, or could not be. */
export const whole = async (url: string) => (await songs.get(url))?.uri ?? null;

/** What to play for this link: the song that is here or about to be, else the link itself. */
export const nearest = async (url: string) =>
  songs.has(url) ? ((await Promise.race([whole(url), new Promise<null>((resolve) => setTimeout(() => resolve(null), PATIENCE))])) ?? url) : url;
