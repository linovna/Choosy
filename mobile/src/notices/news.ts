import type { Final, FriendActivity, Playlist } from "@choosy/shared/api";
import { challengersOf, describe, isWaiting } from "@choosy/shared/final";
import { plural } from "@choosy/shared/format";
import { isNearlyThere } from "@choosy/shared/next-up";
import { duelsLeft, recordOf } from "@choosy/shared/ranking";
import { albumOfTheWeek } from "@choosy/shared/weekly-album";
import type { News } from "@/notices/plan";

interface Mine {
  playlists: Playlist[];
  final?: Final;
  /** What friends ranked lately. */
  friends?: FriendActivity[];
}

/** What my music has to say on a day to come, the most precise first. Told days later, so only what stays true if I do nothing. */
export function newsOf({ playlists, final, friends = [] }: Mine, day: Date): News[] {
  const news: News[] = [];

  if (final && isWaiting(final)) {
    const newcomers = challengersOf(final);
    const isBegun = !final.is_decided && final.progress > 0;
    news.push({
      key: newcomers.length > 0 ? `final-${newcomers.map((f) => f.track.track_id).sort((a, b) => a - b).join("-")}` : "final",
      kind: "final",
      ways: isBegun ? [{ title: "Your final is not over", body: "Your five favourites are still to find." }] : [{ title: newcomers.length > 0 ? "New challengers" : "Your final is ready", body: describe(final) }],
      path: "/final",
    });
  }

  // Ranked with others, it goes on without me: the figure would be false.
  const near = playlists.filter((p) => p.role === "owner" && p.nb_members === 0 && p.nb_tracks >= 2 && isNearlyThere(p)).sort((a, b) => duelsLeft(a) - duelsLeft(b));
  for (const playlist of near) {
    const { title, playlist_id } = playlist;
    const record = recordOf(playlist).next!.name;
    const duels = plural(duelsLeft(playlist), "duel");
    news.push({
      key: `record-${playlist_id}-${record}`,
      kind: "record",
      ways: [
        { title: `${duels} to ${record}`, body: `That is where you left ${title}.` },
        { title: `${title} is close to ${record}`, body: `You left it ${duels} away.` },
        { title: "Two songs. One choice.", body: `You left ${title} ${duels} from ${record}.` },
      ],
      path: `/playlists/${playlist_id}/duel`,
    });
  }

  const album = albumOfTheWeek(day);
  const mine = playlists.filter((p) => p.kind === "album");
  if (!mine.some((p) => p.deezer_id === album.id && p.nb_comparisons > 0)) {
    const friend = friends.find((f) => f.kind === "album" && f.deezer_id === album.id);
    const isKnown = mine.some((p) => p.artist === album.artist && p.nb_comparisons > 0);
    const why = friend ? (friend.nb_friends > 1 ? `${friend.nb_friends} of your friends ranked it.` : "One of your friends ranked it.") : isKnown ? `You already ranked ${album.artist}.` : undefined;
    if (why) {
      news.push({
        key: `week-${album.id}`,
        kind: "week",
        ways: [
          { title: `Album of the week: ${album.title}`, body: `${why} How would you?` },
          { title: `This week, ${album.title}`, body: `${why} Your turn?` },
        ],
        path: `/albums/${album.id}`,
      });
    }
  }
  return news;
}
