import type { AlbumRanking, Person, Playlist, RankedTrack, TogetherRanking } from "@choosy/shared/api";
import { percent, plural } from "@choosy/shared/format";
import { albumQuery, friendRankingsQuery, historyQuery, inviteNewsQuery, membersQuery, memberTracksQuery, myHistoryQuery, togetherHistoryQuery, togetherQuery, tracksQuery, useMe } from "@choosy/shared/queries";
import { formatMark, popularityOf } from "@choosy/shared/ranking";
import { useQuery, type QueryKey } from "@tanstack/react-query";
import { useMemo } from "react";

/** A song of any ranking of a music. */
export interface Song extends Pick<RankedTrack, "track" | "position" | "elo_rating" | "matches_played"> {
  /** Far ahead of the others. */
  isAhead: boolean;
  /** Its rating as it is read, for those who like figures. For everyone, how popular it is, out of ten. */
  figure: string;
}

/** One of the rankings of the same music: mine, ours, that of a friend, that of everyone. */
export interface Version {
  key: "me" | "us" | "everyone" | `person ${number}`;
  /** Under the face. */
  name: string;
  /** After "Compared with". */
  of: string;
  /** Above the songs. */
  title: string;
  /** Whose faces: none for everyone. */
  people: Person[];
  /** One line about it. Undefined: its songs say it. */
  told?: string;
  /** Its songs have no place yet: they are in the order of the album. */
  isUnranked?: boolean;
  /** Someone whose answer I have not seen yet: the link they answered. Their ranking waits. */
  toReveal?: string;
  source: { from: "playlist"; id: number } | { from: "member"; id: number; userId: number } | { from: "together" | "everyone"; album: number };
}

export const keyOf = (userId: number) => `person ${userId}` as const;
const belongingTo = (name: string) => `${name}${name.endsWith("s") ? "’" : "’s"} ranking`;

/** The same figure as on the site. */
export const ratingOf = (rating: number) => String(Math.round(rating));
const ranked = (tracks: RankedTrack[]): Song[] => tracks.map((row) => ({ ...row, isAhead: row.one_in !== null, figure: ratingOf(row.elo_rating) }));
const ofUs = ({ tracks }: TogetherRanking) => ranked(tracks);
const ofEveryone = ({ tracks, nb_favourites }: AlbumRanking): Song[] =>
  // A share of preferences, on the scale of the ratings: only the order and the gaps count.
  tracks.map(({ track, position, score }, i) => ({ track, position, elo_rating: (score ?? 0) * 1000, matches_played: score === null ? 0 : 1, isAhead: i === 0 && nb_favourites === 1, figure: formatMark(popularityOf(score ?? 0)) }));

const inOrder = (songs: Song[]) => songs.map((song) => ({ ...song, matches_played: 0, isAhead: false })).sort((a, b) => a.position - b.position);
const unranked = (tracks: RankedTrack[]) => inOrder(ranked(tracks));
const unrankedAlbum = (album: AlbumRanking) => inOrder(ofEveryone(album));

/** The place of each song, among those that have one. */
export const placesOf = (songs: Song[]) => new Map(songs.filter((t) => t.matches_played > 0).map((t, i) => [t.track.track_id, i + 1]));

interface SongsQuery {
  queryKey: QueryKey;
  // Each source has its own answer, which `select` turns into songs.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  queryFn: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  select: (answer: any) => Song[];
  staleTime?: number;
}

/** The songs of a version, best first; those without a place at the end. */
export function songsQuery({ source, isUnranked = false }: Pick<Version, "source" | "isUnranked">): SongsQuery {
  const { queryKey, queryFn, staleTime, select } = ((): SongsQuery => {
    switch (source.from) {
      case "playlist":
        return { ...tracksQuery(source.id), select: isUnranked ? unranked : ranked } as SongsQuery;
      case "member":
        return { ...memberTracksQuery(source.id, source.userId), select: ranked } as SongsQuery;
      case "together":
        return { ...togetherQuery(source.album), select: ofUs } as SongsQuery;
      case "everyone":
        return { ...albumQuery(source.album), select: isUnranked ? unrankedAlbum : ofEveryone } as SongsQuery;
    }
  })();
  return { queryKey, queryFn, select, ...(staleTime !== undefined && { staleTime }) };
}

export const useSongs = (version: Pick<Version, "source" | "isUnranked"> | undefined) =>
  useQuery<unknown, Error, Song[]>({ ...songsQuery(version ?? { source: { from: "playlist", id: 0 } }), enabled: version !== undefined });

/** How it moved, along its duels: mine and ours only. Nobody sees the duels of someone else alone. */
export function historyOf({ key, source, isUnranked }: Version) {
  if (isUnranked || (key !== "me" && key !== "us")) return undefined;
  if (source.from === "member") return myHistoryQuery(source.id);
  return source.from === "playlist" ? historyQuery(source.id) : togetherHistoryQuery(source.album);
}

/**
 * Whose rankings of this music I may see, from me to the whole world. Until I rank it, its songs in their order stand for me.
 * `theirs`: the ranking of someone else it was opened on.
 */
