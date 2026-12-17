/**
 * The skins of the records: each one draws gold, platinum and diamond its own way. How each is earned is the business of
 * the server (`backend/app/core/skins.py`), which knows them by the names used here.
 */
import type { RecordName } from "@/lib/api";
import * as charms from "@/lib/trophies/charms";
import { grain, RAMPS, type Draw } from "@/lib/trophies/draw";
import { MOTIONS, type MotionName } from "@/lib/trophies/motions";
import * as pixel from "@/lib/trophies/pixel";
import { sceneStyle, type Scene } from "@/lib/trophies/scene";
import * as smooth from "@/lib/trophies/smooth";

interface Skin {
  title: string;
  /** Without one, it is the record of `RecordDisc`, drawn by the style sheet. */
  draw?: Draw;
  /** What it does when someone comes near. */
  motion: MotionName;
  /** What its parts do meanwhile. */
  scene?: Scene;
  /** The parts of the diamond one that flash when it moves, each as a white shape. */
  lights?: () => string[];
  /** Each ranking has its own. */
  unique?: true;
}

export const SKINS = {
  classic: { title: "Classic", motion: "turn" },
  doughnut: { title: "Doughnut", motion: "munch", draw: charms.doughnut, scene: charms.doughnutScene },
  neon: { title: "Neon", motion: "flicker", draw: smooth.neon },
  coin: { title: "One of a kind", motion: "flip", draw: pixel.coin, unique: true },
  cassette: { title: "Mixtape", motion: "bop", draw: pixel.cassette },
  ticket: { title: "Front row", motion: "shake", draw: smooth.ticket },
  heart: { title: "Extra life", motion: "beat", draw: pixel.heart },
  cherries: { title: "Cherries", motion: "clack", draw: charms.cherries, scene: charms.cherriesScene },
  jellyfish: { title: "Jellyfish", motion: "swim", draw: charms.jellyfish, scene: charms.jellyfishScene },
  flame: { title: "On fire", motion: "burn", draw: charms.flame, scene: charms.flameScene },
  cat: { title: "Purring record", motion: "purr", draw: charms.cat, scene: charms.catScene },
  turntable: { title: "Turntable", motion: "bop", draw: smooth.turntable },
  dahlia: { title: "Dahlia", motion: "bloom", draw: smooth.dahlia },
  glass: { title: "Rose window", motion: "turn", draw: smooth.glass },
  ghost: { title: "Little ghost", motion: "float", draw: pixel.ghost },
  bauhaus: { title: "Bauhaus", motion: "quarters", draw: smooth.bauhaus },
  headphones: { title: "On repeat", motion: "groove", draw: charms.headphones, scene: charms.headphonesScene },
  globe: { title: "Snow globe", motion: "snowfall", draw: charms.globe, scene: charms.globeScene },
  pick: { title: "Guitar pick", motion: "strum", draw: charms.pick, scene: charms.pickScene },
  disco: { title: "Disco ball", motion: "swing", draw: smooth.disco, lights: smooth.discoLights },
  gem: { title: "Cut stone", motion: "shine", draw: smooth.gem, lights: smooth.gemLights },
  origami: { title: "Paper crane", motion: "fly", draw: smooth.origami },
  owl: { title: "Night owl", motion: "wonder", draw: pixel.owl },
  wave: { title: "Sound wave", motion: "beat", draw: smooth.wave },
  foil: { title: "Foil sticker", motion: "gleam", draw: charms.foil, scene: charms.foilScene },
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
const address = (drawing: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${drawing}</svg>`)}`;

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
    drawn.set(key, (url = address(draw(RAMPS[record], TIERS[record], seed))));
  }
  return url;
}

let played = 0;
/**
 * The same trophy playing its scene once, from the moment the image is loaded. A new address each time: an image already seen
 * would be at the end of its scene.
 */
export function trophyScene(name: SkinName, record: RecordName, ranking = 0): string | undefined {
  const { draw, scene, motion, unique } = skinNamed(name);
  if (!draw || !scene) return undefined;
  return address(`${sceneStyle(scene, MOTIONS[motion].ms)}${draw(RAMPS[record], TIERS[record], unique ? ranking : 0)}<!--${played++}-->`);
}

/** Few of them at a time, as when one turns a stone in the light. */
const FLASHES = 4;
const flashing = new Map<SkinName, string[]>();
/** The facets of a diamond trophy that catch the light together, as images to lay over it. */
export function trophyFacets(name: SkinName): string[] {
  const { lights } = skinNamed(name);
  if (!lights) return [];
  let urls = flashing.get(name);
  if (!urls) {
    const all = lights();
    urls = Array.from({ length: FLASHES }, (_, group) => address(all.filter((_light, i) => Math.floor(grain(i + 1, 7) * 6) === group).join("")));
    flashing.set(name, urls);
  }
  return urls;
}

/** Where the skin worn hangs in each run of eight records: more than any other, and spread over the wall. */
const RUN = 8;
const WORN_AT = [0, 3, 6];
/** Between two trophies of another skin, if enough were found. */
const APART = 5;
/**
 * A skin for each record of the wall, among those found. The one worn comes back most often, from the first record on.
 * The others keep theirs: a skin just found takes the place of a few, and does not shuffle the wall.
 */
export function wallSkins(rankings: number[], worn: SkinName, found: SkinName[]): SkinName[] {
  const order = Object.keys(SKINS);
  const others = found.filter((name) => name !== worn);
  const recent: SkinName[] = [];
  return rankings.map((ranking, i) => {
    // A single other skin would take all the other places: the two then swap theirs.
    const isWorn = others.length === 1 ? !WORN_AT.includes((i + RUN - 1) % RUN) : WORN_AT.includes(i % RUN);
    if (others.length === 0 || isWorn) return worn;
    const liking = (name: SkinName) => grain(ranking, order.indexOf(name) + 1);
    const near = others.length > 1 ? recent.slice(-Math.min(APART, others.length - 1)) : [];
    const name = others.filter((other) => !near.includes(other)).reduce((best, other) => (liking(other) > liking(best) ? other : best));
    recent.push(name);
    return name;
  });
}
