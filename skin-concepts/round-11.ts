/** Eleventh round for Lino: The arcana engraved on a night-coloured card; a whole moon with its craters, the star as before, a quasar that makes sense, two more planets. */
import { writeFileSync } from "node:fs";
import { circle, defs, eye, grain, group, INK, LILAC, line, linear, part, path, polar, polygon, PURPLE, RAMPS, radial, repeat, shadow, sparkle, star, stroke, times, TURN, type Ramp } from "@/lib/trophies/draw";
import { move, played, turns, type Scene } from "@/lib/trophies/scene";

type Tier = 0 | 1 | 2;
const METALS = Object.values(RAMPS) as [Ramp, Ramp, Ramp];
const [CX, CY] = [48, 46];
/** The ink of the engraving, on a card the colour of the night sky, lighter than the page. */
const SHADE = "#1b1325";

const numeral = (text: string, cx: number, y: number, h: number, colour: string, width = 1.1) => {
  const w: Record<string, number> = { X: h * 0.62, V: h * 0.62, I: h * 0.12, "0": h * 0.55 };
  const gap = h * 0.22;
  let x = cx - [...text].reduce((sum, c) => sum + w[c]! + gap, -gap) / 2;
  let d = "";
  for (const c of text) {
    const cw = w[c]!;
    if (c === "X") d += `M${x} ${y}L${x + cw} ${y + h}M${x + cw} ${y}L${x} ${y + h}`;
    else if (c === "V") d += `M${x} ${y}L${x + cw / 2} ${y + h}L${x + cw} ${y}`;
    else if (c === "I") d += `M${x + cw / 2} ${y}V${y + h}`;
    else d += `M${x + cw / 2} ${y}A${cw / 2} ${h / 2} 0 1 0 ${x + cw / 2 + 0.01} ${y}`;
    x += cw + gap;
  }
  return stroke(d, colour, width, 'stroke-linecap="round" stroke-linejoin="round"');
};
/** Lines that shade a shape, as an engraver does: parallel, clipped to it. */
const hatched = (id: string, shape: string, colour: string, angle = -35, gap = 1.6, width = 0.4, opacity = 0.55) =>
  `<clipPath id="${id}">${shape}</clipPath>` +
  group(`clip-path="url(#${id})"`, group(`transform="rotate(${angle} ${CX} ${CY})"`, repeat(40, (i) => stroke(`M10 ${CY - 32 + i * gap}H86`, colour, width, `opacity="${opacity}"`))));

/** The card: a frame of metal, a night ground, a double line and fleurons engraved in the metal, a cartouche and a ribbon. */
const card = (m: Ramp, picture: string, mark: string) => {
  const fleuron = (x: number, y: number, sx: number, sy: number) => group(`transform="translate(${x} ${y}) scale(${sx} ${sy})"`, stroke("M0 7C0 2 2 0 7 0M2.5 2.5L0 0", m[3], 0.8, 'stroke-linecap="round"') + circle(3.6, 3.6, 0.9, m[3]));
  const rays = repeat(48, (i) => stroke(line([polar(16, (i / 48) * TURN, CX, CY), polar(40, (i / 48) * TURN, CX, CY)]), m[3], i % 2 ? 0.25 : 0.45, 'opacity=".35"'));
  return (
    defs(linear("b", [m[4], m[2], m[1]]), radial("night", ["#45307a", "#30215a", "#231a42"], [0.5, 0.42], 0.75), shadow("s", 1.5, 1.5, 0.5), '<clipPath id="in"><rect x="25" y="20" width="46" height="54"/></clipPath>') +
    `<rect x="17" y="3" width="62" height="90" rx="6" fill="url(#b)" filter="url(#s)"/><rect x="20" y="6" width="56" height="84" rx="3.5" fill="url(#night)"/>` +
    `<rect x="22.5" y="8.5" width="51" height="79" rx="1.5" fill="none" stroke="${m[2]}" stroke-width="1.1"/><rect x="24.3" y="10.3" width="47.4" height="75.4" fill="none" stroke="${m[2]}" stroke-width=".4" opacity=".8"/>` +
    fleuron(25.5, 13, 1, 1) + fleuron(70.5, 13, -1, 1) + fleuron(25.5, 83, 1, -1) + fleuron(70.5, 83, -1, -1) +
    group('clip-path="url(#in)"', part("rays", rays)) + `<path d="M25 20H71M25 74H71" stroke="${m[2]}" stroke-width=".6" opacity=".8"/>` +
    `<rect x="35" y="11.5" width="26" height="7" rx="3.5" fill="#2a1d4c" stroke="${m[2]}" stroke-width=".8"/>` + mark +
    picture +
    path("M27 77H33L31.5 79.5L33 82H27L29 79.5ZM69 77H63L64.5 79.5L63 82H69L67 79.5Z", m[1], `stroke="${SHADE}" stroke-width=".5"`) +
    `<rect x="32" y="76" width="32" height="7" rx=".8" fill="url(#b)" stroke="${SHADE}" stroke-width=".6"/>` + repeat(4, (i) => stroke(`M${37 + i * 6.5} 79.5h${3 + (i % 2)}`, SHADE, 1, 'stroke-linecap="round"'))
  );
};
const ink = `stroke="${SHADE}" stroke-width=".8" stroke-linejoin="round"`;

