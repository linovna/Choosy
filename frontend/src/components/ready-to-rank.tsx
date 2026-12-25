import { Link } from "react-router";
import { AlbumCard } from "@/components/album-card";
import { Count } from "@/components/count";
import { Why } from "@/components/for-you";
import { PlaylistCard } from "@/components/playlist-card";
import { PlaylistMenu } from "@/components/playlist-menu";
import { Shelf, SHELF_ITEM } from "@/components/shelf";
import type { Playlist, Suggestions } from "@choosy/shared/api";
import { FIRST_ALBUMS } from "@/lib/first-albums";
import { forYou, shareLines } from "@/lib/for-you";
import { authorOf } from "@/lib/kinds";
import { albumOfTheWeek } from "@/lib/weekly-album";

/** More are a click away, in "Your music". */
const MAX_UNTOUCHED = 12;

interface ReadyToRankProps {
  playlists: Playlist[];
  /** Mine, without any duel, what should please most first. */
  waiting: Playlist[];
  found: Suggestions["albums"];
}

/** What I imported and never played; when that does not fill a line, new albums complete it. Loaded apart, for its list of albums. */
export function ReadyToRank({ playlists, waiting, found }: ReadyToRankProps) {
  const { ready, joined } = shareLines(waiting, forYou(playlists, found, FIRST_ALBUMS), albumOfTheWeek().id);
  if (ready.length === 0) return null;
  return (
    <Shelf
      title="Ready to rank"
      action={
        joined.length === 0 && (
          <Link to={`/music?${ready.some((p) => p.kind === "album") ? "" : "kind=playlist&"}status=new`} className="px-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground">
            See all
          </Link>
        )
      }
    >
      {ready.slice(0, MAX_UNTOUCHED).map((p) => (
        <PlaylistCard
          key={p.playlist_id}
          playlist={p}
          detail={authorOf(p) ?? <Count n={p.nb_tracks} one="track" />}
          action={<PlaylistMenu playlist={p} />}
          className={SHELF_ITEM}
        />
      ))}
      {joined.map((album) => (
        <AlbumCard key={`new-${album.album_id}`} album={album} detail={album.reason && <Why reason={album.reason} />} className={SHELF_ITEM} />
      ))}
    </Shelf>
  );
}
