/**
 * The skins of the records: each one draws gold, platinum and diamond its own way. How each is earned is the business of
 * the server (`backend/app/core/skins.py`), which knows them by the names used here.
 */
import type { Playlist, RecordName } from "../api";
import { phrase, t, type Phrase } from "../i18n";
import * as arcana from "./arcana";
import * as charms from "./charms";
import { grain, RAMPS, type Draw, type Ramp } from "./draw";
import { MOTIONS, type MotionName } from "./motions";
import * as pixel from "./pixel";
import { played, type Scenes } from "./scene";
import * as smooth from "./smooth";

/** Something it does when someone comes near. */
export interface Act {
  motion: MotionName;
  /** What its parts do meanwhile. */
  scene?: Scenes;
  /** What is only there meanwhile, behind the rest. */
  behind?: (metal: Ramp) => string;
  /** The same, in front of the rest. */
  front?: (metal: Ramp, tier: 0 | 1 | 2) => string;
  /** How far it then goes past each side, as a part of its size. */
  room?: number;
  /** A diamond does not shine meanwhile. */
  calm?: true;
}
interface Skin extends Act {
  title: Phrase;
  /** Without one, it is the record of `RecordDisc`, drawn by the style sheet. */
  draw?: Draw;
  /** What it does this time, instead of always the same. `chance`: from 0 to 1. `inARow`: how many times it has just moved, this one included. Then which one it is, for a skin that gives each its own. */
  acts?: (chance: number, inARow: number, ranking: number, tier: 0 | 1 | 2) => Act;
  /** Those that start together each do their own. */
  apart?: true;
  /** The parts of the diamond one that flash when it moves, each as a white shape. */
  lights?: () => string[];
  /** Each ranking has its own. */
  unique?: true;
  /** It takes the colour of the cover. */
  tinted?: true;
}

