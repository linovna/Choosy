import type { Track } from "./api";

type Song = Pick<Track, "track_id" | "title" | "artist" | "album">;

const cell = (text: string) => `"${text.replaceAll('"', '""')}"`;

/** A ranking as a table, in its order: the services that make a playlist from a file find each song by these columns. */
export const rankingFile = (songs: Song[]) =>
  [["title", "artist", "album", "link"], ...songs.map((s) => [s.title, s.artist, s.album, `https://www.deezer.com/track/${s.track_id}`])].map((line) => line.map(cell).join(",")).join("\r\n");

/** The same as text, one song a line, for those where one pastes. */
export const rankingText = (songs: Song[]) => songs.map((s) => `${s.artist} - ${s.title}`).join("\n");

/** A name of file that every system takes. */
export const fileName = (title: string) => `${title.replace(/[\\/:*?"<>|\s]+/g, " ").trim().slice(0, 60) || "Choosy"}.csv`; // not shown

/** The most songs that each service takes for free in one playlist, as their own pages said on 2026-12-31. */
export const SERVICES = [
  { name: "Soundiiz", most: 200, url: "https://soundiiz.com/tutorial/import-excel-to-deezer" }, // not shown
  { name: "Tune My Music", most: 500, url: "https://www.tunemymusic.com/transfer/csv-to-deezer" }, // not shown
];
/** The first one that takes the whole ranking, or the one that takes the most of it. */
export const serviceFor = (nbSongs: number) => SERVICES.find(({ most }) => nbSongs <= most) ?? SERVICES.at(-1)!;
