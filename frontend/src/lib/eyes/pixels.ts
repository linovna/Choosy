import { R, repeat, set, times, type EyeSkin } from "@/lib/eyes/draw";
import { INK, PURPLE } from "@choosy/shared/trophies/draw";

const CELL = 5;
const COLOURS = { eye: PURPLE, soft: "#b35aff", shade: "#7415cc", pupil: INK, white: "#fff", heart: "#ff7fd0" };
type Colour = keyof typeof COLOURS;
const NAMES = Object.keys(COLOURS) as Colour[];
const HEART = [".xx..xx.", "xooxxxxx", "xoxxxxxx", ".xxxxxx.", "..xxxx..", "...xx..."];
/** How far the lines slip when the picture breaks up, in cells. */
const SLIPS = [0, 0, 1, -2, 0, 2, -1];
const LINES = times(16, (i) => i - 8);
const snap = (value: number) => Math.round(value / CELL) * CELL;

/** The same eyes on an old console: the pupil jumps from one cell to the next. A delight gives them hearts, a start breaks the picture up. */
export const pixels: EyeSkin = {
  grain: CELL,
  body: () => repeat(NAMES.length, (i) => `<path data-k="${NAMES[i]}" fill="${COLOURS[NAMES[i]!]}" shape-rendering="crispEdges"/>`),
  animate: (find, eye) => ({ x: gazeX, y: gazeY, r, seen, mood, since }) => {
    const isInLove = mood === "delight" && since > 0.1 && since < 1.9;
    const isBroken = mood === "startle" && since < 0.55;
    const frame = Math.floor(since * 16);
    const [px, py] = [snap(gazeX), snap(gazeY)];
    const colourAt = (x: number, y: number): Colour => {
      const [u, v] = [(x - px) / CELL, (y - py) / CELL];
      if (isInLove) {
        const cell = HEART[Math.round(v + 2.5)]?.[Math.round(u + 3.5)];
        if (cell === "x") return "heart";
        if (cell === "o") return "white";
      } else if (seen > 0.5 && Math.hypot(x - px, y - py) < r + 1.6) {
        if (u < 0 && u > -2.1 && v < 0 && v > -2.1) return "white";
        return Math.abs(u - 1.5) < 0.1 && Math.abs(v - 1.5) < 0.1 ? "soft" : "pupil";
      }
      return y > 0 && Math.hypot(x / 41, (y + 9) / 36) > 1 ? "shade" : "eye";
    };
    const drawn: Record<Colour, string> = { eye: "", soft: "", shade: "", pupil: "", white: "", heart: "" };
    for (const line of LINES) {
      const slip = isBroken ? SLIPS[(line * 5 + frame * 3 + 70 + eye) % SLIPS.length]! : 0;
      for (const column of LINES) {
        const [x, y] = [(column + 0.5) * CELL, (line + 0.5) * CELL];
        // A little larger than the cell, to leave no thread between two.
        if (Math.hypot(x, y) < R + 0.4) drawn[colourAt(x, y)] += `M${(column + slip) * CELL} ${line * CELL}h${CELL + 0.1}v${CELL + 0.1}h-${CELL + 0.1}z`;
      }
    }
    for (const name of NAMES) set(find(name), { d: drawn[name] || "M0 0" });
    // Until the hearts are gone and the picture is whole again.
    return (mood === "delight" || mood === "startle") && since < 2 ? "full" : "slow";
  },
};
