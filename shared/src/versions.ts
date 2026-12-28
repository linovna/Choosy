import type { AlbumRanking, GroupCard, Person, Playlist, RankedTrack, TogetherRanking, Track } from "./api";
import { allOf, compact, percent, plural, tn } from "./format";
import { t } from "./i18n";
import { albumQuery, friendRankingsQuery, groupHistoryQuery, groupRankingQuery, groupsAboutQuery, historyQuery, inviteNewsQuery, songsInOrderQuery, togetherHistoryQuery, togetherQuery, tracksQuery, useMe } from "./queries";
import { formatMark, PLACEMENT_MATCHES, popularityOf } from "./ranking";
import { useQuery, type QueryKey } from "@tanstack/react-query";
import { useMemo } from "react";

/** A song of any ranking of a music. */
export interface Song extends Pick<RankedTrack, "track" | "position" | "elo_rating" | "matches_played"> {
  /** Far ahead of the others. */
  isAhead: boolean;
  /** Its rating as it is read, for those who like figures. For everyone, how popular it is, out of ten. */
  figure: string;
}

/** One of the rankings of the same music: mine, the one my friends and I make together, that of a group, that of someone, that of everyone. */
export interface Version {
  key: "me" | "us" | "everyone" | `person ${number}` | `group ${string}`;
  /** Under the face. */
  name: string;
  /** After "Compared with". */
  of: string;
  /** Above the songs. */
  title: string;
  /** Whose faces: none for everyone. Of my friends, without me: up to four, whose colours show. */
  people: Person[];
  /** One line about it. Undefined: its songs say it. */
  told?: string;
  /** Its songs have no place yet: they are in the order of the album or of the playlist. */
  isUnranked?: boolean;
  /** Someone whose answer I have not seen yet: the link they answered. Their ranking waits. */
  toReveal?: string;
  source:
    | { from: "playlist"; id: number }
    | { from: "together"; kind: Playlist["kind"]; deezerId: number }
    | { from: "group"; code: string; kind: Playlist["kind"]; deezerId: number }
    | { from: "everyone"; album: number }
    /** A playlist, as it is on Deezer. */
    | { from: "deezer"; playlist: number };
}

export const keyOf = (userId: number) => `person ${userId}` as const; // not shown
export const keyOfGroup = (code: string) => `group ${code}` as const; // not shown
const belongingTo = (name: string) => t(name.endsWith("s") ? "{name}’ ranking" : "{name}’s ranking", { name });
const inOrderOf = (kind: Playlist["kind"]) => t(kind === "album" ? "The songs are in the order of the album" : "The songs are in the order of the playlist");

export const ratingOf = (rating: number) => String(Math.round(rating));
const ranked = (tracks: RankedTrack[]): Song[] => tracks.map((row) => ({ ...row, isAhead: row.one_in !== null, figure: ratingOf(row.elo_rating) }));
const ofUs = ({ tracks }: TogetherRanking) => ranked(tracks);
/** How popular each song is, out of a thousand: about the scale of the ratings, for the charts. */
export const ofEveryone = ({ tracks, nb_favourites }: AlbumRanking): Song[] =>
  tracks.map(({ track, position, score }, i) => ({ track, position, elo_rating: popularityOf(score ?? 0) * 100, matches_played: score === null ? 0 : PLACEMENT_MATCHES, isAhead: i === 0 && nb_favourites === 1, figure: formatMark(popularityOf(score ?? 0)) }));

const inOrder = (songs: Song[]) => songs.map((song) => ({ ...song, matches_played: 0, isAhead: false })).sort((a, b) => a.position - b.position);
const unranked = (tracks: RankedTrack[]) => inOrder(ranked(tracks));
const unrankedAlbum = (album: AlbumRanking) => inOrder(ofEveryone(album));
const unrankedTracks = (tracks: Track[]): Song[] => tracks.map((track, i) => ({ track, position: i + 1, elo_rating: 0, matches_played: 0, isAhead: false, figure: "" }));

/** How many people rank a music, said in words where only the number shows. */
export const peopleRank = (people: number, kind: Playlist["kind"], format = compact) =>
  kind === "album" ? tn(people, "{n} person ranks this album", "{n} people rank this album", {}, format) : tn(people, "{n} person ranks this playlist", "{n} people rank this playlist", {}, format);

/** What a row of faces holds, its last place included: one more ranking, someone to invite, or how many are left. */
const PLACES = 5;

/**
 * The versions whose faces show, and how many are left for the list. `canInvite`: that takes the last place, until a list is needed.
 * `beyond`: one of those left that was asked for, which then takes the last face.
 */
export function facesOf(versions: Version[], canInvite: boolean, beyond?: Version["key"]) {
  if (versions.length + (canInvite ? 1 : 0) <= PLACES) return { faces: versions, left: [] };
  const first = versions.slice(0, PLACES - 1);
  const asked = versions.slice(PLACES - 1).find((v) => v.key === beyond);
  const faces = asked ? [...first.slice(0, -1), asked] : first;
  return { faces, left: versions.filter((v) => !faces.includes(v)) };
}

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
      case "together":
        return { ...togetherQuery(source.kind, source.deezerId), select: ofUs } as SongsQuery;
      case "group":
        return { ...groupRankingQuery(source.code, source.kind, source.deezerId), select: ofUs } as SongsQuery;
      case "everyone":
        return { ...albumQuery(source.album), select: isUnranked ? unrankedAlbum : ofEveryone } as SongsQuery;
      case "deezer":
        return { ...songsInOrderQuery(source.playlist), select: unrankedTracks } as SongsQuery;
    }
  })();
  return { queryKey, queryFn, select, ...(staleTime !== undefined && { staleTime }) };
}

