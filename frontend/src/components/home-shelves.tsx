import { Link } from "react-router";
import { Faces } from "@/components/faces";
import { NotInterested } from "@/components/not-interested";
import { CARD_TEXT, CARD_TITLE, PlaylistCard } from "@/components/playlist-card";
import { RankCover } from "@/components/rank-cover";
import { RecordShelf } from "@/components/ranking-badge";
import { Shelf, SHELF_ITEM } from "@/components/shelf";
import type { FriendActivity, Playlist } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { alikeOn } from "@choosy/shared/friends";
import { t } from "@choosy/shared/i18n";
import { duelsToNext, isNearlyThere } from "@choosy/shared/next-up";
import { countRecords, recordOf } from "@choosy/shared/ranking";

/** The skins of my records when I wear one of each. */
const mixedAmong = (playlists: Playlist[]) => [...new Set(playlists.filter((p) => recordOf(p).record).flatMap((p) => p.record_skin ?? p.mixed_skin ?? []))];

/** The rankings under way, each with what its next record takes: those that are nearly there say so. */
export function KeepRanking({ started, playlists }: { started: Playlist[]; playlists: Playlist[] }) {
  return (
    <Shelf
      title={t("Keep ranking")}
      action={
        <div className="mr-2 max-sm:hidden">
          <RecordShelf records={countRecords(playlists)} found={mixedAmong(playlists)} toCollection />
        </div>
      }
    >
      {started.map((p) => {
        const duels = duelsToNext(p);
        return (
          <PlaylistCard
            key={p.playlist_id}
            playlist={p}
            detail={isNearlyThere(p) ? <span className="font-medium text-foreground">{t("Only {duels}", { duels })}</span> : duels}
            className={SHELF_ITEM}
          />
        );
      })}
    </Shelf>
  );
}

interface FromFriendsProps {
  friends: FriendActivity[];
  playlists: Playlist[];
  onPutAway: (music: FriendActivity) => void;
}

/** What friends ranked lately, what I do not rank included, which says so. All of it opens their ranking, where one can start one's own. */
export function FromFriends({ friends, playlists, onPutAway }: FromFriendsProps) {
  return (
    <Shelf title={t("From your friends")}>
      {friends.map((music) => {
        const isNew = !playlists.some((p) => p.kind === music.kind && p.deezer_id === music.deezer_id);
        const alike = alikeOn(music);
        return (
          <li key={`${music.kind}-${music.deezer_id}`} className={SHELF_ITEM}>
            <RankCover playlist={{ ...music, nb_tracks: 0 }} canRank={false} coverClassName="w-full" />
            <div className="flex items-start justify-between gap-1">
              <div className={CARD_TEXT}>
                {isNew && <div className="text-sm font-semibold text-primary-text">{t("New to you")}</div>}
                <Link to={`/playlists/${music.playlist_id}`} className={CARD_TITLE}>
                  {music.title}
                </Link>
                <div className="mt-0.5 text-sm text-muted-foreground">
                  <Faces people={music.friends}>{music.nb_friends === 1 ? music.friends[0]!.username : plural(music.nb_friends, "friend")}</Faces>
                </div>
                {!isNew && alike && <div className="truncate text-sm text-muted-foreground">{alike}</div>}
              </div>
              {isNew && (
                <div className="mt-1.5 -mr-2">
                  <NotInterested title={music.title} onPutAway={() => onPutAway(music)} />
                </div>
              )}
            </div>
          </li>
        );
      })}
    </Shelf>
  );
}
