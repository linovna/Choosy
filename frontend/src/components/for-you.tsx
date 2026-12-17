import { useQuery } from "@tanstack/react-query";
import { NewAlbumCard } from "@/components/album-card";
import { Avatar } from "@/components/avatar";
import { Shelf, SHELF_ITEM } from "@/components/shelf";
import type { Playlist, Reason, Suggestions } from "@/lib/api";
import { FIRST_ALBUMS } from "@/lib/first-albums";
import { forYou } from "@/lib/for-you";
import { moreFromArtistQuery } from "@/lib/queries";

/** New albums: those that should please, then more of an artist one ranks a lot. Loaded apart, for its list of albums. */
export function ForYou({ playlists, found }: { playlists: Playlist[]; found: Suggestions["albums"] }) {
  const { data: more } = useQuery(moreFromArtistQuery);
  const picks = forYou(playlists, found, FIRST_ALBUMS);
  const shown = new Set([...playlists.filter((p) => p.kind === "album").map((p) => p.deezer_id), ...picks.map((p) => p.album_id)]);
  const others = more?.albums.filter((a) => !shown.has(a.album_id)) ?? [];
  return (
    <>
      {picks.length > 0 && (
        <Shelf title="You might like">
          {picks.map((album) => (
            <NewAlbumCard key={album.album_id} album={album} detail={album.reason && <Why reason={album.reason} />} className={SHELF_ITEM} />
          ))}
        </Shelf>
      )}
      {more && others.length > 0 && (
        <Shelf title={`More from ${more.artist}`}>
          {others.map((album) => (
            <NewAlbumCard key={album.album_id} album={album} className={SHELF_ITEM} />
          ))}
        </Shelf>
      )}
    </>
  );
}

/** In a few words, since a cover is narrow. */
function Why({ reason }: { reason: Reason }) {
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
  if (reason.kind === "taste") return <span data-tip={`Because you rank ${reason.title}`}>Goes with {reason.title}</span>;
  return "You rank this artist";
}
