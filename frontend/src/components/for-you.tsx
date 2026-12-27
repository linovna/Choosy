import { useQuery } from "@tanstack/react-query";
import { PlusIcon } from "lucide-react";
import { AlbumCard } from "@/components/album-card";
import { Count } from "@/components/count";
import { Faces } from "@/components/faces";
import { PlaylistCard } from "@/components/playlist-card";
import { PlaylistMenu } from "@/components/playlist-menu";
import { Shelf, SHELF_ITEM } from "@/components/shelf";
import { Button } from "@/components/ui/button";
import type { FriendActivity, Playlist, Reason, Suggestions } from "@choosy/shared/api";
import { FIRST_ALBUMS } from "@choosy/shared/first-albums";
import { forYou } from "@choosy/shared/for-you";
import { authorOf } from "@choosy/shared/kinds";
import { moreFromArtistQuery } from "@choosy/shared/queries";
import { albumOfTheWeek } from "@choosy/shared/weekly-album";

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
  // What the page shows already.
  const shown = new Set([albumOfTheWeek().id, ...friends.filter((f) => f.kind === "album").map((f) => f.deezer_id)]);
  const waiting = untouched.filter((p) => p.kind !== "album" || p.deezer_id !== albumOfTheWeek().id).slice(0, MAX_UNTOUCHED);
  const picks = forYou(playlists, found, FIRST_ALBUMS).filter((p) => !shown.has(p.album_id));
  return (
    <Shelf
      title="Something new"
      action={
        <Button variant="ghost" size="sm" onClick={onImport}>
          <PlusIcon /> Import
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
        <AlbumCard key={album.album_id} album={album} detail={album.reason && <Why reason={album.reason} />} className={SHELF_ITEM} />
      ))}
    </Shelf>
  );
}

/** The albums one does not have, by an artist one ranks a lot. */
export function MoreFromArtist({ playlists }: { playlists: Playlist[] }) {
  const { data: more } = useQuery(moreFromArtistQuery);
  const mine = new Set(playlists.filter((p) => p.kind === "album").map((p) => p.deezer_id));
  const albums = more?.albums.filter((a) => !mine.has(a.album_id)) ?? [];
  if (!more || albums.length < MIN_BY_ARTIST) return null;
  return (
    <Shelf title={`More from ${more.artist}`}>
      {albums.map((album) => (
        <AlbumCard key={album.album_id} album={album} className={SHELF_ITEM} />
      ))}
    </Shelf>
  );
}

/** In a few words, since a cover is narrow. */
export function Why({ reason }: { reason: Reason }) {
  if (reason.kind === "friends") {
    const text = reason.nb_friends > 1 ? `${reason.nb_friends} friends rank it` : `${reason.friends[0]?.username} ranks it`;
    return <Faces people={reason.friends}>{text}</Faces>;
  }
  if (reason.kind === "taste") return <>Goes with {reason.title}</>;
  return "You rank this artist";
}
