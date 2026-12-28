import type { Playlist } from "@choosy/shared/api";
import { tracksQuery, useMe } from "@choosy/shared/queries";
import { storiesOf } from "@choosy/shared/ranking-stories";
import { dressOf } from "@choosy/shared/trophies/skins";
import { useWeeklyAlbum } from "@choosy/shared/weekly-album";
import { useQuery } from "@tanstack/react-query";
import { useShowStory } from "@/story/show";

/** Opens the images of a ranking of mine; undefined while it has nothing to show, before its first duels. */
export function useRankingStories(playlist: Playlist | undefined): (() => void) | undefined {
  const show = useShowStory();
  const { data: me } = useMe();
  const { album: weekly } = useWeeklyAlbum();
  const isMine = playlist !== undefined && playlist.role !== "viewer";
  const { data: rows } = useQuery({ ...tracksQuery(playlist?.playlist_id ?? 0), enabled: isMine });
  if (!isMine || !rows || !me) return undefined;
  const stories = storiesOf(playlist, rows, dressOf(playlist, me.record_skin), weekly);
  return stories.length > 0 ? () => show(stories, playlist.playlist_id) : undefined;
}
