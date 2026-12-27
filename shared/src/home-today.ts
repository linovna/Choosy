import type { ArtistSuggestion, DividingDuel, HomeToday, LovedSong, Person, Playlist, SongOfTheDay, Verdict } from "./api";
import { namesOf, nth, percent, tn } from "./format";
import type { IsAway } from "./friends";
import { t } from "./i18n";

export type Camp = "A" | "B";

/** The side of an answer. Null when it takes none. */
export const campOf = (verdict: Verdict): Camp | null => (verdict[0] === "A" || verdict[0] === "B" ? verdict[0] : null);

export const isAmongFriends = ({ share_a }: Pick<DividingDuel, "share_a">) => share_a === null;

export const divisionTitle = (duel: Pick<DividingDuel, "share_a">) => (isAmongFriends(duel) ? t("Your friends are split") : t("The one that divides us"));

/** The friends who chose as I did. */
export const withMe = ({ friends_a, friends_b }: Pick<DividingDuel, "friends_a" | "friends_b">, mine: Camp): Person[] => (mine === "A" ? friends_a : friends_b);

/** Under the two songs: the question, then who is with me. */
export function divisionLine(duel: Pick<DividingDuel, "share_a" | "friends_a" | "friends_b">, mine: Camp | null): string {
  const { share_a: share } = duel;
  if (mine === null) return share === null ? t("Which side are you on?") : t("Half of us say one, half say the other");
  if (share !== null) {
    // Both sides make a hundred. The half keeps the figure whole, since `percent` rounds down.
    const first = Math.round(share * 100);
    return t("{share} agree with you", { share: percent(((mine === "A" ? first : 100 - first) + 0.5) / 100) });
  }
  const friends = withMe(duel, mine);
  // Those who were there may have left since.
  return friends.length > 0 ? t("You’re with {names}", { names: namesOf(friends.map((p) => p.username)) }) : t("You’re the only one on this side");
}

/** The song of a friend, as long as it is new to me: what I just added or put away goes before the server knows. */
export function songToShow(today: HomeToday | undefined, playlists: Playlist[], isAway: IsAway): LovedSong | null {
  const song = today?.song;
  if (!song || isAway(song.kind, song.deezer_id) || playlists.some((p) => p.kind === song.kind && p.deezer_id === song.deezer_id)) return null;
  return song;
}

/** The albums of an artist that are new to me. `enough`: fewer would leave most of the line empty. */
export function albumsToShow(more: ArtistSuggestion | null | undefined, playlists: Playlist[], isAway: IsAway, enough: number): ArtistSuggestion["albums"] {
  const mine = new Set(playlists.filter((p) => p.kind === "album").map((p) => p.deezer_id));
  const albums = more?.albums.filter((a) => !mine.has(a.album_id) && !isAway("album", a.album_id)) ?? [];
  return albums.length < enough ? [] : albums;
}

/** Under the song of the day, what links it to me: a friend first, then my own rankings. */
export function daySongLine({ title, friend, friend_place, my_place, like_title, like_place }: SongOfTheDay): string {
  if (friend && friend_place) return t("{name} ranks it {place}", { name: friend.username, place: nth(friend_place) });
  if (my_place) return t("Your number {n} on {title}", { n: my_place, title });
  if (like_title && like_place) return t("By the artist of {title}, your number {n}", { title: like_title, n: like_place });
  return t("Everyone’s favourite on {title}", { title });
}

/** Who made the ranking of a group move. */
export const playedLately = (players: Person[]) => tn(players.length, "{names} played this week", "{names} played this week", { names: namesOf(players.map((p) => p.username)) });
