import { dice, drawPupil, ease, PUPIL_PARTS, R, repeat, set, short, star, times, type EyeSkin } from "@/lib/eyes/draw";

type Star = readonly [x: number, y: number, r: number];
const dots = (stars: readonly Star[]) => stars.map(([x, y, r]) => `<circle cx="${short(x)}" cy="${short(y)}" r="${short(r)}"/>`).join("");
const roll = dice(4242);
const SKY = times(46, (): Star => [(roll() - 0.5) * 120, (roll() - 0.5) * 110, 0.22 + roll() ** 3 * 0.6]);
/** Crowded with small stars, across the eye. */
const MILKY_WAY = times(90, (): Star => {
  const along = (roll() - 0.5) * 120;
  const across = (roll() + roll() + roll() - 1.5) * 13;
  return [along * 0.8 + across * 0.6, -along * 0.6 + across * 0.8 - 4, 0.18 + roll() * 0.4];
});
const background = dots(MILKY_WAY) + dots(SKY);
/** On the left, a quaver; on the right, Lyra, the lyre of Orpheus, as it is in the sky: the bright one is Vega. */
const FIGURES: Record<0 | 1, { stars: Star[]; lines: string }> = [
  {
    stars: [[-27, 14, 3.4], [-19, 9, 2.6], [-14, 14, 2.6], [-21, 20, 3], [-14, -21, 4], [-5, -14, 2.8], [-4.5, -5.5, 2.2]],
    lines: "M-14 14L-19 9L-27 14L-21 20L-14 14L-14 -21L-5 -14L-4.5 -5.5",
  },
  {
    stars: [[-13, -22, 5.2], [-19, -15, 2.4], [-13.5, -11, 2.8], [-23, -7, 2.4], [-18, 13, 3.4], [-27, 15, 3]],
    lines: "M-13.5 -11L-13 -22L-19 -15L-13.5 -11L-18 13L-27 15L-23 -7L-13.5 -11",
  },
];
const METEORS = 3;

/** A night sky. A start scatters the constellation, which draws itself again; shooting stars cross it, more of them for a delight. */
export const night: EyeSkin = {
  body: (id, eye) =>
    `<defs><radialGradient id="${id}sky" gradientUnits="userSpaceOnUse" r="48" cx="-8" cy="-12"><stop offset="0" stop-color="#4a2cc4"/><stop offset=".6" stop-color="#2c1790"/><stop offset="1" stop-color="#1f0e6e"/></radialGradient>` +
    `<linearGradient id="${id}milk" x2="0" y2="1"><stop offset="0" stop-color="#b48bff" stop-opacity="0"/><stop offset=".5" stop-color="#c78bff" stop-opacity=".42"/><stop offset="1" stop-color="#b48bff" stop-opacity="0"/></linearGradient>` +
    `<linearGradient id="${id}trail" gradientUnits="userSpaceOnUse" x2="17"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>` +
    `<circle r="${R}" fill="url(#${id}sky)"/><g data-k="far"><rect x="-80" y="-17" width="160" height="30" transform="rotate(-37)" fill="url(#${id}milk)"/><g fill="#d9ceff" opacity=".8">${background}</g></g>` +
    `<path data-k="pool" fill="#140850" opacity=".6"/>` +
    repeat(METEORS, (i) => `<path data-k="meteor${i}" d="M0 0L17 -.1V.1Z" stroke="url(#${id}trail)" stroke-width=".9" stroke-linecap="round" opacity="0"/>`) +
    `<g data-k="near"><path data-k="lines" pathLength="1" stroke-dasharray="1 1" d="${FIGURES[eye].lines}" fill="none" stroke="#d3c2ff" stroke-width=".75" stroke-linejoin="round"/>` +
    `${FIGURES[eye].stars.map(([, , r], i) => `<path data-k="star${i}" d="${star(r)}" fill="#fff"/>`).join("")}</g><circle data-k="halo" fill="#8468ff"/>${PUPIL_PARTS}`,
  animate(find, eye) {
    const { stars } = FIGURES[eye];
    let next = 6 + eye * 2;
    let falls = times(METEORS, () => -9);
    return (look) => {
      const { x: px, y: py, r, seen, t, dt, mood, since } = look;
      const lost = mood === "startle" && since < 2.4 ? since : 9;
      const apart = lost < 0.12 ? lost / 0.12 : 1 - ease((lost - 0.35) / 0.75);
      set(find("pool"), { d: `M-41 0A41 41 0 0 0 41 0A41 ${short(30 + py * 0.16)} 0 0 1 -41 0Z`, transform: `rotate(${short(-px * 0.9)})` });
      // The sky is far away: it goes the other way, the stars that are close more than the others.
      set(find("far"), { transform: `translate(${short(-px * 0.14)} ${short(-py * 0.14)})` });
      set(find("near"), { transform: `translate(${short(2 - px * 0.22)} ${short(-py * 0.22)})` });
      stars.forEach(([x, y], i) => {
        const angle = i * 2.4 + eye;
        const [sx, sy] = [x + Math.cos(angle) * 15 * apart, y + Math.sin(angle) * 15 * apart];
        set(find(`star${i}`), { transform: `translate(${short(sx)} ${short(sy)}) rotate(${short(apart * 120)}) scale(${short(1 + 0.16 * Math.sin(t * 1.7 + i * 2.2))})` });
      });
      set(find("lines"), { "stroke-dashoffset": 1 - ease((lost - 1) / 1.2), opacity: lost < 1 ? 0 : 0.85 });

      if (dt && t > next) {
        falls[0] = t;
        next = t + 5 + Math.random() * 5;
      }
      if (dt && mood === "delight" && since < 0.1 && t - falls[1]! > 2) falls = [t, t + 0.22, t + 0.5];
      let isBusy = lost < 9;
      falls.forEach((from, i) => {
        const at = (t - from) / 0.75;
        const isFalling = at > 0 && at < 1;
        isBusy ||= at < 1;
        set(find(`meteor${i}`), { opacity: isFalling ? Math.sin(at * Math.PI) : 0 });
        if (isFalling) set(find(`meteor${i}`), { transform: `translate(${short(44 - i * 16 - at * 72)} ${short(-38 + i * 7 + at * 44)}) rotate(-31)` });
      });
      set(find("halo"), { cx: px, cy: py, r: r + 1.3, opacity: seen * 0.8 });
      drawPupil(find, look);
      return isBusy ? "full" : "slow";
    };
  },
};