type Arcanum = { title: string; mark: (m: Ramp) => string; picture: (m: Ramp, t: Tier) => string; scene: Scene; ms: number };
const numbered = (text: string) => (m: Ramp) => numeral(text, CX, 13, 4, m[3], 0.9);
/** The rare ones carry a star instead of a number. */
const starred = (m: Ramp) => sparkle(CX, 15, 3.2, m[3]);

const SUN: Arcanum = {
  title: "XIX · Le soleil",
  mark: numbered("XIX"),
  picture: (m) =>
    part("sunRays", repeat(16, (i) => polygon([polar(13, (i / 16) * TURN - 0.16, CX, CY), polar(i % 2 ? 20 : 26, (i / 16) * TURN, CX, CY), polar(13, (i / 16) * TURN + 0.16, CX, CY)], i % 2 ? LILAC : "url(#b)", ink))) +
    circle(CX, CY, 12.5, "url(#b)", ink) + hatched("sunShade", `<circle cx="${CX + 4}" cy="${CY + 4}" r="11"/>`, SHADE, -35, 1.5, 0.35, 0.45) +
    repeat(3, (i) => circle(CX, CY, 4 + i * 2.6, "none", `stroke="${m[1]}" stroke-width=".4" opacity=".7"`)),
  scene: { sunRays: { origin: `${CX}px ${CY}px`, frames: "0%{transform:none}100%{transform:rotate(45deg)}" }, rays: { origin: `${CX}px ${CY}px`, frames: "0%,100%{opacity:1}50%{opacity:.4}" } },
  ms: 2600,
};
/** The whole moon, known by its seas and craters; its face sways a little, as the moon does seen from here. */
const MOON: Arcanum = {
  title: "XVIII · La lune",
  mark: numbered("XVIII"),
  picture: (m) => {
    const crater = (x: number, y: number, r: number) =>
      circle(x, y, r, m[1], 'opacity=".55"') + stroke(`M${x - r} ${y}A${r} ${r} 0 0 1 ${x + r} ${y}`, SHADE, 0.45, 'opacity=".6"') + stroke(`M${x - r * 0.8} ${y + r * 0.55}A${r} ${r} 0 0 0 ${x + r * 0.8} ${y + r * 0.55}`, m[4], 0.55);
    const face =
      path(`M${CX - 14} ${CY - 9}c5-5 12-3 13 2s-4 8-9 7-8-4-4-9Z`, m[1], 'opacity=".35"') + path(`M${CX + 2} ${CY + 3}c6-3 13 0 12 6s-8 6-12 3-4-6 0-9Z`, m[1], 'opacity=".3"') + path(`M${CX - 8} ${CY + 8}c3-1 6 1 5 4s-5 2-6 0 0-3 1-4Z`, m[1], 'opacity=".3"') +
      crater(CX + 8, CY - 10, 4.2) + crater(CX - 9, CY + 12, 3) + crater(CX + 12, CY + 9, 2.2) + crater(CX - 3, CY - 2, 2) + crater(CX - 15, CY - 1, 1.6) + crater(CX + 4, CY + 16, 1.5) + crater(CX + 16, CY - 2, 1.3);
    return circle(CX, CY, 23, LILAC, 'opacity=".18"') + circle(CX, CY, 21, "url(#b)", ink) +
      `<clipPath id="moonFace"><circle cx="${CX}" cy="${CY}" r="20.6"/></clipPath>` + group('clip-path="url(#moonFace)"', part("face", face) + hatched("moonShade", `<path d="M${CX + 6} ${CY - 22}A21 21 0 0 1 ${CX + 6} ${CY + 22}A14 22 0 0 0 ${CX + 6} ${CY - 22}Z"/>`, SHADE, 55, 1.2, 0.35, 0.6)) +
      circle(CX, CY, 21, "none", ink) + part("twinkles", sparkle(28, 26, 2.8, LILAC) + sparkle(68, 67, 2.4, "#fff"));
  },
  scene: { face: move(`${CX}px ${CY}px`, "translateX(2.5px) rotate(4deg)", "translateX(-2.5px) rotate(-4deg)", "translateX(1px) rotate(2deg)"), twinkles: { frames: "0%,100%{opacity:1}30%,70%{opacity:.25}50%{opacity:1}" } },
  ms: 3000,
};
/** The star as before, engraved: eight points of metal around eight of purple, a white heart. */
const STAR: Arcanum = {
  title: "XVII · L’étoile",
  mark: numbered("XVII"),
  picture: () =>
    part("glow", circle(CX, CY, 17, LILAC, 'opacity=".22"')) +
    part("star", star(CX, CY, 25, "url(#b)", 8, 0.42).replace("/>", ` ${ink}/>`) + star(CX, CY, 13, PURPLE, 8, 0.42).replace("/>", ` ${ink}/>`) + circle(CX, CY, 3, "#fff")) +
    part("twinkles", sparkle(29, 26, 5, LILAC) + sparkle(67, 26, 5, LILAC) + sparkle(66, 66, 3, "#fff") + sparkle(30, 66, 2.6, "#fff")),
  scene: { star: move(`${CX}px ${CY}px`, "rotate(22.5deg) scale(1.08)", "rotate(45deg)"), glow: move(`${CX}px ${CY}px`, "scale(1.4)", "scale(.9)", "scale(1.3)"), twinkles: { frames: "0%,100%{opacity:1}25%,75%{opacity:.2}50%{opacity:1}" } },
  ms: 2400,
};
const PLANET: Arcanum = {
  title: "XXI · Saturne",
  mark: numbered("XXI"),
  picture: (m) => {
    const ring = (sweep: 0 | 1) => stroke(`M${CX - 27} ${CY}A27 8 0 0 ${sweep} ${CX + 27} ${CY}`, "url(#b)", 2.4) + stroke(`M${CX - 23} ${CY}A23 6.5 0 0 ${sweep} ${CX + 23} ${CY}`, LILAC, 0.8);
    return group(`transform="rotate(-18 ${CX} ${CY})"`,
      ring(1) + circle(CX, CY, 15, "url(#b)", ink) + hatched("bands", `<circle cx="${CX}" cy="${CY}" r="15"/>`, SHADE, 0, 3, 0.9, 0.35) + hatched("planetShade", `<circle cx="${CX + 6}" cy="${CY + 6}" r="13"/>`, SHADE, -35, 1.3, 0.35, 0.5) + ring(0)) +
      part("moonlet", circle(CX + 22, CY - 20, 3.2, m[3], ink));
  },
  scene: { moonlet: { origin: `${CX}px ${CY}px`, frames: "0%{transform:none}100%{transform:rotate(-360deg)}" } },
  ms: 3000,
};
/** A quasar: a blinding heart, its disc seen almost edge on, and two jets along its axis. The disc stays still: the matter slides
 * along its rings towards the heart, and packets of light leave along the jets. */
