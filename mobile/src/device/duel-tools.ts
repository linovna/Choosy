import type { DuelTools } from "@choosy/shared/use-duel";
import { Image } from "expo-image";
import { previewFromDeezer } from "@/device/deezer-preview";
import { player } from "@/device/player";
import { say } from "@/design/message";

/** What the duels ask to the phone. */
export const duelTools: DuelTools = {
  player,
  prepareCover: (url) => (url ? Image.prefetch(url, "memory-disk") : Promise.resolve()),
  findPreview: previewFromDeezer,
  showError: say,
};
