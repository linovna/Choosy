/**
 * The skins of the records: each one draws gold, platinum and diamond its own way. How each is earned is the business of
 * the server (`backend/app/core/skins.py`), which knows them by the names used here.
 */
import type { RecordName } from "@/lib/api";
import { RAMPS, type Draw } from "@/lib/trophies/draw";
import * as pixel from "@/lib/trophies/pixel";
import * as smooth from "@/lib/trophies/smooth";

interface Skin {
  title: string;
  /** Without one, it is the record of `RecordDisc`, drawn by the style sheet. */
  draw?: Draw;
  /** Round enough to turn like a record. */
  spins?: true;
  /** Each ranking has its own. */
  unique?: true;
}

export const SKINS = {
  classic: { title: "Classic", spins: true },
  paper: { title: "Cut paper", draw: smooth.paper, spins: true },
  neon: { title: "Neon", draw: smooth.neon, spins: true },
  coin: { title: "One of a kind", draw: pixel.coin, unique: true },
  cassette: { title: "Mixtape", draw: pixel.cassette },
  ticket: { title: "Front row", draw: smooth.ticket },
  heart: { title: "Extra life", draw: pixel.heart },
  butterfly: { title: "Butterfly", draw: pixel.butterfly },
  cat: { title: "Purring record", draw: smooth.cat },
  turntable: { title: "Turntable", draw: smooth.turntable },
  dahlia: { title: "Dahlia", draw: smooth.dahlia, spins: true },
  glass: { title: "Rose window", draw: smooth.glass, spins: true },
  ghost: { title: "Little ghost", draw: pixel.ghost },
  bauhaus: { title: "Bauhaus", draw: smooth.bauhaus },
  patch: { title: "Jacket patch", draw: smooth.patch },
  disco: { title: "Disco ball", draw: smooth.disco },
  gem: { title: "Cut stone", draw: smooth.gem, spins: true },
  origami: { title: "Paper crane", draw: smooth.origami },
  owl: { title: "Night owl", draw: pixel.owl },
  wave: { title: "Sound wave", draw: smooth.wave, spins: true },
  seal: { title: "Wax seal", draw: smooth.seal },
  tarot: { title: "The arcana", draw: smooth.tarot },
  crown: { title: "Crown", draw: pixel.crown },
  cup: { title: "Someone's home", draw: smooth.cup },
  holo: { title: "Holographic", draw: smooth.holo },
  saturn: { title: "Saturn", draw: smooth.saturn },
  rosette: { title: "Banknote", draw: smooth.rosette, spins: true },
  chrome: { title: "Liquid chrome", draw: smooth.chrome, spins: true },
  eclipse: { title: "Eclipse", draw: smooth.eclipse },
  look: { title: "The look", draw: smooth.look },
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
