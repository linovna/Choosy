import { useQuery } from "@tanstack/react-query";
import { PlusIcon } from "lucide-react";
import { AlbumCard } from "@/components/album-card";
import { Count } from "@/components/count";
import { Faces } from "@/components/faces";
import { NotInterested } from "@/components/not-interested";
import { PlaylistCard } from "@/components/playlist-card";
import { PlaylistMenu } from "@/components/playlist-menu";
import { Shelf, SHELF_ITEM } from "@/components/shelf";
import { Button } from "@/components/ui/button";
import type { FriendActivity, Playlist, Reason, Suggestions } from "@choosy/shared/api";
import { FIRST_ALBUMS } from "@choosy/shared/first-albums";
import { forYou } from "@choosy/shared/for-you";
import { tn } from "@choosy/shared/format";
import { albumsToShow } from "@choosy/shared/home-today";
import { t } from "@choosy/shared/i18n";
import { authorOf } from "@choosy/shared/kinds";
import { moreFromArtistQuery } from "@choosy/shared/queries";
import { useWeeklyAlbum } from "@choosy/shared/weekly-album";
import { useDismiss } from "@/lib/put-away";

/** Of those imported and never played, before the albums one does not have. The others are in "Your music". */
const MAX_UNTOUCHED = 4;

/** Fewer albums of one artist would leave most of the line empty. */
const MIN_BY_ARTIST = 4;

interface SomethingNewProps {
  playlists: Playlist[];
  /** Imported and never played, the most promising first. */
  untouched: Playlist[];
  found: Suggestions["albums"];
  /** Shown in their own row. */
  friends: FriendActivity[];
  onImport: () => void;
}

/** What to start: some of what waits in one's music, then albums that should please. Loaded apart, for its list of albums. */
export function SomethingNew({ playlists, untouched, found, friends, onImport }: SomethingNewProps) {
  const { isAway, dismiss } = useDismiss();
  const weekly = useWeeklyAlbum().album?.deezer_id;
  // What the page shows already.
  const shown = new Set([weekly, ...friends.filter((f) => f.kind === "album").map((f) => f.deezer_id)]);
  const waiting = untouched.filter((p) => p.kind !== "album" || p.deezer_id !== weekly).slice(0, MAX_UNTOUCHED);
  // What is put away leaves its place to another.
  const picks = forYou(
    playlists,
    found.filter((a) => !isAway("album", a.album_id)),
    FIRST_ALBUMS.filter((a) => !isAway("album", a.id)),
  ).filter((p) => !shown.has(p.album_id));
  return (
    <Shelf
      title={t("Something new")}
      action={
        <Button variant="ghost" size="sm" onClick={onImport}>
          <PlusIcon /> {t("Import")}
        </Button>
      }
    >
      {waiting.map((p) => (
        <PlaylistCard
          key={p.playlist_id}
          playlist={p}
          detail={authorOf(p) ?? <Count n={p.nb_tracks} one="track" />}
          action={<PlaylistMenu playlist={p} />}
          className={SHELF_ITEM}
        />
      ))}
      {picks.map((album) => (
        <AlbumCard
          key={album.album_id}
          album={album}
          detail={album.reason && <Why reason={album.reason} />}
          action={<NotInterested title={album.title} onPutAway={() => dismiss("album", album.album_id)} />}
          className={SHELF_ITEM}
        />
      ))}
    </Shelf>
  );
}

/** The albums one does not have, by an artist one ranks a lot. */
export function MoreFromArtist({ playlists }: { playlists: Playlist[] }) {
  const { data: more } = useQuery(moreFromArtistQuery);
  const { isAway, dismiss } = useDismiss();
  const albums = albumsToShow(more, playlists, isAway, MIN_BY_ARTIST);
  if (!more || albums.length === 0) return null;
  return (
    <Shelf title={t("More from {artist}", { artist: more.artist })}>
      {albums.map((album) => (
        <AlbumCard
          key={album.album_id}
          album={album}
          detail={album.reason && <Why reason={album.reason} />}
          action={<NotInterested title={album.title} onPutAway={() => dismiss("album", album.album_id)} />}
          className={SHELF_ITEM}
        />
      ))}
    </Shelf>
  );
}

/** In a few words, since a cover is narrow. */
export function Why({ reason }: { reason: Reason }) {
  if (reason.kind === "friends") {
    const text = reason.nb_friends > 1 ? tn(reason.nb_friends, "{n} friend ranks it", "{n} friends rank it") : t("{name} ranks it", { name: reason.friends[0]!.username });
    return <Faces people={reason.friends}>{text}</Faces>;
  }
  if (reason.kind === "taste") return t("Goes with {title}", { title: reason.title! });
  return t("You rank this artist");
}
