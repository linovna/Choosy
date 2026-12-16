/** Albums first, then playlists, each in its own group; an empty group is left out. */
export function byKind<T extends { kind: "playlist" | "album" }>(lists: T[]) {
  return [
    { title: "Albums", items: lists.filter((l) => l.kind === "album") },
    { title: "Playlists", items: lists.filter((l) => l.kind === "playlist") },
  ].filter((group) => group.items.length > 0);
}

/** Who is behind it: the artist of an album, the person who made a playlist on Deezer. */
export const authorOf = (list: { artist: string | null; creator: string | null }) => list.artist ?? list.creator;

export const deezerLink = (kind: "playlist" | "album", id: number) => `https://www.deezer.com/${kind}/${id}`;
