import { phrase, type Phrase } from "./i18n";
import type { Motif, Palette } from "./pixel-avatar";

/** What the patterns and the colours of a drawing are called, where one chooses them. */
export const MOTIFS: Record<Motif, Phrase> = {
  fade: phrase("fade"),
  twist: phrase("twist"),
  rings: phrase("rings"),
  arcs: phrase("arcs"),
  waves: phrase("waves"),
  ridges: phrase("ridges"),
  swirl: phrase("swirl"),
  vortex: phrase("vortex"),
  diamond: phrase("diamond // a shape"),
  flower: phrase("flower"),
};

export const COLOURINGS: Record<Palette, Phrase> = {
  cherry: phrase("cherry"),
  ember: phrase("ember"),
  retro: phrase("retro"),
  coral: phrase("coral"),
  gold: phrase("gold // a colour"),
  lemon: phrase("lemon"),
  lime: phrase("lime"),
  emerald: phrase("emerald"),
  mint: phrase("mint"),
  lagoon: phrase("lagoon"),
  ice: phrase("ice"),
  ocean: phrase("ocean"),
  violet: phrase("violet"),
  candy: phrase("candy"),
  orchid: phrase("orchid"),
  rose: phrase("rose"),
  peach: phrase("peach"),
  mono: phrase("mono"),
  volcano: phrase("volcano"),
  sunset: phrase("sunset"),
  sorbet: phrase("sorbet"),
  forest: phrase("forest"),
  aurora: phrase("aurora"),
  reef: phrase("reef"),
  dusk: phrase("dusk"),
  neon: phrase("neon"),
  berry: phrase("berry"),
};
