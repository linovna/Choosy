import type { FeaturedMusic, Playlist, RankedTrack } from "./api";
import { authorOf } from "./kinds";
import { recordOf } from "./ranking";
import { duelStory, topStory, type Story } from "./story";

const TOP = 5;

/** What a ranking has to show in a story; nothing before its first duels. `weekly`: the album of the week. */
export function storiesOf(playlist: Playlist, rows: RankedTrack[], skin: string | null, weekly: FeaturedMusic | undefined): Story[] {
  const tracks = rows.filter((row) => row.matches_played > 0).map((row) => row.track);
  const { title } = playlist;
  const isAlbum = playlist.kind === "album";
  const cover = playlist.picture_big ?? playlist.picture_med;
  const [first, second] = tracks;
  if (!first || !second) return [];
  const { record } = recordOf(playlist);
  return [
    topStory({
      title,
      by: isAlbum ? authorOf(playlist) : null,
      cover,
      tracks: tracks.slice(0, TOP),
      ofTheWeek: isAlbum && playlist.deezer_id === weekly?.deezer_id,
      earned: record && { record, skin, ranking: playlist.playlist_id },
    }),
    duelStory({ title, isAlbum, cover, pair: [first, second] }),
  ];
}
