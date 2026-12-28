import type { Person } from "@choosy/shared/api";
import { rankingLine } from "@choosy/shared/duel-line";
import { albumQuery, playlistsQuery, profileQuery, tracksQuery } from "@choosy/shared/queries";
import type { QueryKey } from "@tanstack/react-query";
import type { Href } from "expo-router";
import { queries } from "@/device/queries";
import { lineOf } from "@/duel/lines";

/**
 * What a screen shows first, asked as soon as a finger touches what leads to it. Only what this phone has never seen: the rest is there at
 * once, and its screen asks again by itself, so a finger that only scrolls costs nothing.
 */
function first(query: { queryKey: QueryKey }) {
  const { state } = queries.getQueryCache().build(queries, queries.defaultQueryOptions(query));
  if (state.data === undefined) void queries.prefetchQuery(query);
}

/** The people whose name and face were on screen under a finger: their page starts with them. */
const seen = new Map<string, Person>();
export const seenAs = (code: string) => seen.get(code);

export const ahead = {
  ranking: (id: number) => {
    // Never opened, it may not have its songs yet: its page asks Deezer for them, which is not for a finger that may only pass.
    const isBegun = queries.getQueryData(playlistsQuery.queryKey)?.some((p) => p.playlist_id === id && p.nb_comparisons > 0);
    if (isBegun) first(tracksQuery(id));
  },
  duel: (id: number) => void lineOf(rankingLine(id)).prepare(),
  person: (person: Person) => {
    seen.set(person.code, person);
    first(profileQuery(person.code));
  },
  /** For what only has an address. */
  to: (href: Href) => {
    // Nor for an album that nobody ranks: its songs may have to come from Deezer.
    if (typeof href !== "string") return href.pathname === "/album/[id]" && href.params?.people !== 0 ? first(albumQuery(Number(href.params?.id))) : undefined;
    const [, screen, id] = href.split("/");
    if (screen === "ranking") ahead.ranking(Number(id));
    if (screen === "duel") ahead.duel(Number(id));
  },
};