const OWL_TURNS: Act = { motion: "swivel", scene: pixel.owlScene };
const OWL_SPREADS: Act = { motion: "spread", scene: pixel.owlSpread, behind: pixel.owlWings, room: pixel.owlRoom };
const [GHOST_FLOATS, GHOST_SCARES] = [false, true].map((scares): Act => ({ motion: "float", scene: pixel.ghostScene, front: pixel.ghostFlipBook(scares), room: pixel.ghostRoom })) as [Act, Act];
/** To the left or to the right, then it scares or not. */
const GHOST_VANISHES = ([-1, 1] as const).flatMap((side) => [true, false].map((scares): Act => ({ motion: "vanish", scene: pixel.ghostVanish(side, scares), behind: pixel.ghostFading, front: pixel.ghostMouth, room: pixel.ghostVanishRoom, calm: true })));
/** It vanishes one time in four. Floating, it scares one time in three; coming back, two times in three. */
const ghostActs = (chance: number) => {
  if (chance >= 1 / 4) return chance < 1 / 2 ? GHOST_SCARES : GHOST_FLOATS;
  const [side, scares] = [chance < 1 / 8 ? 0 : 1, (chance * 8) % 1 < 2 / 3];
  return GHOST_VANISHES[side * 2 + (scares ? 0 : 1)]!;
};
/** Calm: the diamond would grow as it shines, and a robot of pixels does not swell. */
const CODER_THINKS: Act = { motion: "compute", scene: pixel.coderScene, calm: true };
const CODER_CRASHES: Act = { motion: "crash", scene: pixel.coderCrash, front: pixel.coderScreens, calm: true };
const CAT_PURRS: Act = { motion: "purr", scene: charms.catScene };
const CAT_SLEEPS: Act = { motion: "doze", scene: charms.catNap, calm: true };
/** Strokes in a row before it has had enough. */
const PATIENCE = 3;
export const SKINS = {
  classic: { title: phrase("Classic"), motion: "turn" },
  doughnut: { title: phrase("Doughnut"), motion: "munch", draw: charms.doughnut, scene: charms.doughnutScene },
  neon: { title: phrase("Neon"), motion: "flicker", draw: smooth.neon },
  coin: { title: phrase("One of a kind"), motion: "flip", draw: pixel.coin, unique: true },
  cassette: { title: phrase("Mixtape"), motion: "bop", draw: pixel.cassette, scene: pixel.cassetteScene },
  ticket: { title: phrase("Front row"), motion: "tear", draw: smooth.ticket, scene: smooth.ticketScene },
  heart: { title: phrase("Extra life"), motion: "beat", draw: pixel.heart },
  cherries: { title: phrase("Cherries"), motion: "dangle", draw: charms.cherries, scene: charms.cherriesScene },
  jellyfish: { title: phrase("Jellyfish"), motion: "swim", draw: charms.jellyfish, scene: charms.jellyfishScene },
  flame: { title: phrase("On fire"), motion: "burn", draw: charms.flame, scene: charms.flameScene },
  cat: { title: phrase("Purring record"), ...CAT_PURRS, draw: charms.cat, acts: (_, inARow) => (inARow > PATIENCE ? CAT_SLEEPS : CAT_PURRS) },
  turntable: { title: phrase("Turntable"), motion: "play", draw: smooth.turntable, scene: smooth.turntableScene },
  dahlia: { title: phrase("Dahlia"), motion: "blossom", draw: smooth.dahlia, scene: smooth.dahliaScene },
  glass: { title: phrase("Rose window"), motion: "weave", draw: smooth.glass, scene: smooth.glassScene },
  ghost: { title: phrase("Little ghost"), ...GHOST_FLOATS, draw: pixel.ghost, acts: ghostActs },
  bauhaus: { title: phrase("Bauhaus"), motion: "arrange", draw: smooth.bauhaus, scene: smooth.bauhausScene },
  coder: { title: phrase("Pair programmer"), ...CODER_THINKS, draw: pixel.coder, acts: (chance) => (chance < 1 / 20 ? CODER_CRASHES : CODER_THINKS) },
  summer: { title: phrase("Summer hit"), motion: "play", draw: charms.summer, scene: charms.summerScene },
  globe: { title: phrase("Snow globe"), motion: "snowfall", draw: charms.globe, scene: charms.globeScene, tinted: true },
  pick: { title: phrase("Guitar pick"), motion: "strum", draw: charms.pick, scene: charms.pickScene },
  disco: { title: phrase("Disco ball"), motion: "swing", draw: smooth.disco, lights: smooth.discoLights },
  gem: { title: phrase("Cut stone"), motion: "shine", draw: smooth.gem, lights: smooth.gemLights },
  origami: { title: phrase("Paper crane"), motion: "fly", draw: smooth.origami, scene: smooth.origamiScene },
  owl: { title: phrase("Night owl"), ...OWL_SPREADS, draw: pixel.owl, acts: (chance) => (chance < 1 / 3 ? OWL_TURNS : OWL_SPREADS) },
  wave: { title: phrase("Sound wave"), motion: "listen", draw: smooth.wave, scene: smooth.waveScene },
  foil: { title: phrase("Foil sticker"), motion: "gleam", draw: charms.foil, scene: charms.foilScene },
  tarot: { title: phrase("The arcana"), motion: "reveal", draw: arcana.tarot, acts: (chance, _, ranking, tier) => ({ motion: "reveal", ...arcana.drawFrom(chance, ranking, tier) }), unique: true, apart: true },
  crown: { title: phrase("Crown"), motion: "toss", draw: pixel.crown },
  cup: { title: phrase("Someone's home"), motion: "hide", draw: smooth.cup, scene: smooth.cupScene },
  holo: { title: phrase("Holographic"), motion: "rainbow", draw: smooth.holo, scene: smooth.holoScene },
  saturn: { title: phrase("Saturn"), motion: "orbit", draw: smooth.saturn, scene: smooth.saturnScene },
  rosette: { title: phrase("Banknote"), motion: "weave", draw: smooth.rosette, scene: smooth.rosetteScene },
  endless: { title: phrase("Endless groove"), motion: "follow", draw: charms.endless, scene: charms.endlessScene },
  eclipse: { title: phrase("Eclipse"), motion: "pass", draw: smooth.eclipse, scene: smooth.eclipseScene },
  look: { title: phrase("The look"), motion: "stare", draw: smooth.look, scene: smooth.lookScene, acts: smooth.lookActs },
} satisfies Record<string, Skin>;
export type SkinName = keyof typeof SKINS;

export const skinNamed = (name: SkinName): Skin => SKINS[name];
export const isKnown = (name: string): name is SkinName => Object.hasOwn(SKINS, name);
/** The one chosen; the first one for someone who never chose, or if this version of the app does not know it. */
export const skinOf = (name: string | null | undefined): SkinName => (name && isKnown(name) ? name : "classic");

/** Worn instead of a skin, it gives each record its own, which the server chose (`one_of_each` in `backend/app/core/skins.py`). */
export const ONE_OF_EACH = "mixed";
const ONE_OF_EACH_TITLE = phrase("One of each");
export type Worn = SkinName | typeof ONE_OF_EACH;
export const wornOf = (name: string | null | undefined): Worn => (name === ONE_OF_EACH ? name : skinOf(name));
export const titleOfWorn = (worn: Worn) => t(worn === ONE_OF_EACH ? ONE_OF_EACH_TITLE : SKINS[worn].title);
/** For one record, the choice of no skin of its own. */
export const titleOfNone = (worn: string | null | undefined) => (worn === ONE_OF_EACH ? titleOfWorn(worn) : t("Like the others"));
export type Dressed = Partial<Pick<Playlist, "record_skin" | "mixed_skin">>;
/** What a record looks like: the skin chosen for it alone, or else what its owner wears. */
export const dressOf = ({ record_skin, mixed_skin }: Dressed, worn: string | null | undefined): SkinName => skinOf(record_skin ?? (worn === ONE_OF_EACH ? mixed_skin : worn));
/** Some of the skins found, all different if there are enough, to show what "One of each" gives: the last ones first, which are the hardest to find. */
export function someOf(found: readonly string[], count: number): SkinName[] {
  const known = found.filter(isKnown).reverse();
  return Array.from({ length: count }, (_, i) => known[i % known.length] ?? "classic");
}

