import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import type { GroupPodium, GroupRanked } from "./api";
import { compareNames } from "./format";
import { phrase } from "./i18n";
import { groupPodiumsQuery } from "./queries";

/** The server gives the most shared first, and the latest played of those that are as shared. */
export const GROUP_ORDERS = {
  shared: { label: phrase("Most shared"), order: () => 0 },
  title: { label: phrase("Title"), order: (a: GroupRanked, b: GroupRanked) => compareNames(a.title, b.title) },
  artist: { label: phrase("Artist"), order: (a: GroupRanked, b: GroupRanked) => compareNames(a.artist ?? "", b.artist ?? "") || compareNames(a.title, b.title) },
} as const;
export type GroupOrder = keyof typeof GROUP_ORDERS;

export const GROUP_PARTS = {
  mine: { label: phrase("Ranked by you"), has: (music: GroupRanked) => music.is_ranked },
  left: { label: phrase("Not ranked by you"), has: (music: GroupRanked) => !music.is_ranked },
} as const;
export type GroupPart = keyof typeof GROUP_PARTS;

export interface GroupShown {
  order: GroupOrder;
  kind: GroupRanked["kind"] | null;
  part: GroupPart | null;
}

/** The rankings of a group as I ask for them. */
export const listedOf = (rankings: GroupRanked[], { order, kind, part }: GroupShown) =>
  rankings.filter((music) => (!kind || music.kind === kind) && (!part || GROUP_PARTS[part].has(music))).sort(GROUP_ORDERS[order].order);

type Music = Pick<GroupRanked, "kind" | "deezer_id">;
const keyOf = ({ kind, deezer_id }: Music) => `${kind} ${deezer_id}`; // not shown

/** The first songs of each ranking of a group, and some of those who made it. Undefined until they are known. */
export function useGroupPodiums(code: string) {
  const { data } = useQuery(groupPodiumsQuery(code));
  const known = useMemo(() => new Map(data?.map((podium) => [keyOf(podium), podium])), [data]);
  return (music: Music): GroupPodium | undefined => known.get(keyOf(music));
}