const QUASAR: Arcanum = {
  title: "★ Le quasar",
  mark: starred,
  picture: (m) =>
    group(`transform="rotate(-12 ${CX} ${CY})"`,
      polygon([[CX, CY], [CX - 3.2, CY - 29], [CX + 3.2, CY - 29]], LILAC, 'opacity=".8"') + polygon([[CX, CY], [CX - 3.2, CY + 29], [CX + 3.2, CY + 29]], LILAC, 'opacity=".8"') + stroke(`M${CX} ${CY - 28}V${CY + 28}`, "#fff", 0.7) +
      times(3, (i) => part(`up${i}`, circle(CX, CY - 6, 1.3, "#fff")) + part(`down${i}`, circle(CX, CY + 6, 1.3, "#fff"))).join("") +
      `<ellipse cx="${CX}" cy="${CY}" rx="25" ry="6.5" fill="url(#b)" ${ink}/>` +
      times(4, (i) => part(`flow${i}`, `<ellipse cx="${CX}" cy="${CY}" rx="${8 + i * 4.2}" ry="${2.1 + i * 1.1}" fill="none" stroke="${SHADE}" stroke-width=".45" stroke-dasharray="${3 + i} 2.2"/>`)).join("") +
      part("heart", circle(CX, CY, 4.6, "#fff", `stroke="${m[3]}" stroke-width="1.3"`))),
  scene: {
    ...Object.fromEntries(times(4, (i) => [`flow${i}`, { frames: `0%{stroke-dashoffset:0}100%{stroke-dashoffset:${-(4 - i) * 10}}` }])),
    ...Object.fromEntries(times(3, (i) => [[`up${i}`, -1], [`down${i}`, 1]].map(([name, way]) => [name, { frames: `0%,${i * 22}%{transform:none;opacity:0}${i * 22 + 4}%{opacity:1}${i * 22 + 40}%,100%{transform:translateY(${(way as number) * 21}px);opacity:0}` }])).flat()),
    heart: move(`${CX}px ${CY}px`, "scale(1.35)", "none", "scale(1.3)", "none"),
  },
  ms: 3000,
};
/** A rocky planet: seas and lands of metal turning under a thin air, clouds above. */
const TERRA: Arcanum = {
  title: "XXI · La planète tellurique",
  mark: numbered("XXI"),
  picture: (m) => {
    /** A land with a jagged coast: a circle pushed out and in by a few waves. */
    const land = (x: number, y: number, r: number, seed: number) =>
      path(`${line(times(36, (k) => { const a = (k / 36) * TURN; return polar(r * (1 + 0.28 * Math.sin(3 * a + seed) + 0.16 * Math.sin(5 * a + seed * 2) + 0.08 * Math.sin(9 * a + seed * 3)), a, x, y); }))}Z`, "url(#b)", ink);
    const lands = (dx: number) => group(`transform="translate(${dx} 0)"`, land(CX - 9, CY - 5, 7.5, 1) + land(CX + 9, CY + 7, 6, 4) + land(CX + 4, CY - 12, 3, 2) + land(CX - 6, CY + 13, 2.6, 5) + land(CX + 17, CY - 6, 2.4, 3));
    const clouds = (dx: number) => group(`transform="translate(${dx} 0)"`, stroke(`M${CX - 14} ${CY - 4}q6-3 12 0M${CX + 2} ${CY + 8}q7-3 14 0M${CX - 8} ${CY + 13}q5-2 10 0`, "#fff", 1.1, 'stroke-linecap="round" opacity=".75"'));
    return circle(CX, CY, 21, LILAC, 'opacity=".2"') + circle(CX, CY, 18, m[1], ink) +
      `<clipPath id="globe"><circle cx="${CX}" cy="${CY}" r="17.6"/></clipPath>` +
      group('clip-path="url(#globe)"', part("lands", lands(0) + lands(36)) + part("clouds", clouds(0) + clouds(36)) + hatched("terraShade", `<path d="M${CX + 4} ${CY - 19}A18 18 0 0 1 ${CX + 4} ${CY + 19}A12 19 0 0 0 ${CX + 4} ${CY - 19}Z"/>`, SHADE, 55, 1.2, 0.35, 0.6)) +
      path(`M${CX - 8} ${CY - 16.5}Q${CX} ${CY - 19} ${CX + 8} ${CY - 16.5}A18 18 0 0 0 ${CX - 8} ${CY - 16.5}Z`, "#fff", 'opacity=".9"') + circle(CX, CY, 18, "none", ink) + part("satellite", circle(CX - 25, CY - 14, 2.2, m[3], ink));
  },
  scene: { lands: { frames: "0%{transform:none}100%{transform:translateX(-36px)}" }, clouds: { frames: "0%{transform:none}100%{transform:translateX(-36px)}" }, satellite: { origin: `${CX}px ${CY}px`, frames: "0%{transform:none}100%{transform:rotate(120deg)}" } },
  ms: 3400,
};
/** Jupiter: its bands, its great spot carried along, its four moons in a row. */
const JUPITER: Arcanum = {
  title: "XXI · Jupiter",
  mark: numbered("XXI"),
  picture: (m) => {
    const r = 20;
    const band = (y: number, h: number, fill: string, dx: number) => path(`M${CX - r - 40 + dx} ${y}${times(8, (i) => `q5 ${i % 2 ? 1.6 : -1.6} 10 0`).join("")}V${y + h}H${CX - r - 40 + dx}Z`, fill);
    const bands = (dx: number) => band(CY - 15, 5, m[1], dx) + band(CY - 7, 4.5, m[3], dx) + band(CY + 1, 6, m[1], dx) + band(CY + 10, 4, m[3], dx);
    return `<clipPath id="jove"><circle cx="${CX}" cy="${CY}" r="${r - 0.4}"/></clipPath>` + circle(CX, CY, r, "url(#b)", ink) +
      group('clip-path="url(#jove)"', part("bands", bands(0) + bands(40) + bands(80)) + part("spot", `<ellipse cx="${CX + 8}" cy="${CY + 6.5}" rx="4.4" ry="2.6" fill="#ff8fc6" stroke="${SHADE}" stroke-width=".5"/>`) +
        hatched("joveShade", `<path d="M${CX + 6} ${CY - 21}A20 20 0 0 1 ${CX + 6} ${CY + 21}A13 21 0 0 0 ${CX + 6} ${CY - 21}Z"/>`, SHADE, 55, 1.2, 0.35, 0.6)) +
      circle(CX, CY, r, "none", ink) + times(4, (i) => part(`io${i}`, circle([CX - 23, CX - 15, CX + 16, CX + 23][i]!, CY + 24, 1.4 + (i % 2) * 0.4, m[4], ink))).join("");
  },
  scene: {
    bands: { frames: "0%{transform:none}100%{transform:translateX(-40px)}" },
    spot: { frames: "0%{transform:none;opacity:1}55%{transform:translateX(-30px);opacity:1}56%{opacity:0;transform:translateX(-30px)}57%{opacity:0;transform:translateX(12px)}62%{opacity:1}100%{transform:none}" },
    ...Object.fromEntries(times(4, (i) => [`io${i}`, move(`${CX}px ${CY}px`, `translateX(${i % 2 ? 6 : -6}px)`, "none")])),
  },
  ms: 3400,
};
/** A neutron star: tiny and dense, held in the loops of its field, sweeping two beams around as a lighthouse. */
const PULSAR: Arcanum = {
  title: "★ L’étoile à neutrons",
  mark: starred,
  picture: (m) =>
    times(3, (i) => `<ellipse cx="${CX}" cy="${CY}" rx="${9 + i * 5}" ry="${18 + i * 4}" fill="none" stroke="${m[3]}" stroke-width=".5" opacity="${0.8 - i * 0.2}" transform="rotate(20 ${CX} ${CY})"/>`).join("") +
    group('clip-path="url(#in)"', part("beams", polygon([[CX, CY], polar(32, -1.25, CX, CY), polar(32, -1.0, CX, CY)], "#fff", 'opacity=".75"') + polygon([[CX, CY], polar(32, -1.25 + Math.PI, CX, CY), polar(32, -1.0 + Math.PI, CX, CY)], "#fff", 'opacity=".75"'))) +
    circle(CX, CY, 6, "url(#b)", ink) + circle(CX - 1.6, CY - 1.6, 1.6, "#fff"),
  scene: { beams: { origin: `${CX}px ${CY}px`, frames: "0%{transform:none}100%{transform:rotate(720deg)}" } },
  ms: 2400,
};
/** The lovers: two eyes that kiss, a heart between them. */
const LOVERS: Arcanum = {
  title: "VI · Les amoureux",
  mark: numbered("VI"),
  picture: () =>
    part("one", eye(36, 52, 10, { gaze: [0.45, -0.1] })) + part("two", eye(60, 52, 10, { fill: LILAC, gaze: [-0.45, -0.1] })) +
    group(`transform="translate(${CX} 31)"`, part("beats", path("M0 8C-9 1-9-6-4-7C-1.5-7.4 0-5 0-5S1.5-7.4 4-7C9-6 9 1 0 8Z", "#ff7fc8", ink))),
  scene: { one: move("36px 62px", "none", "translate(3px,0) rotate(10deg)", "translate(3px,0) rotate(10deg)", "none"), two: move("60px 62px", "none", "translate(-3px,0) rotate(-10deg)", "translate(-3px,0) rotate(-10deg)", "none"), beats: move("0px 0px", "none", "scale(1.4)", "scale(1)", "scale(1.4)", "none") },
  ms: 2400,
};
/** The fool: the eyes of the app under a jester's hat, one of them winking. */
const FOOL: Arcanum = {
  title: "0 · Le fou",
  mark: numbered("0"),
  picture: (m) =>
    part("hat", path("M30 43C24 30 27 22 22 17C33 15 39 24 41 31C43 22 45 17 48 12C51 17 53 22 55 31C57 24 63 15 74 17C69 22 72 30 66 43Q48 36 30 43Z", PURPLE, ink) + path("M41 31C43 22 45 17 48 12C51 17 53 22 55 31L53 39.4Q48 39 43 39.4Z", "url(#b)", ink) + [[22, 17], [48, 12], [74, 17]].map(([x, y]) => circle(x!, y!, 3, m[3], ink)).join("")) +
    eye(38, 54, 10) + part("winks", stroke("M51 56Q59 47 67 56", "#fff", 4.4, 'stroke-linecap="round"')) + sparkle(30, 70, 3.5, LILAC) + sparkle(67, 70, 4, "#fff"),
  scene: { hat: move(`${CX}px 42px`, "rotate(-8deg)", "rotate(8deg)", "rotate(-8deg)", "rotate(6deg)"), winks: move("59px 53px", "scaleY(1.6)", "none", "scaleY(1.6)") },
  ms: 2400,
};
const PACK = [SUN, MOON, STAR, PLANET, TERRA, JUPITER, QUASAR, PULSAR, LOVERS, FOOL];

