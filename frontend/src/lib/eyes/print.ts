import { clamp, dot, drawPupil, PUPIL_PARTS, R, set, short, type EyeSkin } from "@/lib/eyes/draw";
import { PURPLE } from "@choosy/shared/trophies/draw";

/** The screen of the dots, turned by an eighth. */
const DOTS: [x: number, y: number][] = [];
for (let a = -13; a <= 13; a++)
  for (let b = -13; b <= 13; b++) {
    const [x, y] = [(a - b) * 4.1 * Math.SQRT1_2, (a + b) * 4.1 * Math.SQRT1_2];
    if (Math.hypot(x, y) < R + 2) DOTS.push([x, y]);
  }
/** How far an ink goes off its place. */
const SLIP = 5;

/** A silk-screened poster: shadow and light are dots, which follow the gaze. A jump sends a wave through them, and the inks slip. */
export const print: EyeSkin = {
  body: () =>
    `<circle r="${R}" fill="${PURPLE}"/><path data-k="light" fill="#ff9df0"/><path data-k="shadow" fill="#3d0a80"/><circle data-k="halo" fill="${PURPLE}"/>${PUPIL_PARTS}`,
  animate(find) {
    const slip = { x: 0, y: 0, speedX: 0, speedY: 0 };
    let drawn = "";
    return (look) => {
      const { x: px, y: py, r, seen, dt, mood, since } = look;
      slip.speedX += look.pushX * 0.35 + (-170 * slip.x - 9 * slip.speedX) * dt;
      slip.speedY += look.pushY * 0.35 + (-170 * slip.y - 9 * slip.speedY) * dt;
      slip.x += slip.speedX * dt;
      slip.y += slip.speedY * dt;

      const isBeat = mood === "beat" && since < 3;
      const hit = isBeat ? since % 0.46 : since;
      const isWave = (isBeat || mood === "startle" || mood === "delight" || mood === "wink") && hit < 1.1;
      const wave = isWave ? 1.5 * (1 - hit / 1.1) : 0;
      // Without a wave, the dots only follow the gaze.
      const now = `${px.toFixed(1)} ${py.toFixed(1)}`;
      if (wave || now !== drawn) {
        drawn = wave ? "" : now;
        const [lampX, lampY] = [(px / R - 0.42) * 0.75, (py / R - 0.62) * 0.75];
        let shadow = "";
        let light = "";
        for (const [x, y] of DOTS) {
          const far = Math.hypot(x / R - lampX, y / R - lampY);
          const swell = wave && wave * Math.exp(-(((Math.hypot(x - px, y - py) - 10 - hit * 62) / 7) ** 2));
          const dark = swell + 2.75 * clamp((far - 0.62) / 1.05, 0, 1);
          const bright = (far < 0.8 ? swell * 0.9 : 0) + 1.9 * clamp((0.62 - far) / 0.5, 0, 1);
          if (dark > 0.25) shadow += dot(x, y, dark);
          if (bright > 0.25) light += dot(x, y, bright);
        }
        set(find("shadow"), { d: shadow || "M0 0" });
        set(find("light"), { d: light || "M0 0" });
      }
      const [dx, dy] = [clamp(slip.x, -SLIP, SLIP), clamp(slip.y, -SLIP, SLIP)];
      set(find("shadow"), { transform: `translate(${short(dx)} ${short(dy)})` });
      set(find("light"), { transform: `translate(${short(-dx)} ${short(-dy)})` });
      set(find("halo"), { cx: px, cy: py, r: r + 2, opacity: seen });
      drawPupil(find, look);
      const isSlipping = Math.hypot(slip.x, slip.y) > 0.4 || Math.hypot(slip.speedX, slip.speedY) > 8;
      return isWave || isSlipping ? "full" : "slow";
    };
  },
};
