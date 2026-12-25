import { useQuery } from "@tanstack/react-query";
import { AlbumCard } from "@/components/album-card";
import { Avatar } from "@/components/avatar";
import { Shelf, SHELF_ITEM } from "@/components/shelf";
import type { Playlist, Reason, Suggestions } from "@choosy/shared/api";
import { FIRST_ALBUMS } from "@/lib/first-albums";
import { forYou, shareLines } from "@/lib/for-you";
import { albumOfTheWeek } from "@/lib/weekly-album";
import { moreFromArtistQuery } from "@choosy/shared/queries";

/** Fewer albums of one artist would leave most of the line empty. */
const MIN_BY_ARTIST = 4;

interface ForYouProps {
  playlists: Playlist[];
  /** Mine, without any duel: when they are few, `ReadyToRank` has the new albums. */
  waiting: Playlist[];
  found: Suggestions["albums"];
}

/** New albums: those that should please, then more of an artist one ranks a lot. Loaded apart, for its list of albums. */
export function ForYou({ playlists, waiting, found }: ForYouProps) {
  const { data: more } = useQuery(moreFromArtistQuery);
  const picks = forYou(playlists, found, FIRST_ALBUMS);
  const { apart } = shareLines(waiting, picks, albumOfTheWeek().id);
  const shown = new Set([...playlists.filter((p) => p.kind === "album").map((p) => p.deezer_id), ...picks.map((p) => p.album_id)]);
  const others = more?.albums.filter((a) => !shown.has(a.album_id)) ?? [];
  return (
    <>
      {apart.length > 0 && (
        <Shelf title="You might like">
          {apart.map((album) => (
            <AlbumCard key={album.album_id} album={album} detail={album.reason && <Why reason={album.reason} />} className={SHELF_ITEM} />
          ))}
        </Shelf>
      )}
      {more && others.length >= MIN_BY_ARTIST && (
        <Shelf title={`More from ${more.artist}`}>
          {others.map((album) => (
            <AlbumCard key={album.album_id} album={album} className={SHELF_ITEM} />
          ))}
        </Shelf>
      )}
    </>
  );
}

/** In a few words, since a cover is narrow. */
export function Why({ reason }: { reason: Reason }) {
  if (reason.kind === "friends") {
    const [first] = reason.friends;
    const others = reason.nb_friends - 1;
    return (
      <span className="flex items-center gap-1.5" data-tip={reason.friends.map((f) => f.username).join(", ")}>
        <span className="flex -space-x-1.5">
          {reason.friends.map((f) => (
            <Avatar key={f.user_id} person={f} className="size-5 ring-2 ring-page" />
          ))}
        </span>
        <span className="truncate">{others > 0 ? `${reason.nb_friends} friends rank it` : `${first?.username} ranks it`}</span>
      </span>
    );
  }
  if (reason.kind === "taste") return <>Goes with {reason.title}</>;
  return "You rank this artist";
}