export function useVersions(music: Pick<Playlist, "kind" | "deezer_id"> | undefined, mine: Playlist | undefined, theirs?: Playlist): Version[] {
  const { data: me } = useMe();
  const isMember = me !== undefined && !me.is_guest;
  const isShared = (mine?.nb_members ?? 0) > 0;
  const isAlbum = music?.kind === "album";
  const album = music?.deezer_id ?? 0;
  const { data: members } = useQuery({ ...membersQuery(mine?.playlist_id ?? 0), enabled: isShared });
  const { data: friends } = useQuery({ ...friendRankingsQuery(music?.kind ?? "album", album), enabled: isMember && music !== undefined && !isShared });
  const { data: together } = useQuery({ ...togetherQuery(album), enabled: isMember && isAlbum && !isShared });
  const { data: everyone } = useQuery({ ...albumQuery(album), enabled: isAlbum, retry: false });
  const { data: news } = useQuery({ ...inviteNewsQuery, enabled: isMember && mine !== undefined });

  return useMemo(() => {
    if (!me || !music) return [];
    const versions: Version[] = [];
    const id = mine?.playlist_id ?? 0;
    const myDuels = isShared ? members?.find((m) => m.user_id === me.user_id)?.nb_comparisons : mine?.nb_comparisons;
    if (mine) {
      versions.push({
        key: "me",
        name: "You",
        of: "me",
        title: myDuels ? "My ranking" : "Not ranked yet",
        people: [me],
        told: myDuels === undefined ? "" : myDuels ? plural(myDuels, "duel") : `The songs are in the order of the ${mine.kind}`,
        isUnranked: myDuels === 0,
        source: isShared && myDuels ? { from: "member", id, userId: me.user_id } : { from: "playlist", id },
      });
    } else {
      const source = isAlbum ? ({ from: "everyone", album } as const) : theirs && ({ from: "playlist", id: theirs.playlist_id } as const);
      if (source) versions.push({ key: "me", name: "You", of: "me", title: "Not ranked yet", people: [me], told: `The songs are in the order of the ${music.kind}`, isUnranked: true, source });
    }
    const answers = new Map(news?.filter((n) => n.playlist_id === id).flatMap((n) => n.people.map((person) => [person.user_id, { person, token: n.token }] as const)));
    if (mine && isShared) {
      const others = members?.filter((m) => m.user_id !== me.user_id) ?? [];
      versions.push({ key: "us", name: "Together", of: "all of us", title: "Our ranking", people: [...others.slice(0, 1), me], told: `${plural(mine.nb_comparisons, "duel")} together`, source: { from: "playlist", id } });
      for (const member of others)
        versions.push({ key: keyOf(member.user_id), name: member.username, of: member.username, title: belongingTo(member.username), people: [member], told: plural(member.nb_comparisons, "duel"), source: { from: "member", id, userId: member.user_id } });
    } else {
      const circle = together?.people.filter((p) => p.user_id !== me.user_id) ?? [];
      if (circle.length > 0) {
        const counts = circle.length < together!.people.length;
        versions.push({
          key: "us",
          name: "Friends",
          of: counts ? "all of us" : "my friends",
          title: !counts ? "My friends’ ranking" : circle.length === 1 ? `${circle[0]!.username} and me` : "My friends and me",
          people: counts ? [circle[0]!, me] : circle.slice(0, 2),
          told: `${plural(Math.round(together!.tracks.reduce((sum, t) => sum + t.matches_played, 0) / 2), "duel")} together`,
          source: { from: "together", album },
        });
      }
      // The closest taste first; then those of whom it is not known yet, the most duels first.
      for (const friend of [...(friends ?? [])].sort((a, b) => (b.compatibility ?? -1) - (a.compatibility ?? -1)))
        versions.push({
          key: keyOf(friend.user_id),
          name: friend.username,
          of: friend.username,
          title: belongingTo(friend.username),
          people: [friend],
          told: friend.compatibility === null ? plural(friend.nb_comparisons, "duel") : `${percent(friend.compatibility)} like mine`,
          toReveal: answers.get(friend.user_id)?.token,
          source: { from: "playlist", id: friend.playlist_id },
        });
    }
    if (theirs && !versions.some((v) => v.key === keyOf(theirs.owner.user_id))) {
      const { owner, playlist_id, nb_comparisons } = theirs;
      versions.push({ key: keyOf(owner.user_id), name: owner.username, of: owner.username, title: belongingTo(owner.username), people: [owner], told: plural(nb_comparisons, "duel"), source: { from: "playlist", id: playlist_id } });
    }
    // An answer comes from anyone, not only from a friend: they have a face here until it is seen.
    for (const { person, token } of [...answers.values()].reverse()) {
      const at = versions.findIndex((v) => v.key === keyOf(person.user_id));
      const version = at < 0 ? { key: keyOf(person.user_id), name: person.username, of: person.username, title: belongingTo(person.username), people: [person], source: { from: "playlist", id: 0 } as const } : versions.splice(at, 1)[0]!;
      const first = versions.findIndex((v) => v.key.startsWith("person"));
      versions.splice(first < 0 ? versions.length : first, 0, { ...version, toReveal: token });
    }
    if (everyone?.tracks.some((t) => t.score !== null))
      versions.push({ key: "everyone", name: "Everyone", of: "everyone", title: "Everyone’s ranking", people: [], told: `By ${plural(everyone.nb_people, "person", "people")}`, source: { from: "everyone", album } });
    return versions;
  }, [me, music, mine, isShared, members, friends, together, everyone, news, album, isAlbum, theirs]);
}
