/** Albums first, then playlists, each in its own group; an empty group is left out. */
export function byKind<T extends { kind: "playlist" | "album" }>(lists: T[]) {
  return [
    { title: "Albums", items: lists.filter((l) => l.kind === "album") },
    { title: "Playlists", items: lists.filter((l) => l.kind === "playlist") },
  ].filter((group) => group.items.length > 0);
}