export const useSongs = (version: Pick<Version, "source" | "isUnranked"> | undefined) =>
  useQuery<unknown, Error, Song[]>({ ...songsQuery(version ?? { source: { from: "playlist", id: 0 } }), enabled: version !== undefined });

/** How it moved, along its duels. That of everyone has none: too many duels. */
export function historyOf({ source, isUnranked, toReveal }: Version) {
  if (isUnranked || toReveal) return undefined;
  if (source.from === "group") return groupHistoryQuery(source.code, source.kind, source.deezerId);
  if (source.from === "together") return togetherHistoryQuery(source.kind, source.deezerId);
  return source.from === "playlist" ? historyQuery(source.id) : undefined;
}

/** The ranking that a group makes of a music. */
export function versionOfGroup({ code, name, people, nb_people }: GroupCard, music: Pick<Playlist, "kind" | "deezer_id">, myId: number): Version {
  const others = people.filter((p) => p.user_id !== myId);
  return {
    key: keyOfGroup(code),
    name,
    of: name,
    title: name,
    // I am the last one to be drawn.
    people: [...others, ...people.filter((p) => p.user_id === myId)].slice(0, 4),
    told: plural(nb_people, "member"),
    source: { from: "group", code, kind: music.kind, deezerId: music.deezer_id },
  };
}

/**
 * Whose rankings of this music I may see, from me to the whole world. Until I rank it, its songs in their order stand for me.
 * `theirs`: the ranking of someone else it was opened on.
 */
export function useVersions(music: Pick<Playlist, "kind" | "deezer_id"> | undefined, mine: Playlist | undefined, theirs?: Playlist): Version[] {
  const { data: me } = useMe();
  const isMember = me !== undefined && !me.is_guest;
  const isAlbum = music?.kind === "album";
  const album = music?.deezer_id ?? 0;
  const { data: friends } = useQuery({ ...friendRankingsQuery(music?.kind ?? "album", album), enabled: isMember && music !== undefined });
  const { data: together } = useQuery({ ...togetherQuery(music?.kind ?? "album", album), enabled: isMember && music !== undefined });
  const { data: groups } = useQuery({ ...groupsAboutQuery(music?.kind ?? "album", album), enabled: me !== undefined && music !== undefined });
  const { data: everyone } = useQuery({ ...albumQuery(album), enabled: isAlbum, retry: false });
  const { data: news } = useQuery({ ...inviteNewsQuery, enabled: isMember && music !== undefined && mine !== undefined });

  return useMemo(() => {
    if (!me || !music) return [];
    const versions: Version[] = [];
    const id = mine?.playlist_id ?? 0;
    if (mine) {
      versions.push({
        key: "me",
        name: t("You"),
        of: t("me"),
        title: t(mine.nb_comparisons > 0 ? "My ranking" : "Not ranked yet"),
        people: [me],
        told: mine.nb_comparisons > 0 ? plural(mine.nb_comparisons, "duel") : inOrderOf(mine.kind),
        isUnranked: mine.nb_comparisons === 0,
        source: { from: "playlist", id },
      });
    } else {
      const source = isAlbum ? ({ from: "everyone", album } as const) : theirs ? ({ from: "playlist", id: theirs.playlist_id } as const) : ({ from: "deezer", playlist: album } as const);
      versions.push({ key: "me", name: t("You"), of: t("me"), title: t("Not ranked yet"), people: [me], told: inOrderOf(music.kind), isUnranked: true, source });
    }
    const answers = new Map(news?.filter((n) => n.playlist_id === id).flatMap((n) => n.people.map((person) => [person.user_id, { person, token: n.token }] as const)));
    const circle = together?.people.filter((p) => p.user_id !== me.user_id) ?? [];
    if (circle.length > 0) {
      const counts = circle.length < together!.people.length;
      versions.push({
        key: "us",
        name: t("Friends"),
        of: t(counts ? "all of us" : "my friends"),
        // Who is counted is always said: it differs with who looks.
        title: allOf(circle.map((p) => p.username), counts ? t("me") : undefined),
        people: circle.slice(0, 4),
        told: t("{duels} together", { duels: plural(Math.round(together!.tracks.reduce((sum, row) => sum + row.matches_played, 0) / 2), "duel") }),
        source: { from: "together", kind: music.kind, deezerId: album },
      });
    }
    versions.push(...(groups ?? []).map((group) => versionOfGroup(group, music, me.user_id)));
    // The closest taste first; then those of whom it is not known yet, the most duels first.
    for (const friend of [...(friends ?? [])].sort((a, b) => (b.compatibility ?? -1) - (a.compatibility ?? -1)))
      versions.push({
        key: keyOf(friend.user_id),
        name: friend.username,
        of: friend.username,
        title: belongingTo(friend.username),
        people: [friend],
        told: friend.compatibility === null ? plural(friend.nb_comparisons, "duel") : t("{share} like mine", { share: percent(friend.compatibility) }),
        toReveal: answers.get(friend.user_id)?.token,
        source: { from: "playlist", id: friend.playlist_id },
      });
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
      versions.push({ key: "everyone", name: t("Everyone"), of: t("everyone"), title: t("Everyone’s ranking"), people: [], told: t("By {people}", { people: plural(everyone.nb_people, "person", "people") }), source: { from: "everyone", album } });
    return versions;
  }, [me, music, mine, friends, together, groups, everyone, news, album, isAlbum, theirs]);
}
