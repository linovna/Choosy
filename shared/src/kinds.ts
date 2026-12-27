import { t } from "./i18n";

/** Albums first, then playlists, each in its own group; an empty group is left out. */
export function byKind<T extends { kind: "playlist" | "album" }>(lists: T[]) {
  return [
    { title: t("Albums"), items: lists.filter((l) => l.kind === "album") },
    { title: t("Playlists"), items: lists.filter((l) => l.kind === "playlist") },
  ].filter((group) => group.items.length > 0);
}

/** Who is behind it: the artist of an album, the person who made a playlist on Deezer. */
export const authorOf = (list: { artist: string | null; creator: string | null }) => list.artist ?? list.creator;

export const deezerLink = (kind: "playlist" | "album", id: number) => `https://www.deezer.com/${kind}/${id}`;

/** A link of Deezer in a text, short ones included, with or without words around: its share menu adds some. */
const DEEZER_LINK = /(https?:\/\/)?([\w-]+\.)*(deezer\.com|deezer\.page\.link|dzr\.page\.link)\/\S+/i;
export const deezerLinkIn = (text: string) => DEEZER_LINK.exec(text)?.[0];
/** The token of an invitation to compare, in a link of `site`, its host. */
export const inviteIn = (text: string, site: string) => (text.includes(site) ? /\/i\/([\w-]{8,64})\/?(?:\s|$)/.exec(text)?.[1] : undefined);
