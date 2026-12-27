import { Link } from "react-router";
import { Faces } from "@/components/faces";
import { CARD_TEXT, CARD_TITLE, PlaylistCard } from "@/components/playlist-card";
import { RankCover } from "@/components/rank-cover";
import { RecordShelf } from "@/components/ranking-badge";
import { Shelf, SHELF_ITEM } from "@/components/shelf";
import type { FriendActivity, Playlist } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { isNearlyThere } from "@choosy/shared/next-up";
import { countRecords, duelsLeft, recordOf } from "@choosy/shared/ranking";

/** The skins of my records when I wear one of each. */
const mixedAmong = (playlists: Playlist[]) => [...new Set(playlists.filter((p) => recordOf(p).record).flatMap((p) => p.record_skin ?? p.mixed_skin ?? []))];

/** The rankings under way, each with what its next record takes: those that are nearly there say so. */
export function KeepRanking({ started, playlists }: { started: Playlist[]; playlists: Playlist[] }) {
  return (
    <Shelf
      title="Keep ranking"
      action={
        <div className="mr-2 max-sm:hidden">
          <RecordShelf records={countRecords(playlists)} found={mixedAmong(playlists)} toCollection />
        </div>
      }
    >
      {started.map((p) => {
        const left = `${plural(duelsLeft(p), "duel")} to ${recordOf(p).next?.name}`;
        return (
          <PlaylistCard
            key={p.playlist_id}
            playlist={p}
            detail={isNearlyThere(p) ? <span className="font-medium text-foreground">Only {left}</span> : left}
            className={SHELF_ITEM}
          />
        );
      })}
    </Shelf>
  );
}

/** What friends ranked lately. All of it opens their ranking, where one can start one's own. */
export function FromFriends({ friends }: { friends: FriendActivity[] }) {
  return (
    <Shelf title="From your friends">
      {friends.map((music) => (
        <li key={`${music.kind}-${music.deezer_id}`} className={SHELF_ITEM}>
          <RankCover playlist={{ ...music, nb_tracks: 0 }} canRank={false} coverClassName="w-full" />
          <div className={CARD_TEXT}>
            <Link to={`/playlists/${music.playlist_id}`} className={CARD_TITLE}>
              {music.title}
            </Link>
            <div className="mt-0.5 text-sm text-muted-foreground">
              <Faces people={music.friends}>{music.nb_friends === 1 ? music.friends[0]!.username : plural(music.nb_friends, "friend")}</Faces>
            </div>
          </div>
        </li>
      ))}
    </Shelf>
  );
}
