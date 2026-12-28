import { phrase, type Phrase } from "./i18n";
import type { Motif, Palette } from "./pixel-avatar";

/** What the patterns and the colours of a drawing are called, where one chooses them. */
export const MOTIFS: Record<Motif, Phrase> = {
  fade: phrase("fade"),
  orb: phrase("orb"),
  rings: phrase("rings"),
  waves: phrase("waves"),
  swirl: phrase("swirl"),
  diamond: phrase("diamond // a shape"),
  clouds: phrase("clouds"),
  flower: phrase("flower"),
};

export const COLOURINGS: Record<Palette, Phrase> = {
  emerald: phrase("emerald"),
  violet: phrase("violet"),
  ocean: phrase("ocean"),
  ember: phrase("ember"),
  gold: phrase("gold // a colour"),
  rose: phrase("rose"),
  lime: phrase("lime"),
  mono: phrase("mono"),
  sunset: phrase("sunset"),
  aurora: phrase("aurora"),
  candy: phrase("candy"),
  lagoon: phrase("lagoon"),
};
