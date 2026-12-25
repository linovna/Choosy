import { drawPupil, grooves, PUPIL, PUPIL_PARTS, R, repeat, sector, set, short, star, turned, TURN, type EyeSkin } from "@/lib/eyes/draw";
import { LILAC, PURPLE } from "@choosy/shared/trophies/draw";

/** The light of a diamond record, all the way round. */
const LIGHT: [at: number, colour: string][] = [
  [0, PURPLE], [0.07, LILAC], [0.12, "#fbeaff"], [0.17, "#ff9fe6"], [0.25, "#b04dff"], [0.34, "#8f2df0"], [0.42, "#6f62ff"], [0.48, "#8fdcf8"],
  [0.52, "#e6f6ff"], [0.57, "#b79bff"], [0.66, PURPLE], [0.75, "#8420e0"], [0.84, "#d25cf2"], [0.9, "#ffb9e4"], [1, PURPLE],
];
const channels = (colour: string) => [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
function lightAt(t: number) {
  const next = Math.max(1, LIGHT.findIndex(([at]) => t <= at));
  const [[from, before], [to, after]] = [LIGHT[next - 1]!, LIGHT[next]!];
  const end = channels(after);
  return `rgb(${channels(before).map((value, i) => Math.round(value + (end[i]! - value) * ((t - from) / (to - from)))).join(" ")})`;
}
const SLICES = 180;
const slices = repeat(SLICES, (i) => `<path d="${sector((i / SLICES) * TURN, ((i + 1.35) / SLICES) * TURN, 90)}" fill="${lightAt(i / SLICES)}"/>`);
const GROOVES = 12;
const SPARKS = [[-24, -14, 5], [12, 26, 4], [-10, 25, 3.4], [27, -20, 4.4], [-30, 8, 3]] as const;
/** How long a whole turn takes, in seconds. */
const WHIRL = 1.8;

/** The light of a diamond drifts over them. A start or a delight sends it all the way round, with sparks. */
export const prism: EyeSkin = {
  body: (id) =>
    `<defs><radialGradient id="${id}edge" gradientUnits="userSpaceOnUse" r="${R}" cx="0" cy="0"><stop offset=".6" stop-color="#5a0fb0" stop-opacity="0"/><stop offset="1" stop-color="#5a0fb0" stop-opacity=".55"/></radialGradient></defs>` +
    `<circle r="${R}" fill="${PURPLE}"/><g data-k="light">${slices}</g>` +
    repeat(GROOVES, (i) => `<path data-k="groove${i}" fill="none" stroke="#3a0a78" stroke-width=".6" opacity=".34"/>`) +
    `<circle r="${R}" fill="url(#${id}edge)"/>` +
    repeat(SPARKS.length, (i) => `<path data-k="spark${i}" fill="#fff" opacity="0"/>`) +
    `<g data-k="halo"><circle r="17.2" fill="#f4e4ff"/><circle r="15.6" fill="none" stroke="#b06bf2" stroke-width=".7"/></g>${PUPIL_PARTS}`,
  animate(find, eye) {
    const drawGrooves = grooves(find, GROOVES, 0.5, 0.135);
    return (look) => {
      const { mood, since, t, r, seen } = look;
      const [x, y] = [look.x * 0.92, look.y * 0.92];
      const done = (mood === "delight" || mood === "startle") && since < WHIRL ? since / WHIRL : 1;
      const whirl = 1 - (1 - done) ** 3;
      const drift = -165 + eye * 14 + Math.sin(t * 0.4 + eye) * 5;
      set(find("light"), { transform: `translate(${short(x)} ${short(y)}) rotate(${short(drift + whirl * 360)})` });
      drawGrooves(x, y);
      SPARKS.forEach(([sx, sy, size], i) => {
        const at = (since - i * 0.16 - 0.1) / 0.7;
        const shown = done < 1 && at > 0 && at < 1 ? Math.sin(at * Math.PI) : 0;
        set(find(`spark${i}`), { opacity: shown });
        if (shown) set(find(`spark${i}`), { d: star(size * shown * 1.5), transform: `translate(${sx} ${sy}) rotate(${short(at * 42)})` });
      });
      set(find("halo"), { transform: `${turned(x, y)} scale(${short(r / PUPIL)})`, opacity: seen * 0.9 });
      drawPupil(find, { ...look, x, y });
      return done < 1 ? "full" : "slow";
    };
  },
};
