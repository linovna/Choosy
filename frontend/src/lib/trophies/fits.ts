import type { SkinName } from "@/lib/trophies";
import type { RecordName } from "@/lib/api";

/** Centre, then radius, in parts of the image. */
type Circle = [x: number, y: number, radius: number];

/**
 * The smallest circle around each drawing: gold, platinum, diamond. It lets a skin of any shape fill a round place without
 * going past it. Measured on the pixels of the drawings: to measure again when one changes its outline.
 */
const FITS: Record<Exclude<SkinName, "classic">, [Circle, Circle, Circle]> = {
  doughnut: [[0.5, 0.5, 0.462], [0.5, 0.5, 0.462], [0.47, 0.522, 0.498]],
  neon: [[0.5, 0.5, 0.483], [0.5, 0.5, 0.483], [0.5, 0.5, 0.483]],
  coin: [[0.5, 0.5, 0.507], [0.5, 0.5, 0.502], [0.5, 0.5, 0.502]],
  cassette: [[0.5, 0.5, 0.578], [0.5, 0.5, 0.578], [0.5, 0.5, 0.578]],
  ticket: [[0.5, 0.5, 0.496], [0.5, 0.5, 0.496], [0.5, 0.5, 0.496]],
  heart: [[0.5, 0.426, 0.49], [0.5, 0.426, 0.49], [0.5, 0.426, 0.49]],
  cherries: [[0.517, 0.526, 0.484], [0.524, 0.474, 0.521], [0.524, 0.474, 0.521]],
  jellyfish: [[0.46, 0.52, 0.486], [0.521, 0.498, 0.458], [0.5, 0.539, 0.493]],
  flame: [[0.5, 0.5, 0.477], [0.482, 0.501, 0.48], [0.546, 0.477, 0.513]],
  cat: [[0.505, 0.473, 0.526], [0.505, 0.473, 0.526], [0.505, 0.472, 0.526]],
  turntable: [[0.5, 0.5, 0.562], [0.5, 0.5, 0.562], [0.5, 0.5, 0.562]],
  dahlia: [[0.5, 0.5, 0.482], [0.5, 0.5, 0.482], [0.5, 0.5, 0.481]],
  glass: [[0.5, 0.502, 0.482], [0.5, 0.502, 0.482], [0.5, 0.502, 0.482]],
  ghost: [[0.479, 0.563, 0.444], [0.479, 0.479, 0.512], [0.481, 0.48, 0.513]],
  bauhaus: [[0.5, 0.498, 0.553], [0.5, 0.498, 0.553], [0.5, 0.5, 0.551]],
  coder: [[0.5, 0.521, 0.462], [0.5, 0.521, 0.462], [0.5, 0.521, 0.604]],
  summer: [[0.5, 0.501, 0.472], [0.5, 0.501, 0.472], [0.55, 0.462, 0.535]],
  globe: [[0.5, 0.556, 0.515], [0.5, 0.556, 0.515], [0.5, 0.556, 0.515]],
  pick: [[0.5, 0.457, 0.509], [0.5, 0.457, 0.509], [0.5, 0.457, 0.509]],
  disco: [[0.5, 0.478, 0.475], [0.5, 0.478, 0.475], [0.506, 0.526, 0.524]],
  gem: [[0.5, 0.5, 0.469], [0.5, 0.5, 0.468], [0.506, 0.495, 0.477]],
  origami: [[0.5, 0.42, 0.479], [0.506, 0.414, 0.485], [0.521, 0.458, 0.527]],
  owl: [[0.5, 0.473, 0.511], [0.5, 0.473, 0.511], [0.554, 0.468, 0.544]],
  wave: [[0.5, 0.493, 0.41], [0.5, 0.493, 0.41], [0.5, 0.493, 0.41]],
  foil: [[0.5, 0.503, 0.443], [0.499, 0.5, 0.446], [0.499, 0.503, 0.475]],
  tarot: [[0.5, 0.501, 0.548], [0.5, 0.501, 0.548], [0.5, 0.501, 0.548]],
  crown: [[0.5, 0.45, 0.537], [0.5, 0.45, 0.537], [0.5, 0.434, 0.548]],
  cup: [[0.5, 0.559, 0.444], [0.5, 0.551, 0.451], [0.531, 0.494, 0.515]],
  holo: [[0.5, 0.503, 0.443], [0.528, 0.475, 0.489], [0.494, 0.471, 0.528]],
  // Without its moons: the world stays in the middle, whatever goes round it.
  saturn: [[0.5, 0.5, 0.459], [0.5, 0.5, 0.459], [0.5, 0.5, 0.459]],
  rosette: [[0.5, 0.501, 0.483], [0.5, 0.501, 0.483], [0.5, 0.501, 0.483]],
  endless: [[0.5, 0.5, 0.484], [0.5, 0.5, 0.484], [0.499, 0.504, 0.486]],
  eclipse: [[0.564, 0.493, 0.372], [0.5, 0.497, 0.437], [0.497, 0.5, 0.473]],
  look: [[0.5, 0.503, 0.475], [0.5, 0.503, 0.475], [0.498, 0.567, 0.497]],
};

/**
 * How much larger a skin is drawn inside a ring, chosen by eye. A disc stays off the ring: along it, it would make it look
 * thinner. The others may go over it by a corner or a tip, which hides little of it, rather than look small; less so where
 * they are round, or purple like the ring.
 */
const OVER_RING: Partial<Record<SkinName, number>> = {
  cassette: 1.2,
  ticket: 1.18,
  heart: 1.14,
  jellyfish: 1.04,
  flame: 1.03,
  turntable: 1.16,
  ghost: 1.07,
  bauhaus: 1.14,
  coder: 1.08,
  pick: 1.1,
  origami: 1.2,
  owl: 1.14,
  tarot: 1.2,
  crown: 1.16,
  cup: 1.05,
  // The tips of its rings, purple too, touch the ring without going over it.
  saturn: 1.105,
  endless: 1.18,
  // Its glow goes further than its drawing.
  eclipse: 0.9,
  look: 1.16,
};
const WHOLE: Circle = [0.5, 0.5, 0.5];
const TIERS = { gold: 0, platinum: 1, diamond: 2 } as const;

/**
 * How to move the image of a skin, as large as its square, for its drawing to fill the circle of this radius (0.5: up to the
 * sides). A transform, not a size and a place: the browser rounds those to whole pixels, which put it off the centre of its ring.
 */
export function fitted(name: SkinName, record: RecordName, radius: number, inRing = false) {
  const [x, y, r] = name === "classic" ? WHOLE : FITS[name][TIERS[record]];
  const size = (radius / r) * (inRing ? (OVER_RING[name] ?? 1) : 1);
  const toCentre = (part: number) => `${((0.5 - part) * size * 100).toFixed(2)}%`;
  return { transform: `translate(${toCentre(x)}, ${toCentre(y)}) scale(${size.toFixed(4)})` };
}
