import type { EyeSkin } from "@/lib/eyes/draw";
import { lava } from "@/lib/eyes/lava";
import type { DrawnEyes } from "@/lib/eyes/names";
import { night } from "@/lib/eyes/night";
import { pixels } from "@/lib/eyes/pixels";
import { prism } from "@/lib/eyes/prism";
import { print } from "@/lib/eyes/print";
import { vinyl } from "@/lib/eyes/vinyl";

/** The drawings of the large eyes. What earns each one: `backend/app/core/skins.py`. */
export const EYE_SKINS: Record<DrawnEyes, EyeSkin> = {
  "eyes-print": print,
  "eyes-lava": lava,
  "eyes-night": night,
  "eyes-pixels": pixels,
  "eyes-vinyl": vinyl,
  "eyes-prism": prism,
};
