import type { Playlist } from "@choosy/shared/api";
import { SORTS, STATUSES, type Sort, type Status } from "@choosy/shared/music-list";

export interface Filters {
  search: string;
  kind: Playlist["kind"];
  status: Status | null;
  sort: Sort;
  /** The other way round: the least advanced first, for instance. */
  reversed: boolean;
}

const oneOf = <T extends string>(value: string | null, among: readonly T[]) => among.find((v) => v === value) ?? null;

/** In the address, so that Back finds them again, and a link can lead to a part of the list. */
export const readFilters = (params: URLSearchParams): Filters => ({
  search: params.get("q") ?? "",
  kind: oneOf(params.get("kind"), ["album", "playlist"]) ?? "album",
  status: oneOf(params.get("status"), Object.keys(STATUSES) as Status[]),
  sort: oneOf(params.get("sort"), Object.keys(SORTS) as Sort[]) ?? "played",
  reversed: params.has("reversed"),
});

export const writeFilters = ({ search, kind, status, sort, reversed }: Filters): Record<string, string> => ({
  ...(search && { q: search }),
  ...(kind !== "album" && { kind }),
  ...(status && { status }),
  ...(sort !== "played" && { sort }),
  ...(reversed && { reversed: "" }),
});
