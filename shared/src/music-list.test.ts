import type { Playlist, SongFound } from "./api";
import { searched, sorted } from "./music-list";

const music = (playlist_id: number, title: string, artist: string, nb_comparisons = 0) =>
  ({ playlist_id, title, artist, creator: null, nb_comparisons, last_duel_at: null, placement_progress: 0, nb_rounds: 0, record_progress: 0 }) as unknown as Playlist;
const MINE = [music(1, "Discovery", "Daft Punk"), music(2, "Rediscovered", "Someone"), music(3, "Currents", "Tame Impala"), music(4, "Homework", "Disco Band")];

test("a search in one's own music: titles first, then artists, then songs", () => {
  const songs: SongFound[] = [
    { playlist_id: 1, title: "Disco", artist: "Daft Punk", place: 2 },
    { playlist_id: 3, title: "Disco night", artist: "Tame Impala", place: 3 },
    { playlist_id: 9, title: "Disco", artist: "Gone meanwhile", place: 1 },
  ];
  const found = searched(MINE, songs, " Disco ");
  expect(found.map(({ playlist }) => playlist.playlist_id)).toEqual([1, 2, 4, 3]);
  expect(found.map(({ song }) => song?.place)).toEqual([undefined, undefined, undefined, 3]);
  expect(searched(MINE, songs, "  ")).toEqual([]);
});

test("without a duel, the latest one added comes first", () => {
  expect(sorted(MINE, { sort: "played" }).map((p) => p.playlist_id)).toEqual([4, 3, 2, 1]);
});
