/**
 * Avatars drawn from a few words: "waves.emerald.42" is a motif, its colours and a number that places it. Only that is
 * stored. A motif is a smooth shade over the circle; it becomes pixel art once each pixel has to take one colour or
 * another, by ordered dithering, as the first computers did.
 */

/** Pixels on a side: a whole number of screen pixels in the sizes of the app. */
export const SIDE = 24;

/** From the darkest to the brightest. */
export const PALETTES = {
  emerald: ["#006b3a", "#00e599"],
  violet: ["#43149a", "#c78bff"],
  ocean: ["#0b2f9c", "#3ccbff"],
  ember: ["#8a1226", "#ff7043"],
  gold: ["#8a4b00", "#ffd84d"],
  rose: ["#8f1159", "#ff9ccb"],
  lime: ["#2f6400", "#c9f53a"],
  mono: ["#3d3a44", "#f4f2f7"],
  sunset: ["#5a1aa6", "#ff4d6d", "#ffc857"],
  aurora: ["#12306e", "#12b5a6", "#d4ff70"],
  candy: ["#3653ff", "#ff7ad9"],
  lagoon: ["#5b2be0", "#22e0c8"],
} as const;

type Random = () => number;
/** The shade at a point of the circle, whose edge is at 1 from the centre. Any scale: it is stretched afterwards. */
type Shade = (x: number, y: number) => number;

const TURN = 2 * Math.PI;

/** Up and down in straight lines, where a sine would leave little between the two colours. */
const ripple = (angle: number) => Math.asin(Math.sin(angle));

/** Each one is drawn again with other numbers for each avatar. */
export const MOTIFS = {
  /** From one side to the other. */
  fade: (random) => {
    const angle = random() * TURN;
    return (x, y) => x * Math.cos(angle) + y * Math.sin(angle);
  },
  /** A light, off-centre. */
  orb: (random) => {
    const angle = random() * TURN;
    const [cx, cy] = [0.45 * Math.cos(angle), 0.45 * Math.sin(angle)];
    return (x, y) => -Math.hypot(x - cx, y - cy);
  },
  rings: (random) => {
    const angle = random() * TURN;
    const far = random() * 0.7;
    const [cx, cy, phase] = [far * Math.cos(angle), far * Math.sin(angle), random() * TURN];
    return (x, y) => ripple(Math.hypot(x - cx, y - cy) * 6.5 + phase);
  },
  waves: (random) => {
    const angle = random() * TURN;
    const [cos, sin, phase, bend] = [Math.cos(angle), Math.sin(angle), random() * TURN, 0.2 + random() * 0.15];
    return (x, y) => {
      const [along, across] = [x * cos + y * sin, y * cos - x * sin];
      return ripple((across + bend * Math.sin(along * 4 + phase)) * 5 + phase);
    };
  },
  swirl: (random) => {
    const [phase, way, arms] = [random() * TURN, random() < 0.5 ? -1 : 1, random() < 0.5 ? 1 : 2];
    return (x, y) => ripple(arms * Math.atan2(y, x) * way + Math.hypot(x, y) * 4 + phase);
  },
  diamond: (random) => {
    const [cx, cy, phase] = [random() - 0.5, random() - 0.5, random() * TURN];
    return (x, y) => ripple((Math.abs(x - cx) + Math.abs(y - cy)) * 4.2 + phase);
  },
  /** Soft hills, as seen from above. */
  clouds: (random) => {
    const hills = Array.from({ length: 3 }, () => {
      const [angle, size, phase] = [random() * TURN, 2 + random() * 2, random() * TURN];
      return [size * Math.cos(angle), size * Math.sin(angle), phase] as const;
    });
    return (x, y) => hills.reduce((sum, [a, b, phase]) => sum + Math.sin(a * x + b * y + phase), 0);
  },
  /** Petals around the middle. */
  flower: (random) => {
    const [petals, turn, phase] = [3 + Math.floor(random() * 4), random() * TURN, random() * TURN];
    return (x, y) => ripple(Math.hypot(x, y) * 4 + Math.cos(petals * Math.atan2(y, x) + turn) * 0.9 + phase);
  },
} satisfies Record<string, (random: Random) => Shade>;

export type Motif = keyof typeof MOTIFS;
export type Palette = keyof typeof PALETTES;
export interface Design {
  motif: Motif;
  palette: Palette;
  seed: number;
}

export const MOTIF_NAMES = Object.keys(MOTIFS) as Motif[];
export const PALETTE_NAMES = Object.keys(PALETTES) as Palette[];
const SEEDS = 10_000;

/** Mulberry32: the same numbers everywhere for the same seed. */
export function randomFrom(seed: number): Random {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const pick = <T>(items: readonly T[], random: Random) => items[Math.floor(random() * items.length)]!;

export const randomDesign = (random: Random = Math.random): Design => ({
  motif: pick(MOTIF_NAMES, random),
  palette: pick(PALETTE_NAMES, random),
  seed: Math.floor(random() * SEEDS),
});

export const writeDesign = ({ motif, palette, seed }: Design) => `${motif}.${palette}.${seed}`;

/** The avatar someone chose; otherwise their own, which never changes. */
export function designOf({ user_id, avatar_design }: { user_id: number; avatar_design: string | null }): Design {
  const [motif = "", palette = "", seed] = avatar_design?.split(".") ?? [];
  if (Object.hasOwn(MOTIFS, motif) && Object.hasOwn(PALETTES, palette)) return { motif: motif as Motif, palette: palette as Palette, seed: Number(seed) };
  return randomDesign(randomFrom(user_id));
}

/** Where a shade goes over to the brighter colour, pixel by pixel: Bayer's matrix, 4 by 4. */
const THRESHOLDS = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
/** Above 1, some of the circle is plain on both sides. */
const CONTRAST = 1.35;

/** The colour of each pixel, as a place in the palette, line by line. */
export function pixelsOf({ motif, palette, seed }: Design): number[] {
  const shade = MOTIFS[motif](randomFrom(seed));
  const at = (i: number) => ((i + 0.5) / SIDE) * 2 - 1;
  const place = (i: number) => [at(i % SIDE), at(Math.floor(i / SIDE))] as const;
  const shades = Array.from({ length: SIDE * SIDE }, (_, i) => shade(...place(i)));
  // The corners are cut: they do not count.
  const seen = shades.filter((_, i) => Math.hypot(...place(i)) <= 1);
  const [low, high] = [Math.min(...seen), Math.max(...seen)];
  const steps = PALETTES[palette].length - 1;
  return shades.map((value, i) => {
    const stretched = ((value - low) / (high - low) - 0.5) * CONTRAST + 0.5;
    const level = Math.max(0, Math.min(1, stretched)) * steps;
    const threshold = THRESHOLDS[(Math.floor(i / SIDE) % 4) * 4 + ((i % SIDE) % 4)]!;
    return Math.min(steps, Math.floor(level) + (level % 1 > threshold ? 1 : 0));
  });
}

/** One SVG path for each colour but the first, which is the ground. */
export function pathsOf(design: Design): { color: string; d: string }[] {
  const pixels = pixelsOf(design);
  return PALETTES[design.palette].slice(1).map((color, i) => {
    let d = "";
    for (let start = 0; start < pixels.length; start++) {
      if (pixels[start] !== i + 1) continue;
      let end = start + 1;
      while (end % SIDE !== 0 && pixels[end] === i + 1) end++;
      d += `M${start % SIDE} ${Math.floor(start / SIDE)}h${end - start}v1h${start - end}z`;
      start = end - 1;
    }
    return { color, d };
  });
}
