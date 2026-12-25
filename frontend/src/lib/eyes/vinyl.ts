import { drawPupil, ease, grooves, PUPIL, PUPIL_PARTS, R, repeat, sector, set, short, turned, TURN, type EyeSkin } from "@/lib/eyes/draw";
import { INK, PURPLE } from "@choosy/shared/trophies/draw";

const GROOVES = 12;
const LABEL = 21.4;
/** Where a hand has pushed the record, in radians, some seconds after it was put on it: a scratch. */
const SCRATCH: [at: number, angle: number][] = [[0, 0], [0.13, 1.5], [0.34, -0.5], [0.46, 1.1], [0.64, -0.7], [0.75, 0.7], [0.86, -0.3], [0.97, 0.6], [1.3, 0]];
function scratched(t: number) {
  const next = SCRATCH.findIndex(([at]) => t < at);
  if (next < 1) return 0;
  const [[from, start], [to, end]] = [SCRATCH[next - 1]!, SCRATCH[next]!];
  return start + (end - start) * ease((t - from) / (to - from));
}

const arc = (from: number, to: number, r: number) =>
  `<path d="M${short(Math.cos(from) * r)} ${short(Math.sin(from) * r)}A${r} ${r} 0 0 1 ${short(Math.cos(to) * r)} ${short(Math.sin(to) * r)}" fill="none" stroke="#e3c4ff" stroke-width="1.5" stroke-linecap="round"/>`;
/** The light on the grooves: two rays, and a thin one beside each. */
const sheen = repeat(120, (i) => {
  const angle = (i / 120) * TURN;
  const light = Math.max(0, Math.cos(2 * angle)) ** 10 + 0.4 * Math.max(0, Math.cos(2 * (angle - 0.55))) ** 40;
  return light > 0.01 ? `<path d="${sector(angle, angle + TURN / 120 + 0.004, 95)}" fill="#e9dcff" opacity="${short(light * 0.46)}"/>` : "";
});

/** A record that turns. It is scratched by a start, speeds up with the music, and slows down until it stops for a nap. */
export const vinyl: EyeSkin = {
  body: () =>
    `<circle r="${R}" fill="#26222e"/><g data-k="light">${sheen}</g>` +
    repeat(GROOVES, (i) => `<path data-k="groove${i}" fill="none" stroke="${INK}" stroke-width="${i === 3 || i === 8 ? 1.6 : 0.7}" opacity=".8"/>`) +
    `<circle r="${R - 0.6}" fill="none" stroke="#5a5266" stroke-width="1.2"/>` +
    `<g data-k="label"><circle r="${LABEL}" fill="${PURPLE}" stroke="#6a15bd"/><g data-k="spin"><path d="M-20.9 0A20.9 20.9 0 0 1 20.9 0Z" fill="#7a1ad2"/>${arc(1.1, 2.04, 17.4)}<circle cy="-17.4" r="1.3" fill="#e3c4ff"/></g></g>${PUPIL_PARTS}`,
  animate(find, eye) {
    let speed = 0.9;
    let angle = 0.6 + eye;
    const drawGrooves = grooves(find, GROOVES, 0.62, 0.125);
    return (look) => {
      const { mood, since, dt, r, seen } = look;
      const isScratched = mood === "startle" && since < 1.3;
      const push = isScratched ? scratched(since) : 0;
      const isAsleep = mood === "doze" && since < 4.2;
      const aim = isAsleep ? 0 : mood === "beat" && since < 3 ? 4.6 : mood === "delight" && since < 1.6 ? 6 : 0.9;
      speed += (aim - speed) * Math.min(1, dt * (isAsleep ? 1.1 : 3));
      if (!isScratched) angle += speed * dt;

      const [x, y] = [look.x * 0.92, look.y * 0.92];
      drawGrooves(x, y);
      // The light stays where it is in the room: it only starts from the middle of the record.
      set(find("light"), { transform: `translate(${short(x)} ${short(y)}) rotate(${short(-52 + push * 15)})` });
      const size = 1 + (r / PUPIL - 1) * (r < PUPIL ? 0.2 : 0.6);
      set(find("label"), { transform: `${turned(x, y)} scale(${short(size)})`, opacity: seen });
      set(find("spin"), { transform: `rotate(${short(((angle + push) * 180) / Math.PI)})` });
      drawPupil(find, { ...look, x, y });
      return isScratched || speed > 1.5 ? "full" : "steady";
    };
  },
};
