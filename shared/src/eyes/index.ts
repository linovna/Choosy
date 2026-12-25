import type { EyeSkin } from "./draw";
import { lava } from "./lava";
import type { DrawnEyes } from "./names";
import { night } from "./night";
import { pixels } from "./pixels";
import { prism } from "./prism";
import { print } from "./print";
import { vinyl } from "./vinyl";

/** The drawings of the eyes. What earns each one: `backend/app/core/skins.py`. */
export const EYE_SKINS: Record<DrawnEyes, EyeSkin> = {
  "eyes-print": print,
  "eyes-lava": lava,
  "eyes-night": night,
  "eyes-pixels": pixels,
  "eyes-vinyl": vinyl,
  "eyes-prism": prism,
};