// ---------------------------------------------------------------- The page
type Tile = { still: string; scene: string; ms: number; label?: string };
const tile = (a: Arcanum, t: Tier, label?: string): Tile => {
  const still = card(METALS[t], a.picture(METALS[t], t), a.mark(METALS[t]));
  return { still, scene: still + played(a.scene, a.ms), ms: a.ms, label };
};
const SECTIONS: [string, string, Tile[]][] = [
  ["Au repos", "Ce que montre chaque disque : le soleil pour l’or, la lune pour le platine, l’étoile pour le diamant.", [tile(SUN, 0, "Or · soleil"), tile(MOON, 1, "Platine · lune"), tile(STAR, 2, "Diamant · étoile")]],
  ...PACK.map((a): [string, string, Tile[]] => [a.title, "", [0, 1, 2].map((t) => tile(a, t as Tier, ["Or", "Platine", "Diamant"][t]))]),
];
writeFileSync(process.argv[2]!, `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Choosy · The arcana, gravure de nuit</title><style>
body{margin:0;padding:24px 16px 60px;background:${INK};color:#f4f2f7;font:15px/1.45 system-ui,sans-serif}main{max-width:980px;margin:auto}h1{font-size:24px;margin:0 0 4px}h1+p{margin:0 0 20px;color:#b9b3c4}
section{padding:16px 18px;border-radius:16px;background:#1a1720;margin-bottom:12px}h2{font-size:17px;margin:0}section p{margin:2px 0 10px;color:#b9b3c4}
.row{display:flex;flex-wrap:wrap;align-items:flex-start;gap:6px}button{all:unset;cursor:pointer;-webkit-tap-highlight-color:transparent;border-radius:14px;padding:6px;transition:background .2s;text-align:center}button:hover{background:#ffffff0d}
.t{width:min(150px,27vw)}.t img{width:100%;aspect-ratio:1;display:block}.t span{display:block;font-size:12px;color:#b9b3c4;margin-top:2px}
.all{all:unset;cursor:pointer;margin-left:auto;padding:8px 14px;border-radius:999px;background:#2a2533;font-weight:600;font-size:13px}.head{display:flex;align-items:baseline;gap:12px}</style>
<main><h1>The arcana · gravure de nuit</h1><p>La gravure, sur une carte couleur de ciel nocturne. Touche ou survole une carte pour l’animer ; « Tout » lance la ligne. Les cartes marquées d’une étoile sont les plus rares.</p>
${SECTIONS.map(([title, text, tiles], r) => `<section><div class="head"><h2>${title}</h2><button class="all" data-row="${r}">Tout</button></div>${text ? `<p>${text}</p>` : ""}<div class="row">${tiles.map((t, i) => `<button class="t" data-row="${r}" data-i="${i}" aria-label="Jouer"><img alt="">${t.label ? `<span>${t.label}</span>` : ""}</button>`).join("")}</div></section>`).join("")}</main>
<script>
const ROWS = ${JSON.stringify(SECTIONS.map(([, , tiles]) => tiles))};
const url = (svg) => "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">' + svg + "<!--" + Math.random() + "--></svg>");
const busy = new Set();
const imgOf = (r, i) => document.querySelector('[data-row="' + r + '"][data-i="' + i + '"] img');
ROWS.forEach((tiles, r) => tiles.forEach((t, i) => (imgOf(r, i).src = url(t.still))));
const play = (r, i) => {
  const key = r + "-" + i;
  if (busy.has(key)) return;
  busy.add(key);
  const t = ROWS[r][i];
  const img = imgOf(r, i);
  img.src = url(t.scene);
  setTimeout(() => { img.src = url(t.still); busy.delete(key); }, t.ms + 60);
};
document.querySelectorAll("button[data-i]").forEach((b) => { const go = () => play(+b.dataset.row, +b.dataset.i); b.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && go()); b.addEventListener("click", go); });
document.querySelectorAll("button.all").forEach((b) => b.addEventListener("click", () => ROWS[+b.dataset.row].forEach((_, i) => play(+b.dataset.row, i))));
</script></html>`);
void grain; void star;