const TIERS = { gold: 0, platinum: 1, diamond: 2 } as const;
const drawn = new Map<string, string>();
/** A whole picture. `room`: how far the drawing goes past each side, as a part of its size. */
export const svgOf = (drawing: string, room = 0) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[-room, -room, 1 + 2 * room, 1 + 2 * room].map((part) => part * 96).join(" ")}">${drawing}</svg>`;
const address = (drawing: string, room = 0) => `data:image/svg+xml,${encodeURIComponent(svgOf(drawing, room))}`;

/** A trophy at rest, to put in a picture. Without one, the skin is the record drawn by each app. */
export function trophyDrawing(name: SkinName, record: RecordName, ranking = 0, tint?: number): string | undefined {
  const { draw, unique, tinted } = skinNamed(name);
  return draw?.(RAMPS[record], TIERS[record], unique ? ranking : 0, tinted ? tint : undefined);
}

/** The same with what its scene needs, and that scene. */
export function trophyStage(name: SkinName, record: RecordName, ranking = 0, { scene, motion, behind, front, room }: Act = skinNamed(name), tint?: number) {
  const { draw, unique } = skinNamed(name);
  if (!draw || !scene) return undefined;
  const tier = TIERS[record];
  return {
    drawing: `${behind?.(RAMPS[record]) ?? ""}${draw(RAMPS[record], tier, unique ? ranking : 0, tint)}${front?.(RAMPS[record], tier) ?? ""}`,
    scene: typeof scene === "function" ? scene(tier) : scene,
    ms: MOTIONS[motion].ms,
    room,
  };
}

/**
 * The address of a trophy, for an image: drawn once, however many covers show it, and apart from the page, where the names
 * its gradients give themselves would clash.
 */
export function trophyUrl(name: SkinName, record: RecordName, ranking = 0, tint?: number): string | undefined {
  const { draw, unique, tinted } = skinNamed(name);
  if (!draw) return undefined;
  const key = `${name}.${record}.${unique ? ranking : 0}.${tinted ? tint : undefined}`;
  let url = drawn.get(key);
  if (!url) drawn.set(key, (url = address(trophyDrawing(name, record, ranking, tint)!)));
  return url;
}

/** Those that start within this many ms of each other do the same: side by side, or as the pointer runs over many covers. */
const TOGETHER = 400;
/** Starting again this soon, in ms, it has been moved several times in a row. */
const SOON = 5000;
const lastActs = new Map<SkinName, { at: number; act: Act; inARow: number }>();
/** What a trophy does this time, to ask only when it is about to. */
export function nextAct(name: SkinName, { record = "gold", ranking = 0, now = performance.now() }: { record?: RecordName; ranking?: number; now?: number } = {}): Act {
  const skin: Skin = skinNamed(name);
  if (!skin.acts) return skin;
  if (skin.apart) return skin.acts(Math.random(), 1, ranking, TIERS[record]);
  const last = lastActs.get(name);
  const together = last !== undefined && now - last.at < TOGETHER;
  const inARow = last === undefined || now - last.at > SOON ? 1 : last.inARow + (together ? 0 : 1);
  const act = together ? last.act : skin.acts(Math.random(), inARow, ranking, TIERS[record]);
  lastActs.set(name, { at: now, act, inARow });
  return act;
}

let times = 0;
/**
 * The same trophy playing its scene once, from the moment the image is loaded. A new address each time: an image already seen
 * would be at the end of its scene.
 */
export function trophyScene(name: SkinName, record: RecordName, ranking = 0, act?: Act, tint?: number): string | undefined {
  const stage = trophyStage(name, record, ranking, act, tint);
  return stage && address(`${stage.drawing}${played(stage.scene, stage.ms)}<!--${times++}-->`, stage.room);
}

/** Few of them at a time, as when one turns a stone in the light. */
const FLASHES = 4;
/** The facets of a diamond trophy that catch the light together, as drawings to lay over it. */
export function facetsOf(name: SkinName): string[] {
  const all = skinNamed(name).lights?.();
  return all ? Array.from({ length: FLASHES }, (_, group) => all.filter((_light, i) => Math.floor(grain(i + 1, 7) * 6) === group).join("")) : [];
}

const flashing = new Map<SkinName, string[]>();
/** The same as images. */
export function trophyFacets(name: SkinName): string[] {
  let urls = flashing.get(name);
  if (!urls) {
    urls = facetsOf(name).map((drawing) => address(drawing));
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
