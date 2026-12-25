import { useQuery } from "@tanstack/react-query";
import type { Playlist, RankedTrack } from "@choosy/shared/api";
import { inviteUrl } from "@/lib/invites";
import { authorOf } from "@choosy/shared/kinds";
import { inviteLinkQuery, useMe } from "@choosy/shared/queries";
import { recordOf } from "@choosy/shared/ranking";
import { duelStory, topStory, type Story } from "@/lib/story";
import { albumOfTheWeek } from "@choosy/shared/weekly-album";

const TOP = 5;

/** What a ranking has to show in a story; nothing before its first duels. */
export function storiesOf(playlist: Playlist, rows: RankedTrack[], skin: string | null): Story[] {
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
      ofTheWeek: isAlbum && playlist.deezer_id === albumOfTheWeek().id,
      earned: record && { record, skin, ranking: playlist.playlist_id },
    }),
    duelStory({ title, isAlbum, cover, pair: [first, second] }),
  ];
}

/**
 * Where the stories of a ranking lead: to its invitation. Never with my friendship, as anyone may see a story. To the site
 * for a guest, or before there is something to compare. Undefined until it is known.
 */
export function useStoryLink(playlist: Playlist): string | undefined {
  const { data: me } = useMe();
  const { data, error } = useQuery({ ...inviteLinkQuery(playlist.playlist_id, false), enabled: me?.is_guest === false });
  if (data) return inviteUrl(data.token);
  return me?.is_guest || error ? window.location.origin : undefined;
}
