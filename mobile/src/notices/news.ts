import type { FeaturedMusic, Final, FriendActivity, Playlist } from "@choosy/shared/api";
import { challengersOf, describe, isWaiting } from "@choosy/shared/final";
import { plural, tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { duelsToNext, isNearlyThere } from "@choosy/shared/next-up";
import { duelsLeft, recordOf } from "@choosy/shared/ranking";
import { goalOf } from "@choosy/shared/record-names";
import { albumOfTheWeek } from "@choosy/shared/weekly-album";
import type { News } from "@/notices/plan";

interface Mine {
  playlists: Playlist[];
  final?: Final;
  /** What friends ranked lately. */
  friends?: FriendActivity[];
  /** The albums of the week, now and next. */
  weeks?: FeaturedMusic[];
}

/** What my music has to say on a day to come, the most precise first. Told days later, so only what stays true if I do nothing. */
export function newsOf({ playlists, final, friends = [], weeks }: Mine, day: Date): News[] {
  const news: News[] = [];

  if (final && isWaiting(final)) {
    const newcomers = challengersOf(final);
    const isBegun = !final.is_decided && final.progress > 0;
    news.push({
      key: newcomers.length > 0 ? `final-${newcomers.map((f) => f.track.track_id).sort((a, b) => a - b).join("-")}` : "final",
      kind: "final",
      ways: isBegun ? [{ title: t("Your final is not over"), body: t("Your five favourites are still to find.") }] : [{ title: newcomers.length > 0 ? t("New challengers") : t("Your final is ready"), body: describe(final) }],
      path: "/final",
    });
  }

  // Ranked with others, it goes on without me: the figure would be false.
  const near = playlists.filter((p) => p.role === "owner" && !p.is_archived && p.nb_tracks >= 2 && isNearlyThere(p)).sort((a, b) => duelsLeft(a) - duelsLeft(b));
  for (const playlist of near) {
    const { title, playlist_id } = playlist;
    const next = recordOf(playlist).next!.name;
    const record = goalOf(next);
    const duels = plural(duelsLeft(playlist), "duel");
    news.push({
      key: `record-${playlist_id}-${next}`,
      kind: "record",
      ways: [
        { title: duelsToNext(playlist), body: t("That is where you left {title}.", { title }) },
        { title: t("{title} is close to {record}", { title, record }), body: t("You left it {duels} away.", { duels }) },
        { title: t("Two songs. One choice."), body: t("You left {title} {duels} from {record}.", { title, duels, record }) },
      ],
      path: `/playlists/${playlist_id}/duel`,
    });
  }

  const album = albumOfTheWeek(weeks, day);
  const mine = playlists.filter((p) => p.kind === "album");
  if (album && !mine.some((p) => p.deezer_id === album.album_id && p.nb_comparisons > 0)) {
    const friend = friends.find((f) => f.kind === "album" && f.deezer_id === album.album_id);
    const isKnown = mine.some((p) => p.artist === album.artist && p.nb_comparisons > 0);
    const why = friend
      ? tn(friend.nb_friends, "One of your friends ranked it.", "{n} of your friends ranked it.")
      : isKnown
        ? t("You already ranked {artist}.", { artist: album.artist })
        : undefined;
    if (why) {
      news.push({
        key: `week-${album.album_id}`,
        kind: "week",
        ways: [
          { title: t("Album of the week: {title}", { title: album.title }), body: t("{why} How would you?", { why }) },
          { title: t("This week, {title}", { title: album.title }), body: t("{why} Your turn?", { why }) },
        ],
        path: `/albums/${album.album_id}`,
      });
    }
  }
  return news;
}
