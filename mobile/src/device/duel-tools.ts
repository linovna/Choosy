import type { DuelTools } from "@choosy/shared/use-duel";
import { previewFromDeezer } from "@/device/deezer-preview";
import { player } from "@/device/player";
import { coverImage } from "@/duel/covers";
import { say } from "@/design/message";

/** What the duels ask to the phone. */
export const duelTools: DuelTools = {
  player,
  prepareCover: (url) => (url ? coverImage(url) : Promise.resolve()),
  findPreview: previewFromDeezer,
  showError: say,
};
