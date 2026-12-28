import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { Album, GroupPage, Playlist } from "./api";
import { found } from "./music-list";
import { albumSearchQuery, deezerSearchQuery, playlistsQuery } from "./queries";
import { further } from "./ranking";
import { useDebounced } from "./use-debounced";

/** Deezer is asked once the typing seems over: its quota is shared by everyone. */
const DEEZER_PAUSE = 800;
/** One letter finds nothing useful there. */
const DEEZER_FROM = 2;

const keyOf = (kind: Playlist["kind"], id: number) => `${kind} ${id}`;

/** Something to propose to a group. `isThere`: the group has it already. */
export interface ToPropose extends Pick<Album, "title" | "picture_med">, Pick<Playlist, "kind" | "deezer_id"> {
  key: string;
  artist: string | null;
  music: { playlist_id: number } | { album_id: number };
  isThere: boolean;
}

/**
 * What I may propose to a group. Nothing typed: my music that it does not have yet, what I ranked the most first. Otherwise any album, mine first,
 * and those that the group has too: not finding them would look like a mistake.
 */
export function useToPropose({ proposed, rankings }: Pick<GroupPage, "proposed" | "rankings">, typed: string): { found: ToPropose[]; isComing: boolean; error: Error | null } {
  const text = typed.trim();
  const asked = useDebounced(text, 250);
  const askedDeezer = useDebounced(text, DEEZER_PAUSE);
  const { data: playlists = [] } = useQuery(playlistsQuery);
  const here = useQuery({ ...albumSearchQuery(asked), enabled: asked !== "", placeholderData: keepPreviousData });
  const deezer = useQuery({ ...deezerSearchQuery(askedDeezer), enabled: askedDeezer.length >= DEEZER_FROM });

  const known = new Set([...proposed, ...rankings].map((m) => keyOf(m.kind, m.deezer_id)));
  const mine = playlists.filter((p) => p.role === "owner").sort(further);
  const ofMine = (p: Playlist): ToPropose => {
    const key = keyOf(p.kind, p.deezer_id);
    return { key, kind: p.kind, deezer_id: p.deezer_id, title: p.title, artist: p.artist, picture_med: p.picture_med, music: { playlist_id: p.playlist_id }, isThere: known.has(key) };
  };
  if (!text) return { found: mine.map(ofMine).filter((p) => !p.isThere), isComing: false, error: null };
  const all = new Map(found(mine, text).map((p) => [keyOf(p.kind, p.deezer_id), ofMine(p)]));
  const isAsked = askedDeezer === text;
  for (const { album_id, title, artist, picture_med } of [...(here.data ?? []), ...(isAsked ? (deezer.data ?? []) : [])]) {
    const key = keyOf("album", album_id);
    if (!all.has(key)) all.set(key, { key, kind: "album", deezer_id: album_id, title, artist, picture_med, music: { album_id }, isThere: known.has(key) });
  }
  return {
    found: [...all.values()],
    isComing: asked !== text || here.isFetching || (text.length >= DEEZER_FROM && (!isAsked || deezer.isFetching)),
    error: here.error ?? (isAsked ? deezer.error : null),
  };
}
