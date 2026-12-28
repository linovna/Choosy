import { phrase, t } from "../i18n";

/** The skins of the eyes by name, apart from their drawings (`shared/src/eyes`), which load only for whoever sees one. */
export const EYES = {
  eyes: phrase("Classic"),
  "eyes-print": phrase("Gig poster"),
  "eyes-lava": phrase("Lava lamp"),
  "eyes-night": phrase("Constellation"),
  "eyes-pixels": phrase("8-bit"),
  "eyes-vinyl": phrase("Black vinyl"),
  "eyes-prism": phrase("Prism"),
};
export type EyesName = keyof typeof EYES;
/** The skins that have a drawing of their own. */
export type DrawnEyes = Exclude<EyesName, "eyes">;

export const titleOfEyes = (name: EyesName) => t(EYES[name]);
export const areEyes = (name: string): name is EyesName => Object.hasOwn(EYES, name);
/** The one chosen; the classic one for someone who never chose, or if this version of the app does not know it. */
export const eyesOf = (name: string | null | undefined): EyesName => (name && areEyes(name) ? name : "eyes");
