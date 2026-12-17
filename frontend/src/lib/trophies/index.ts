/**
 * The skins of the records: each one draws gold, platinum and diamond its own way. How each is earned is the business of
 * the server (`backend/app/core/skins.py`), which knows them by the names used here.
 */
import type { RecordName } from "@/lib/api";
import { RAMPS, type Draw } from "@/lib/trophies/draw";
import type { MotionName } from "@/lib/trophies/motions";
import * as pixel from "@/lib/trophies/pixel";
import * as smooth from "@/lib/trophies/smooth";

interface Skin {
  title: string;
  /** Without one, it is the record of `RecordDisc`, drawn by the style sheet. */
  draw?: Draw;
  /** What it does when someone comes near. */
  motion: MotionName;
  /** Each ranking has its own. */
  unique?: true;
}

export const SKINS = {
  classic: { title: "Classic", motion: "turn" },
  paper: { title: "Cut paper", motion: "turn", draw: smooth.paper },
  neon: { title: "Neon", motion: "flicker", draw: smooth.neon },
  coin: { title: "One of a kind", motion: "flip", draw: pixel.coin, unique: true },
  cassette: { title: "Mixtape", motion: "bop", draw: pixel.cassette },
  ticket: { title: "Front row", motion: "shake", draw: smooth.ticket },
  heart: { title: "Extra life", motion: "beat", draw: pixel.heart },
  butterfly: { title: "Butterfly", motion: "flutter", draw: pixel.butterfly },
  cat: { title: "Purring record", motion: "wonder", draw: smooth.cat },
  turntable: { title: "Turntable", motion: "bop", draw: smooth.turntable },
  dahlia: { title: "Dahlia", motion: "bloom", draw: smooth.dahlia },
  glass: { title: "Rose window", motion: "turn", draw: smooth.glass },
  ghost: { title: "Little ghost", motion: "float", draw: pixel.ghost },
  bauhaus: { title: "Bauhaus", motion: "quarters", draw: smooth.bauhaus },
  patch: { title: "Jacket patch", motion: "stamp", draw: smooth.patch },
  disco: { title: "Disco ball", motion: "swing", draw: smooth.disco },
  gem: { title: "Cut stone", motion: "shine", draw: smooth.gem },
  origami: { title: "Paper crane", motion: "fly", draw: smooth.origami },
  owl: { title: "Night owl", motion: "wonder", draw: pixel.owl },
  wave: { title: "Sound wave", motion: "beat", draw: smooth.wave },
  seal: { title: "Wax seal", motion: "stamp", draw: smooth.seal },
  tarot: { title: "The arcana", motion: "flip", draw: smooth.tarot },
  crown: { title: "Crown", motion: "toss", draw: pixel.crown },
  cup: { title: "Someone's home", motion: "hop", draw: smooth.cup },
  holo: { title: "Holographic", motion: "rainbow", draw: smooth.holo },
  saturn: { title: "Saturn", motion: "rock", draw: smooth.saturn },
  rosette: { title: "Banknote", motion: "turn", draw: smooth.rosette },
  chrome: { title: "Liquid chrome", motion: "turn", draw: smooth.chrome },
  eclipse: { title: "Eclipse", motion: "shine", draw: smooth.eclipse },
  look: { title: "The look", motion: "blink", draw: smooth.look },
} satisfies Record<string, Skin>;
export type SkinName = keyof typeof SKINS;

export const skinNamed = (name: SkinName): Skin => SKINS[name];
export const isKnown = (name: string): name is SkinName => Object.hasOwn(SKINS, name);
/** The one chosen; the first one for someone who never chose, or if this version of the app does not know it. */
export const skinOf = (name: string | null | undefined): SkinName => (name && isKnown(name) ? name : "classic");

const TIERS = { gold: 0, platinum: 1, diamond: 2 } as const;
const drawn = new Map<string, string>();

/**
 * The address of a trophy, for an image: drawn once, however many covers show it, and apart from the page, where the names
 * its gradients give themselves would clash.
 */
export function trophyUrl(name: SkinName, record: RecordName, ranking = 0): string | undefined {
  const { draw, unique } = skinNamed(name);
  if (!draw) return undefined;
  const seed = unique ? ranking : 0;
  const key = `${name}.${record}.${seed}`;
  let url = drawn.get(key);
  if (!url) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${draw(RAMPS[record], TIERS[record], seed)}</svg>`;
    drawn.set(key, (url = `data:image/svg+xml,${encodeURIComponent(svg)}`));
  }
  return url;
}
