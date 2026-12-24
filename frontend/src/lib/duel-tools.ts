import type { DuelTools } from "@choosy/shared/use-duel";
import { toast } from "sonner";
import { blurCover } from "@/lib/cover-blur";
import { previewFromDeezer } from "@/lib/deezer-preview";
import { player } from "@/lib/player";

function preloadImage(url: string | null) {
  if (!url) return Promise.resolve();
  const image = new Image();
  image.src = url;
  return image.decode?.().catch(() => undefined) ?? Promise.resolve();
}

/** What the duels ask to the browser. */
export const duelTools: DuelTools = {
  player,
  prepareCover: (url) => Promise.all([preloadImage(url), blurCover(url)]),
  findPreview: previewFromDeezer,
  showError: (message) => toast.error(message),
};
