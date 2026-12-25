/** The skins of the eyes by name, apart from their drawings (`shared/src/eyes`), which load only for whoever sees one. */
export const EYES = {
  eyes: "Classic",
  "eyes-print": "Gig poster",
  "eyes-lava": "Lava lamp",
  "eyes-night": "Constellation",
  "eyes-pixels": "8-bit",
  "eyes-vinyl": "Black vinyl",
  "eyes-prism": "Prism",
} as const;
export type EyesName = keyof typeof EYES;
/** The skins that have a drawing of their own. */
export type DrawnEyes = Exclude<EyesName, "eyes">;

export const areEyes = (name: string): name is EyesName => Object.hasOwn(EYES, name);
/** The one chosen; the classic one for someone who never chose, or if this version of the app does not know it. */
export const eyesOf = (name: string | null | undefined): EyesName => (name && areEyes(name) ? name : "eyes");
