/** The skins one has, to wear, for every app: those of the records and those of the eyes work the same way. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { api } from "./api";
import { areEyes, eyesOf } from "./eyes/names";
import { phrase } from "./i18n";
import { meQuery, skinsQuery, useMe, useProfileMutation } from "./queries";
import { isKnown, wornOf } from "./trophies/skins";

export type SkinKind = "records" | "eyes";
const WORN = { records: "record_skin", eyes: "eyes_skin" } as const;
const isOf = { records: isKnown, eyes: areEyes };

/** What "One of each" says of itself, where a skin says the feat that earned it. */
export const EACH_ITS_OWN = phrase("A different skin on each record");

/** What is worn, and how to wear another one: at once, since a choice is tried on as much as made. */
export function useWorn(kind: SkinKind, onError: (message: string) => void) {
  const { data: me } = useMe();
  const client = useQueryClient();
  const worn: string = (kind === "eyes" ? eyesOf : wornOf)(me?.[WORN[kind]]);
  const { mutate } = useProfileMutation(api.chooseSkin);
  const wear = (name: string) => {
    if (name === worn) return;
    const before = me;
    if (before) client.setQueryData(meQuery.queryKey, { ...before, [WORN[kind]]: name });
    mutate(name, {
      onError: ({ message }) => {
        client.setQueryData(meQuery.queryKey, before);
        onError(message);
      },
    });
  };
  return { worn, wear };
}

/** Those of a kind that this version of the app knows, from the easiest to the hardest. What was new as the page opened stays so until it is left. */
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
  const mine = skins?.filter((skin) => skin.is_earned);
  // With a single skin, there is nothing to mix.
  return { mine, canMix: kind === "records" && mine !== undefined && mine.length > 1, toFind: skins?.filter((skin) => !skin.is_earned), fresh, error, refetch };
}
