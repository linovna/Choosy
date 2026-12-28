/** The skins one has, to wear, for every app: those of the records and those of the eyes work the same way. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { api, type Skin, type User } from "./api";
import { useMyChange } from "./changes";
import { areEyes, eyesOf, titleOfEyes } from "./eyes/names";
import { tn } from "./format";
import { phrase, t } from "./i18n";
import { skinsQuery, useIsSignedIn, useMe } from "./queries";
import { isKnown, titleOfWorn, wornOf } from "./trophies/skins";

export type SkinKind = "records" | "eyes";
const WORN = { records: "record_skin", eyes: "eyes_skin" } as const;
const isOf = { records: isKnown, eyes: areEyes };

/** What "One of each" says of itself, where a skin says the feat that earned it. */
export const EACH_ITS_OWN = phrase("A different skin on each record");

/** What is worn, and how to wear another one: at once, since a choice is tried on as much as made. */
export function useWorn(kind: SkinKind) {
  const { data: me } = useMe();
  const change = useMyChange();
  const worn: string = (kind === "eyes" ? eyesOf : wornOf)(me?.[WORN[kind]]);
  const wear = (name: string) => {
    if (name !== worn) change({ [WORN[kind]]: name });
  };
  return { worn, wear };
}

/** The skins won and not looked at yet, the eyes first, since they are rarer. Eyes already worn were seen where they were won. */
export function newAmong(skins: Skin[], me: Pick<User, "eyes_skin">): string[] {
  const names = skins.filter(({ name, is_new }) => is_new && name !== me.eyes_skin).map(({ name }) => name);
  return [...names.filter(areEyes), ...names.filter(isKnown)];
}

/** The same, until their page is opened. `isOnlyTold`: for a dot or a line, always there, which ask nothing again by themselves. `isAsking`: there may be others in a moment. */
export function useNewSkins({ isOnlyTold = false } = {}): { names: string[]; isAsking: boolean } {
  const { data: me } = useMe();
  const { data, isFetching } = useQuery({ ...skinsQuery, enabled: useIsSignedIn(), ...(isOnlyTold && { staleTime: Infinity }) });
  return { names: data && me ? newAmong(data, me) : [], isAsking: isFetching };
}

/** The name of the only one goes under the title. */
export function titleNewSkins(names: string[]): { title: string; detail?: string } {
  const [first = ""] = names;
  if (names.length === 1 && areEyes(first)) return { title: t("New eyes"), detail: titleOfEyes(first) };
  if (names.length === 1 && isKnown(first)) return { title: t("New skin"), detail: titleOfWorn(first) };
  return { title: manyNew(names) };
}

const manyNew = (names: string[]) => tn(names.length, "{n} new skin", "{n} new skins");

/** In one line, however many there are. */
export function sayNewSkins(names: string[]): string {
  const [first = ""] = names;
  if (names.length === 1 && areEyes(first)) return t("New eyes: {name}", { name: titleOfEyes(first) });
  if (names.length === 1 && isKnown(first)) return t("New skin: {name}", { name: titleOfWorn(first) });
  return manyNew(names);
}

/** Which half of the wardrobe to open on. */
export const kindOfNew = ([first]: string[]): SkinKind => (first && areEyes(first) ? "eyes" : "records");

/** Those of a kind that this version of the app knows, those just won first, then from the easiest to the hardest. What was new as the page opened stays so until it is left. */
export function useWardrobe(kind: SkinKind) {
  const { data, error, refetch } = useQuery(skinsQuery);
  const client = useQueryClient();
  const { mutate: see, data: fresh } = useMutation({
    mutationFn: async (names: string[]) => {
      await api.markSkinsSeen(kind);
      return names;
    },
    onSuccess: (names) => client.setQueryData(skinsQuery.queryKey, (skins) => skins?.map((skin) => (names.includes(skin.name) ? { ...skin, is_new: false } : skin))),
  });
  useEffect(() => {
    const names = data?.filter((skin) => skin.is_new && isOf[kind](skin.name)).map((skin) => skin.name) ?? [];
    if (names.length > 0) see(names);
  }, [data, see, kind]);
  const skins = data?.filter((skin) => isOf[kind](skin.name));
  const isNew = ({ name, is_new }: Skin) => is_new || (fresh?.includes(name) ?? false);
  const mine = skins?.filter((skin) => skin.is_earned).sort((a, b) => Number(isNew(b)) - Number(isNew(a)));
  // With a single skin, there is nothing to mix.
  return { mine, canMix: kind === "records" && mine !== undefined && mine.length > 1, toFind: skins?.filter((skin) => !skin.is_earned), fresh: mine?.filter(isNew).map(({ name }) => name), error, refetch };
}
