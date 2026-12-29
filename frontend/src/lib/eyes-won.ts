import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { areEyes, type EyesName } from "@choosy/shared/eyes/names";
import { skinsQuery } from "@choosy/shared/queries";

/** The eyes already celebrated on this device: each one once, even before the collection is opened. */
const KEY = "choosy_eyes_celebrated";

const celebrated = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
};

/** Eyes just earned and not celebrated yet, and what to call once they are. `enabled`: only where the skins are asked for anyway. `told`: all those whose moment is on this visit. */
export function useEyesWon(enabled: boolean): { eyes: EyesName | undefined; how: string | null; told: string[]; done: () => void } {
  const { data: skins } = useQuery({ ...skinsQuery, enabled });
  const [before] = useState(celebrated);
  const [seen, setSeen] = useState(before);
  const won = (enabled && skins?.filter((s) => s.is_new && s.is_earned && areEyes(s.name) && s.name !== "eyes" && !before.includes(s.name))) || [];
  const skin = won.find((s) => !seen.includes(s.name));
  return {
    eyes: skin?.name as EyesName | undefined,
    how: skin?.how ?? null,
    told: won.map((s) => s.name),
    done: () => {
      if (!skin) return;
      const next = [...celebrated(), skin.name];
      localStorage.setItem(KEY, JSON.stringify(next));
      setSeen(next);
    },
  };
}
