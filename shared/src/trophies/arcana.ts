/**
 * The arcana: cards engraved in the metal of the record on a ground the colour of the night sky. Each ranking has its own card, always
 * the same; each time the pointer comes, it turns over and another card of the pack shows for a moment.
 */
import { circle, dashes, defs, eye, grain, group, hidden, INK, LILAC, line, linear, outlineOf, part, path, polar, polygon, PURPLE, radial, type Draw, type Ramp, repeat, shadow, sparkle, star, stroke, times, TURN } from "./draw";
import { morph, move, type Scene } from "./scene";

/** The middle of a card, where its picture is. */
const [CX, CY] = [48, 46];
/** The ink of the engraving. */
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

const fleuron = (m: Ramp, x: number, y: number, sx: number, sy: number) => group(`transform="translate(${x} ${y}) scale(${sx} ${sy})"`, stroke("M0 7C0 2 2 0 7 0M2.5 2.5L0 0", m[3], 0.8, 'stroke-linecap="round"') + circle(3.6, 3.6, 0.9, m[3]));
/** Both faces of a card: a frame of metal, a night ground, a double line and fleurons engraved in the metal. */
const blank = (m: Ramp) =>
  defs(linear("b", [m[4], m[2], m[1]]), radial("night", ["#45307a", "#30215a", "#231a42"], [0.5, 0.42], 0.75), shadow("s", 1.5, 1.5, 0.5), '<clipPath id="in"><rect x="25" y="20" width="46" height="54"/></clipPath>') +
  `<rect x="17" y="3" width="62" height="90" rx="6" fill="url(#b)" filter="url(#s)"/><rect x="20" y="6" width="56" height="84" rx="3.5" fill="url(#night)"/>` +
  `<rect x="22.5" y="8.5" width="51" height="79" rx="1.5" fill="none" stroke="${m[2]}" stroke-width="1.1"/><rect x="24.3" y="10.3" width="47.4" height="75.4" fill="none" stroke="${m[2]}" stroke-width=".4" opacity=".8"/>`;
/** The front: rays under the picture, a cartouche above it, a ribbon below. */
const card = (m: Ramp, picture: string, mark: string) => {
  const rays = repeat(48, (i) => stroke(line([polar(16, (i / 48) * TURN, CX, CY), polar(40, (i / 48) * TURN, CX, CY)]), m[3], i % 2 ? 0.25 : 0.45, 'opacity=".35"'));
  return (
    blank(m) + fleuron(m, 25.5, 13, 1, 1) + fleuron(m, 70.5, 13, -1, 1) + fleuron(m, 25.5, 83, 1, -1) + fleuron(m, 70.5, 83, -1, -1) +
    group('clip-path="url(#in)"', part("rays", rays)) + `<path d="M25 20H71M25 74H71" stroke="${m[2]}" stroke-width=".6" opacity=".8"/>` +
    `<rect x="35" y="11.5" width="26" height="7" rx="3.5" fill="#2a1d4c" stroke="${m[2]}" stroke-width=".8"/>` + mark +
    picture +
    path("M27 77H33L31.5 79.5L33 82H27L29 79.5ZM69 77H63L64.5 79.5L63 82H69L67 79.5Z", m[1], `stroke="${SHADE}" stroke-width=".5"`) +
    `<rect x="32" y="76" width="32" height="7" rx=".8" fill="url(#b)" stroke="${SHADE}" stroke-width=".6"/>` + repeat(4, (i) => stroke(`M${37 + i * 6.5} 79.5h${3 + (i % 2)}`, SHADE, 1, 'stroke-linecap="round"'))
  );
};
const ink = `stroke="${SHADE}" stroke-width=".8" stroke-linejoin="round"`;

/**
 * An eye that joy shuts, from below: a cheek comes up as a lid comes down, and they meet on a curve that smiles. Both wait out of the
 * eye, which cuts them. `inside`: its pupil, and all that they cover.
 */
const OUTSIDE = 22;
const joyfulEye = (name: string, x: number, y: number, r: number, fill: string, inside: string) => {
  const seam = `M${x - r - 1} ${y + r * 0.32}Q${x} ${y - r * 0.74} ${x + r + 1} ${y + r * 0.32}`;
  const [wide, low] = [r * 0.57, r * 0.064];
  return `<clipPath id="${name}Ball"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>` + circle(x, y, r, fill) +
    group(`clip-path="url(#${name}Ball)"`, inside +
      part(`${name}Lid`, group(`transform="translate(0 ${-OUTSIDE})"`, path(`${seam}V${y - 30}H${x - r - 1}Z`, fill))) +
      part(`${name}Cheek`, group(`transform="translate(0 ${OUTSIDE})"`, path(`${seam}V${y + 30}H${x - r - 1}Z`, fill))) +
      // Only once it is nearly shut: on its way up, the curve would be a sad mouth.
      hidden(`${name}Smile`, stroke(`M${x - wide} ${y + low}Q${x} ${y - wide} ${x + wide} ${y + low}`, INK, r * 0.17, 'stroke-linecap="round"')));
};
/** Shut from the first moment to the second, in %. It opens a little more slowly than it shuts. */
const joyful = (name: string, from: number, to: number): Scene => ({
  [`${name}Smile`]: { frames: `0%,${from - 2}%{opacity:0}${from}%,${to}%{opacity:1}${to + 2}%,100%{opacity:0}` },
  ...Object.fromEntries(([["Lid", 1], ["Cheek", -1]] as const).map(([piece, way]) => [`${name}${piece}`, { frames: `0%,${from - 5}%{transform:none}${from}%,${to}%{transform:translateY(${way * OUTSIDE}px)}${to + 6}%,100%{transform:none}` }])),
});

/** A card: what marks it at the top, its picture, and what moves in it while it is seen. */
type Arcanum = { mark: (m: Ramp) => string; picture: (m: Ramp) => string; scene: Scene };
/** Each card has its own number, from the nearest thing in the sky to the strangest: moon, planets, stars, quasar, then the
 * lovers and the fool. */
const numbered = (text: string) => (m: Ramp) => numeral(text, CX, 13, 4, m[3], 0.9);

// IV · Le soleil
const SUN: Arcanum = {
  mark: numbered("IV"),
  picture: (m) =>
    [1, 0].map((odd) => part(odd ? "shortRays" : "longRays", repeat(8, (i) => { const a = ((i * 2 + odd) / 16) * TURN; return polygon([polar(13, a - 0.16, CX, CY), polar(odd ? 20 : 26, a, CX, CY), polar(13, a + 0.16, CX, CY)], odd ? LILAC : "url(#b)", ink); }))).join("") +
    circle(CX, CY, 12.5, "url(#b)", ink) + hatched("sunShade", `<circle cx="${CX + 4}" cy="${CY + 4}" r="11"/>`, SHADE, -35, 1.5, 0.35, 0.45) +
    repeat(3, (i) => circle(CX, CY, 4 + i * 2.6, "none", `stroke="${m[1]}" stroke-width=".4" opacity=".7"`)),
  // It breathes: its short rays grow as the long ones draw in.
  scene: {
    longRays: move(`${CX}px ${CY}px`, "scale(.92)", "scale(1.02)", "scale(.92)"),
    shortRays: move(`${CX}px ${CY}px`, "scale(1.14)", "scale(.98)", "scale(1.14)"),
    rays: { frames: "0%,50%,100%{opacity:1}25%,75%{opacity:.45}" },
  },
};
/** The whole moon, known by its seas and craters; its face sways a little, as the moon does seen from here. */
// I · La lune
const MOON: Arcanum = {
  mark: numbered("I"),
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
};
/** The star: eight points of metal around eight of purple, a white heart. It draws the light in, holds it, then bursts. */
// V · L’étoile
const BURST = 40;
const STAR: Arcanum = {
  mark: numbered("V"),
  picture: () => {
    const between = (i: number) => ((i + 0.5) / 8) * TURN;
    return part("glow", circle(CX, CY, 17, LILAC, 'opacity=".22"')) +
      group('clip-path="url(#in)"', [0, 1].map((i) => hidden(`wave${i}`, circle(CX, CY, 20, "none", `stroke="${i ? LILAC : "#fff"}" stroke-width="${i ? 1.6 : 0.9}"`))).join("") +
        times(8, (i) => hidden(`mote${i % 2}`, sparkle(...polar(31, between(i), CX, CY), i % 2 ? 2 : 2.8, i % 2 ? LILAC : "#fff"))).join("") +
        times(8, (i) => hidden(`spark${i % 2}`, sparkle(...polar(12, between(i), CX, CY), i % 2 ? 2.6 : 3.6, i % 2 ? "#fff" : LILAC))).join("")) +
      part("star", star(CX, CY, 25, "url(#b)", 8, 0.42).replace("/>", ` ${ink}/>`) + part("starHeart", star(CX, CY, 13, PURPLE, 8, 0.42).replace("/>", ` ${ink}/>`) + circle(CX, CY, 3, "#fff"))) +
      hidden("flare", star(CX, CY, 27, "#fff", 4, 0.07) + circle(CX, CY, 6, "#fff", 'opacity=".7"')) +
      part("twinkles", sparkle(29, 26, 5, LILAC) + sparkle(67, 26, 5, LILAC) + sparkle(66, 66, 3, "#fff") + sparkle(30, 66, 2.6, "#fff"));
  },
  scene: {
    // Light falls into it, in two flights, as it gathers itself.
    ...Object.fromEntries([0, 1].map((i) => [`mote${i}`, { origin: `${CX}px ${CY}px`, frames: `0%,${17 + i * 5}%{opacity:0;transform:scale(1.05);animation-timing-function:ease-in}${22 + i * 5}%{opacity:1;animation-timing-function:ease-in}${33 + i * 5}%,100%{opacity:0;transform:scale(.12)}` }])),
    star: { origin: `${CX}px ${CY}px`, frames: `0%,17%{transform:none}36%{transform:scale(.8)}${BURST - 1}%{transform:scale(.78);animation-timing-function:ease-out}${BURST + 4}%{transform:scale(1.14)}${BURST + 11}%{transform:scale(.96)}${BURST + 18}%{transform:scale(1.03)}${BURST + 25}%,100%{transform:none}` },
    starHeart: { origin: `${CX}px ${CY}px`, frames: `0%,17%{transform:none}${BURST - 1}%{transform:scale(.7);animation-timing-function:ease-out}${BURST + 5}%{transform:scale(1.3)}${BURST + 16}%{transform:scale(.94)}${BURST + 25}%,100%{transform:none}` },
    glow: { origin: `${CX}px ${CY}px`, frames: `0%,17%{transform:none;opacity:1}${BURST - 1}%{transform:scale(.6);opacity:.5;animation-timing-function:ease-out}${BURST + 5}%{transform:scale(1.7);opacity:2}${BURST + 26}%,100%{transform:none;opacity:1}` },
    // Then it all comes out at once: a flash in a cross, two waves, sparks between the points.
    flare: { origin: `${CX}px ${CY}px`, frames: `0%,${BURST - 1}%{opacity:0;transform:scale(.1);animation-timing-function:ease-out}${BURST + 3}%{opacity:1;transform:scale(1.15)}${BURST + 14}%,100%{opacity:0;transform:scale(.75)}` },
    ...Object.fromEntries([0, 1].map((i) => [`wave${i}`, { origin: `${CX}px ${CY}px`, frames: `0%,${BURST + i * 4}%{opacity:0;transform:scale(.3);animation-timing-function:ease-out}${BURST + 1 + i * 4}%{opacity:1;transform:scale(.4);animation-timing-function:ease-out}${BURST + 22 + i * 4}%,100%{opacity:0;transform:scale(1.9)}` }])),
    ...Object.fromEntries([0, 1].map((i) => [`spark${i}`, { origin: `${CX}px ${CY}px`, frames: `0%,${BURST}%{opacity:0;transform:none;animation-timing-function:ease-out}${BURST + 2}%{opacity:1}${BURST + 15 + i * 5}%{opacity:1;transform:scale(${2.1 - i * 0.35})}${BURST + 34 + i * 4}%,100%{opacity:0;transform:scale(${2.3 - i * 0.35})}` }])),
    twinkles: { frames: `0%,17%{opacity:1}34%,${BURST}%{opacity:.1}${BURST + 6}%{opacity:1}62%{opacity:.35}70%,100%{opacity:1}` },
  },
};
// II · Saturne
const PLANET: Arcanum = {
  mark: numbered("II"),
  picture: (m) => {
    const ring = (sweep: 0 | 1) => stroke(`M${CX - 27} ${CY}A27 8 0 0 ${sweep} ${CX + 27} ${CY}`, "url(#b)", 2.4) + stroke(`M${CX - 23} ${CY}A23 6.5 0 0 ${sweep} ${CX + 23} ${CY}`, LILAC, 0.8);
    return group(`transform="rotate(-18 ${CX} ${CY})"`,
      ring(1) + circle(CX, CY, 15, "url(#b)", ink) + hatched("bands", `<circle cx="${CX}" cy="${CY}" r="15"/>`, SHADE, 0, 3, 0.9, 0.35) + hatched("planetShade", `<circle cx="${CX + 6}" cy="${CY + 6}" r="13"/>`, SHADE, -35, 1.3, 0.35, 0.5) + ring(0)) +
      part("moonlet", circle(CX + 22, CY - 20, 3.2, m[3], ink));
  },
  scene: { moonlet: { origin: `${CX}px ${CY}px`, frames: "0%{transform:none}100%{transform:rotate(-360deg)}" } },
};
/** A quasar: a blinding heart, a disc of matter around it seen almost edge on, and two jets along its axis. The disc is drawn in two
 * halves, the far one before the heart and the near one after it. The matter goes round: one way behind, the other way in front, and
 * the faster the closer. */
// VII · Le quasar
const [OUT, IN] = [[24, 7.6], [9.6, 2.7]] as const;
/** What turns in the disc: how far from the heart, from 0 to 1, how many times it goes round, and its dashes, for a ring 60 long. */
const FLOWS = [[0.2, 3, "4 2"], [0.5, 2, "3 2"], [0.8, 1, "4 1"], [0.35, 3, "2 18"], [0.65, 2, "1.5 28.5"]] as const;
const flowAt = (t: number) => [IN[0] + (OUT[0] - IN[0]) * t, IN[1] + (OUT[1] - IN[1]) * t] as const;
const QUASAR: Arcanum = {
  mark: numbered("VII"),
  picture: (m) => {
    // A jet: narrow at the heart, wider and fainter as it goes, gone before the frame.
    const jet = (way: 1 | -1) => polygon([[CX - 0.8, CY], [CX - 3.6, CY + way * 25], [CX + 3.6, CY + way * 25], [CX + 0.8, CY]], "url(#jet)") + stroke(`M${CX} ${CY}V${CY + way * 23}`, "url(#jet)", 0.9) +
      times(3, (i) => hidden(`${way < 0 ? "up" : "down"}${i}`, circle(CX, CY + way * 7, 1.2, "#fff"))).join("");
    const half = (isNear: boolean) => {
      const sweep = isNear ? 0 : 1;
      const rim = ([rx, ry]: readonly [number, number]) => `M${CX - rx} ${CY}A${rx} ${ry} 0 0 ${sweep} ${CX + rx} ${CY}`;
      // Whole rings, of which only this half shows: what leaves one half enters the other.
      const ring = ([t, , parts]: (typeof FLOWS)[number], i: number) => {
        const [rx, ry] = flowAt(t);
        const look = i < 3 ? `stroke="${SHADE}" stroke-width="0.45"` : `stroke="${m[4]}" stroke-width="${i === 3 ? 1 : 1.2}"`;
        return part(`flow${i}`, `<ellipse cx="${CX}" cy="${CY}" rx="${rx}" ry="${ry}" fill="none" ${look} stroke-linecap="round" ${dashes(parts, 60, rx, ry)}/>`);
      };
      return path(`${rim(OUT)}L${CX + IN[0]} ${CY}A${IN[0]} ${IN[1]} 0 0 ${1 - sweep} ${CX - IN[0]} ${CY}Z`, "url(#b)") +
        (isNear ? "" : path(`${rim(OUT)}L${CX + IN[0]} ${CY}A${IN[0]} ${IN[1]} 0 0 ${1 - sweep} ${CX - IN[0]} ${CY}Z`, SHADE, 'opacity=".42"')) +
        group(`clip-path="url(#${isNear ? "near" : "far"})"`,
          FLOWS.map(ring).join("")) +
        stroke(rim(OUT) + rim(IN), SHADE, 0.8);
    };
    return defs(`<linearGradient id="jet" gradientUnits="userSpaceOnUse" x1="0" y1="${CY}" x2="0" y2="${CY - 25}" spreadMethod="reflect"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="${LILAC}" stop-opacity=".9"/><stop offset="1" stop-color="${LILAC}" stop-opacity="0"/></linearGradient>` +
        `<clipPath id="far"><rect x="0" y="0" width="96" height="${CY}"/></clipPath><clipPath id="near"><rect x="0" y="${CY}" width="96" height="50"/></clipPath>`, radial("blaze", ["#fff", "#fff", m[3]], [0.5, 0.45], 0.55)) +
      part("halo", circle(CX, CY, 14, LILAC, 'opacity=".2"')) +
      group(`transform="rotate(-14 ${CX} ${CY})"`, half(false) + jet(-1) + jet(1) + part("heart", circle(CX, CY, 6.6, "url(#blaze)", ink)) + half(true)) +
      sparkle(31, 28, 2.2, "#fff") + sparkle(66, 67, 2, LILAC);
  },
  scene: {
    ...Object.fromEntries(FLOWS.map(([t, turns], i) => [`flow${i}`, { frames: `0%{stroke-dashoffset:0;animation-timing-function:linear}100%{stroke-dashoffset:${turns * outlineOf(...flowAt(t))}}` }])),
    ...Object.fromEntries(times(3, (i) => [["up", -1] as const, ["down", 1] as const].map(([name, way]) => [`${name}${i}`, { frames: `0%,${i * 22}%{transform:none;opacity:0}${i * 22 + 4}%{opacity:1}${i * 22 + 40}%,100%{transform:translateY(${way * 16}px);opacity:0}` }])).flat()),
    halo: move(`${CX}px ${CY}px`, "scale(1.25)", "none", "scale(1.25)"),
  },
};
/** Jupiter: its bands, its great storm turning where two of them meet, and its four moons going to and fro along their orbit, seen edge on. */
// III · Jupiter
const JUPITER: Arcanum = {
  mark: numbered("III"),
  picture: (m) => {
    const r = 17;
    const band = (y: number, h: number, fill: string, dx: number) => path(`M${CX - r - 40 + dx} ${y}${times(8, (i) => `q5 ${i % 2 ? 1.2 : -1.2} 10 0`).join("")}V${y + h}H${CX - r - 40 + dx}Z`, fill);
    const bands = (dx: number) => band(CY - 13, 4, m[1], dx) + band(CY - 6, 3.5, m[3], dx) + band(CY + 1, 5, m[1], dx) + band(CY + 9, 3, m[3], dx);
    // The storm: an oval ringed with light, its winds flowing round inside it.
    const storm = `<ellipse cx="${CX + 6}" cy="${CY + 3.5}" rx="5" ry="2.9" fill="${m[3]}" opacity=".85"/><ellipse cx="${CX + 6}" cy="${CY + 3.5}" rx="3.9" ry="2.1" fill="${m[0]}"/>` +
      part("winds", `<ellipse cx="${CX + 6}" cy="${CY + 3.5}" rx="2.7" ry="1.3" fill="none" stroke="${m[4]}" stroke-width=".55" stroke-linecap="round" stroke-dasharray="3.2 1.6"/>`);
    const tilt = -14;
    const along = (d: number) => polar(d, (tilt * Math.PI) / 180, CX, CY);
    const MOONS = [[-24, 1.4], [-19.8, 1.8], [19.8, 1.5], [24, 1.9]] as const;
    return group(`transform="rotate(${tilt} ${CX} ${CY})"`, stroke(`M${CX - 30} ${CY}H${CX + 30}`, m[3], 0.4, 'opacity=".5" stroke-dasharray="1 1.5"')) +
      `<clipPath id="jove"><circle cx="${CX}" cy="${CY}" r="${r - 0.4}"/></clipPath>` + circle(CX, CY, r + 2.5, LILAC, 'opacity=".15"') + circle(CX, CY, r, "url(#b)", ink) +
      group('clip-path="url(#jove)"', part("bands", bands(0) + bands(40) + bands(80)) + part("storm", storm) +
        hatched("joveShade", `<path d="M${CX + 5} ${CY - 18}A17 17 0 0 1 ${CX + 5} ${CY + 18}A11 18 0 0 0 ${CX + 5} ${CY - 18}Z"/>`, SHADE, 55, 1.2, 0.35, 0.6)) +
      circle(CX, CY, r, "none", ink) +
      MOONS.map(([d, size], i) => { const [x, y] = along(d); return part(`moon${i}`, circle(x, y, size, m[4], ink)); }).join("");
  },
  scene: {
    bands: { frames: "0%{transform:none}100%{transform:translateX(-20px)}" },
    storm: { frames: "0%{transform:none}100%{transform:translateX(-9px)}" },
    winds: { frames: "0%{stroke-dashoffset:0}100%{stroke-dashoffset:24}" },
    // Each moon goes along its orbit, towards the planet or away from it, as they are seen from here.
    ...Object.fromEntries([-4, 3.5, -3.5, 4].map((d, i) => { const a = (-14 * Math.PI) / 180; return [`moon${i}`, move(`${CX}px ${CY}px`, `translate(${(d * Math.cos(a)).toFixed(1)}px,${(d * Math.sin(a)).toFixed(1)}px)`, "none")]; })),
  },
};
/**
 * A neutron star: tiny, dense, held in the cage of its magnetic field. Its two beams leave from its magnetic poles, which are not on the
 * axis it spins on, so that they sweep the sky as a lighthouse does. All of it is really turned, in space, then drawn as seen from a
 * little above: once a turn a beam passes in front of us, and it flashes.
 */
// VI · L’étoile à neutrons
type Space = readonly [x: number, y: number, z: number];
const SPINS = 2;
/** How many moments of a scene are computed; what is between two is a straight line. */
const MOMENTS = 56;
/** From the frame of its magnetic poles, `y` going up, to the one of the card, at this part of the scene. `z` comes to us. */
const inSpace = ([x, y, z]: Space, t: number): Space => {
  const [tilt, spin, above] = [-0.55, t * SPINS * TURN, 0.45];
  const [x1, y1] = [x * Math.cos(tilt) + y * Math.sin(tilt), y * Math.cos(tilt) - x * Math.sin(tilt)];
  const [x2, z2] = [x1 * Math.cos(spin) + z * Math.sin(spin), z * Math.cos(spin) - x1 * Math.sin(spin)];
  return [x2, y1 * Math.cos(above) - z2 * Math.sin(above), z2 * Math.cos(above) + y1 * Math.sin(above)];
};
/** What is nearer is larger. */
const seenFrom = ([x, y, z]: Space): [number, number] => { const near = 90 / (90 - z); return [CX + x * near, CY - y * near]; };
/** The lines of a dipole, r = L sin²θ: how large each is, and where around the magnetic axis, in quarters of a turn. */
const FIELD = [[[11, 0], [11, 2], [17, 1], [17, 3], [25, 0], [25, 2]], [[17, 0], [17, 2], [25, 1], [25, 3]]].map((lines) =>
  lines.map(([size, quarter]) => {
    const [round, start] = [(quarter! / 4) * TURN, Math.asin(Math.sqrt(4.5 / size!))];
    return times(13, (k): Space => { const a = start + ((Math.PI - 2 * start) * k) / 12; const r = size! * Math.sin(a) ** 2; return [r * Math.sin(a) * Math.cos(round), r * Math.cos(a), r * Math.sin(a) * Math.sin(round)]; });
  }));
/** Curves, not segments: every other point is where a curve ends, the one between is what it goes through halfway. */
const fieldAt = (kind: number, t: number) =>
  FIELD[kind]!.map((loop) => {
    const seen = loop.map((point) => seenFrom(inSpace(point, t)));
    const written = (point: readonly number[]) => point.map((n) => n.toFixed(1)).join(" ");
    return `M${written(seen[0]!)}` + times((seen.length - 1) / 2, (k) => {
      const [from, through, to] = [seen[2 * k]!, seen[2 * k + 1]!, seen[2 * k + 2]!];
      return `Q${written([0, 1].map((axis) => 2 * through[axis]! - (from[axis]! + to[axis]!) / 2))} ${written(to)}`;
    }).join("");
  }).join("");
const poleAt = (way: 1 | -1, r: number, t: number) => inSpace([0, way * r, 0], t);
/** How a beam drawn along the x axis, `BEAM` long, is turned, shortened and widened to be the one we see. It starts on the surface, at its
 * pole: as it goes behind the star, or comes out, its foot is right on the edge, so that nothing jumps. */
const BEAM = 27;
const RADIUS = 5.4;
const beamAt = (way: 1 | -1, t: number) => {
  const end = poleAt(way, RADIUS + BEAM, t);
  const [[x0, y0], [x, y]] = [seenFrom(poleAt(way, RADIUS, t)), seenFrom(end)];
  // Its angle never goes all the way round: it swings from side to side.
  const angle = Math.atan2(x - CX, (CY - y) * way) * way - (way * TURN) / 4;
  return `transform:translate(${(x0 - CX).toFixed(2)}px,${(y0 - CY).toFixed(2)}px) rotate(${((angle * 360) / TURN).toFixed(1)}deg) scale(${(Math.hypot(x - x0, y - y0) / BEAM).toFixed(3)},${(90 / (90 - end[2])).toFixed(2)})`;
};
/** How much of a pole shows, from 0 on the edge of the star, and behind it, to 1. */
const showing = (way: 1 | -1, t: number) => Math.min(1, Math.max(0, poleAt(way, 1, t)[2] * 3));
/** From 0, across or away from us, to 1, straight to us. */
const facing = (way: 1 | -1, t: number) => Math.max(0, poleAt(way, 1, t)[2]);
/** Stars that light up as a beam passes over them. */
const SWEPT = [[31, 30, 3], [65, 30, 2.6], [31, 64, 2.4], [66, 61, 3]] as const;
const sweptAt = (x: number, y: number, t: number) =>
  Math.max(...([1, -1] as const).map((way) => { const [px, py] = seenFrom(poleAt(way, 30, t)); const [a, b] = [Math.atan2(py - CY, px - CX), Math.atan2(y - CY, x - CX)]; return Math.exp(-(((((a - b) % TURN) + TURN * 1.5) % TURN - TURN / 2) ** 2) / 0.05) * Math.min(1, Math.hypot(px - CX, py - CY) / 20); }));
const inMoments = (at: (t: number) => string) => ({ origin: `${CX}px ${CY}px`, frames: times(MOMENTS + 1, (i) => `${((i / MOMENTS) * 100).toFixed(2)}%{${at(i / MOMENTS)};animation-timing-function:linear}`).join("") });
const PULSAR: Arcanum = {
  mark: numbered("VI"),
  picture: (m) => {
    const beams = ([1, -1] as const).map((way) =>
      `<g class="beam${way > 0 ? "North" : "South"}" style="transform-origin:${CX}px ${CY}px;${beamAt(way, 0)}">` +
      path(`M${CX} ${CY - 1.6}L${CX + BEAM} ${CY - 5.4}V${CY + 5.4}L${CX} ${CY + 1.6}Z`, "url(#beam)", 'opacity=".75"') + path(`M${CX} ${CY - 0.7}L${CX + BEAM} ${CY - 1.2}V${CY + 1.2}L${CX} ${CY + 0.7}Z`, "url(#beam)") + "</g>");
    // Behind the star, they are always there. In front of it, only what crosses its disc is drawn again, when they come to us.
    const inFront = beams.map((beam, i) => group(`class="near${i ? "South" : "North"}" opacity="${showing(i ? -1 : 1, 0).toFixed(2)}"`, beam)).join("");
    const caps = ([1, -1] as const).map((way) => { const [x, y] = poleAt(way, 4.2, 0); return group(`class="cap${way > 0 ? "North" : "South"}" opacity="${showing(way, 0).toFixed(2)}"`, circle(CX + x, CY - y, 1.5, "#fff")); }).join("");
    return defs(`<linearGradient id="beam" gradientUnits="userSpaceOnUse" x1="${CX}" y1="0" x2="${CX + BEAM}" y2="0"><stop offset="0" stop-color="#fff"/><stop offset=".42" stop-color="${LILAC}" stop-opacity=".9"/><stop offset=".95" stop-color="${LILAC}" stop-opacity="0"/></linearGradient><clipPath id="disc"><circle cx="${CX}" cy="${CY}" r="${RADIUS + 0.4}"/></clipPath>`, radial("aura", ["#fff", LILAC, LILAC], [0.5, 0.5], 0.5)) +
      SWEPT.map(([x, y, r], i) => part(`swept${i}`, sparkle(x, y, r, i % 2 ? LILAC : "#fff"))).join("") +
      group('clip-path="url(#in)"',
        beams.join("") +
        `<path id="fieldOut" d="${fieldAt(1, 0)}" fill="none" stroke="${LILAC}" stroke-width=".5" stroke-linejoin="round" opacity=".6"/><path id="fieldIn" d="${fieldAt(0, 0)}" fill="none" stroke="${m[3]}" stroke-width=".55" stroke-linejoin="round" opacity=".9"/>` +
        part("aura", circle(CX, CY, 10, "url(#aura)", 'opacity=".35"')) +
        circle(CX, CY, RADIUS, "url(#b)", ink) + hatched("pulsarShade", `<circle cx="${CX + 2}" cy="${CY + 2}" r="4.6"/>`, SHADE, -35, 1, 0.3, 0.55) + caps +
        group('clip-path="url(#disc)"', inFront) + hidden("flash", circle(CX, CY, 9, "#fff")));
  },
  scene: {
    fieldIn: morph(MOMENTS, (t) => fieldAt(0, t)),
    fieldOut: morph(MOMENTS, (t) => fieldAt(1, t)),
    ...Object.fromEntries(([1, -1] as const).flatMap((way) => {
      const pole = way > 0 ? "North" : "South";
      return [
        [`beam${pole}`, inMoments((t) => beamAt(way, t))],
        [`near${pole}`, inMoments((t) => `opacity:${showing(way, t).toFixed(2)}`)],
        [`cap${pole}`, inMoments((t) => { const [[x, y], [x0, y0]] = [poleAt(way, 4.2, t), poleAt(way, 4.2, 0)]; return `opacity:${showing(way, t).toFixed(2)};transform:translate(${(x - x0).toFixed(1)}px,${(y0 - y).toFixed(1)}px)`; })],
      ];
    })),
    aura: inMoments((t) => `transform:scale(${(1 + 0.9 * facing(1, t) ** 6).toFixed(2)})`),
    flash: inMoments((t) => { const f = facing(1, t) ** 14; return `opacity:${(0.85 * f).toFixed(2)};transform:scale(${(0.6 + 1.1 * f).toFixed(2)})`; }),
    ...Object.fromEntries(SWEPT.map(([x, y], i) => [`swept${i}`, { ...inMoments((t) => { const lit = sweptAt(x, y, t) - sweptAt(x, y, 0); return `opacity:${Math.min(1, 1 + lit).toFixed(2)};transform:scale(${(1 + 0.9 * Math.max(0, lit)).toFixed(2)})`; }), origin: `${x}px ${y}px` }])),
  },
};
/** The lovers: two eyes of the app under a heart. Shy, they look away, then glance back, jump into each other's arms and kiss, eyes shut
 * for joy; when they open again, they have hearts for pupils. */
// VIII · Les amoureux
const HEART = "M0 8C-9 1-9-6-4-7C-1.5-7.4 0-5 0-5S1.5-7.4 4-7C9-6 9 1 0 8Z";
const PINK = "#ff7fc8";
const KISS = 47;
const LOVERS: Arcanum = {
  mark: numbered("VIII"),
  picture: (m) => {
    const [y, r] = [53, 9.4];
    const lover = (name: string, x: number, fill: string, towards: 1 | -1) => {
      return part(`${name}Shadow`, `<ellipse cx="${x}" cy="64.5" rx="7" ry="1.3" fill="${SHADE}" opacity=".35"/>`) +
        part(name, joyfulEye(name, x, y, r, fill,
          part(`${name}Gaze`, circle(x + towards * 4.2, y - 0.9, 3.8, INK) + circle(x + towards * 4.2 - 1.1, y - 2.1, 1.3, "#fff")) +
          hidden(`${name}Love`, group(`transform="translate(${x + towards * 1.6} ${y - 0.2}) scale(.72)"`, path(HEART, PINK, `stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"`) + stroke("M-5.2-4.3Q-6.5-1.5-3.5 1.6", "#fff", 1.2, 'stroke-linecap="round"')))) +
          circle(x, y, 9.6, "none", ink));
    };
    return circle(CX, 31, 10, LILAC, 'opacity=".18"') + part("beads", repeat(12, (i) => circle(...polar(11.5, (i / 12) * TURN, CX, 31), 0.65, m[3]))) +
      times(6, (i) => hidden(`petal${i}`, group(`transform="translate(${CX} 47) scale(${i % 2 ? 0.26 : 0.36})"`, path(HEART, i % 2 ? LILAC : PINK)))).join("") +
      group(`transform="translate(${CX} 31.5)"`, part("beats", path(HEART, PINK, ink) + stroke("M-5.2-4.3Q-6.5-1.5-3.5 1.6", "#fff", 0.9, 'stroke-linecap="round" opacity=".8"'))) +
      lover("one", 36, PURPLE, 1) + lover("two", 60, LILAC, -1);
  },
  scene: {
    ...Object.fromEntries(([["one", 36, 1], ["two", 60, -1]] as const).flatMap(([name, x, way]) => {
      // The second one is a little later in all it does, until the kiss.
      const late = way < 0 ? 2 : 0;
      return [
        // It crouches, jumps, is squashed against the other, stays there, then falls back softly.
        [name, { origin: `${x}px 62px`, frames: `0%,${34 + late}%{transform:none}${39 + late / 2}%{transform:translateX(${way * -1.4}px) scale(1.1,.86);animation-timing-function:ease-out}${KISS - 3}%{transform:translate(${way * 1.4}px,-6px) scale(.94,1.08);animation-timing-function:ease-in}${KISS}%{transform:translate(${way * 3.4}px,0) scale(.88,1.06)}${KISS + 4}%{transform:translate(${way * 3.1}px,0) scale(.97,1.01)}${KISS + 8}%{transform:translate(${way * 3.4}px,0) scale(.91,1.04)}${KISS + 15}%{transform:translate(${way * 3}px,0) scale(.96,1.01)}${KISS + 22}%{transform:translateX(${way * 0.8}px) scale(1.03,.97)}${KISS + 27}%,100%{transform:none}` }],
        [`${name}Shadow`, { origin: `${x}px 64px`, frames: `0%,38%{transform:none}${KISS - 3}%{transform:translateX(${way * 1.4}px) scale(.6)}${KISS}%,${KISS + 15}%{transform:translateX(${way * 3}px)}${KISS + 27}%,100%{transform:none}` }],
        // Away and up, a glance, away again, then they dare.
        [`${name}Gaze`, { frames: `0%,${15 + late}%{transform:none}${18 + late}%,${23 + late}%{transform:translate(${way * -8.2}px,-3px)}${25 + late}%,${27 + late}%{transform:translate(${way * -1}px,1px)}${29 + late}%,${32 + late}%{transform:translate(${way * -7.6}px,2.6px)}${35 + late}%,${KISS + 2}%{transform:none;opacity:1}${KISS + 3}%,92%{transform:none;opacity:0}93%,100%{opacity:1}` }],
        ...Object.entries(joyful(name, KISS, KISS + 15)),
        [`${name}Love`, { origin: `${x + way * 1.6}px 53px`, frames: `0%,${KISS + 2}%{opacity:0;transform:none}${KISS + 3}%,${KISS + 15}%{opacity:1;transform:scale(.8)}${KISS + 21}%{transform:scale(1.18)}${KISS + 25}%{transform:scale(.94)}${KISS + 29}%{transform:scale(1.12)}${KISS + 33}%,86%{opacity:1;transform:none}92%{opacity:1;transform:scale(.5)}93%,100%{opacity:0}` }],
      ];
    })),
    // The heart holds its breath, then leaps at the kiss.
    beats: { origin: "0px 2px", frames: `0%,${KISS - 9}%{transform:none}${KISS - 1}%{transform:scale(.8);animation-timing-function:ease-out}${KISS + 4}%{transform:scale(1.4)}${KISS + 10}%{transform:scale(1.02)}${KISS + 15}%{transform:scale(1.24)}${KISS + 22}%{transform:none}${KISS + 27}%{transform:scale(1.12)}${KISS + 32}%,100%{transform:none}` },
    beads: { origin: `${CX}px 31px`, frames: `0%,${KISS - 1}%{transform:none;opacity:1;animation-timing-function:ease-out}${KISS + 6}%{transform:scale(1.35);opacity:.5}${KISS + 20}%,100%{transform:none;opacity:1}` },
    // Small hearts leave the kiss on both sides, up then away.
    ...Object.fromEntries(times(6, (i) => {
      const side = i % 2 ? 1 : -1;
      const [far, at] = [side * (7 + Math.floor(i / 2) * 6), KISS + Math.floor(i / 2) * 3];
      return [`petal${i}`, { origin: `${CX}px 47px`, frames: `0%,${at}%{opacity:0;transform:none;animation-timing-function:ease-out}${at + 2}%{opacity:1;animation-timing-function:ease-out}${at + 12}%{opacity:1;transform:translate(${far}px,${-7 - i}px) rotate(${side * 18}deg)}${at + 24}%,100%{opacity:0;transform:translate(${far * 1.25}px,${-13 - i}px) rotate(${side * 30}deg)}` }];
    })),
  },
};
/** The fool: the eyes of the app under a jester's cap of three points with their bells, a ruff at the neck; one eye winks. */
// IX · Le fou
const FOOL: Arcanum = {
  mark: numbered("IX"),
  picture: (m) => {
    const SIDE = "M31 45C29 39 28 35 27 30C33 30 38 33 42 41L40 45Z";
    const MIDDLE = "M40 45L42 41C43 35 45 29 48 23C51 29 53 35 54 41L56 45Z";
    const mirrored = (content: string) => group(`transform="translate(96 0) scale(-1 1)"`, content);
    const side = path(SIDE, PURPLE, ink) + hatched("foolShade", `<path d="${SIDE}"/>`, SHADE, 50, 1.3, 0.35, 0.45);
    const bell = (name: string, x: number, y: number) => part(name, circle(x, y, 2.6, "url(#b)", ink) + stroke(`M${x - 1.2} ${y + 0.8}h2.4`, SHADE, 0.5));
    const ruff = times(6, (i) => polygon([[30 + i * 6, 65], [33 + i * 6, 72], [36 + i * 6, 65]], i % 2 ? "url(#b)" : LILAC, ink)).join("") + times(6, (i) => circle(33 + i * 6, 72.4, 0.9, m[3])).join("");
    return part("cap", side + mirrored(path(SIDE, PURPLE, ink)) + path(MIDDLE, "url(#b)", ink) + hatched("foolMiddle", `<path d="${MIDDLE}"/>`, SHADE, -40, 1.6, 0.3, 0.35) +
        `<rect x="30" y="43.5" width="36" height="4.5" rx="2.2" fill="url(#b)" ${ink}/>` + times(5, (i) => polygon([[36 + i * 6, 44.6], [37.4 + i * 6, 45.75], [36 + i * 6, 46.9], [34.6 + i * 6, 45.75]], PURPLE)).join("") +
        bell("bellLeft", 27, 30) + bell("bellTop", 48, 23) + bell("bellRight", 69, 30)) +
      ruff + eye(40, 56, 7, { gaze: [0.35, -0.1] }) + part("wink", joyfulEye("wink", 56, 56, 7, PURPLE, eye(56, 56, 7, { gaze: [0.35, -0.1] }))) +
      sparkle(29, 57, 2.4, LILAC) + sparkle(67, 58, 2.2, "#fff");
  },
  scene: {
    cap: move(`${CX}px 48px`, "rotate(-7deg)", "rotate(6deg)", "rotate(-5deg)", "rotate(3deg)"),
    bellLeft: move("30px 33px", "rotate(25deg)", "rotate(-20deg)", "rotate(18deg)", "rotate(-10deg)"),
    bellTop: move("48px 27px", "rotate(-22deg)", "rotate(22deg)", "rotate(-16deg)", "rotate(10deg)"),
    bellRight: move("66px 33px", "rotate(-25deg)", "rotate(20deg)", "rotate(-18deg)", "rotate(10deg)"),
    // One eye shuts for joy, squeezed by its cheek, while the cap leans to its side.
    ...joyful("wink", 44, 58),
    wink: { origin: "56px 62px", frames: "0%,38%{transform:none}44%{transform:scale(1.08,.9)}49%,58%{transform:scale(1.03,.96)}65%{transform:scale(.97,1.05)}71%,100%{transform:none}" },
  },
};

/** From I to IX. The last two, the lovers and the fool, are rare. */
const PACK = [MOON, PLANET, JUPITER, SUN, STAR, PULSAR, QUASAR, LOVERS, FOOL] as const;
const [LOVERS_AT, FOOL_AT] = [7, 8];
/** Cards as likely as one another. */
const COMMON = 7;
/** The rare card that this chance, from 0 to 1, draws, if any. */
const rareCard = (chance: number) => (chance < 1 / 40 ? FOOL_AT : chance < 1 / 40 + 1 / 20 ? LOVERS_AT : undefined);
/** Without a ranking, the model of the skin: the moon, Saturn and the quasar. */
const MODELS = [0, 1, 6] as const;
/** The card of a ranking comes from its number alone: it is still the same once the skin was taken off and put back. */
const cardAt = (ranking: number, tier: 0 | 1 | 2) => (ranking ? (rareCard(grain(ranking, 5)) ?? Math.floor(grain(ranking, 11) * COMMON)) : MODELS[tier]);
export const tarot: Draw = (m, t, ranking) => { const { picture, mark } = PACK[cardAt(ranking, t)]!; return card(m, picture(m), mark(m)); };

let last = 0;
/** The next card to show, never the one at rest. The common ones never come twice in a row, nor twice among three side by side. */
export const drawFrom = (chance: number, ranking: number, tier: 0 | 1 | 2) => {
  const own = cardAt(ranking, tier);
  const rare = rareCard(chance);
  if (rare !== undefined && rare !== own) return tarotPack[rare]!;
  last = (last + (chance < 0.5 ? 1 : 2)) % COMMON;
  if (last === own) last = (last + 1) % COMMON;
  return tarotPack[last]!;
};

/** When the card is seen from the side, as `reveal` turns it: what it shows changes there. */
const EDGES = [5, 15, 82, 92] as const;
const seen = (...spans: (readonly [number, number])[]) => ({
  frames: `0%{opacity:0;animation-timing-function:step-end}${spans.map(([from, to]) => `${from}%{opacity:1;animation-timing-function:step-end}${to}%{opacity:0;animation-timing-function:step-end}`).join("")}100%{opacity:0}`,
});

/** The middle of the back, which has neither cartouche nor ribbon to make room for. */
const CENTRE = 48;
/** The back of every card: waves, as scales over the whole of it, around a star. */
const back = (m: Ramp) =>
  blank(m) + '<clipPath id="whole"><rect x="24.5" y="10.5" width="47" height="75"/></clipPath>' + group('clip-path="url(#whole)"',
    times(12, (row) => times(6, (i) => { const [x, y] = [25 + i * 10 + (row % 2 ? 0 : -5), 14 + row * 7]; return [6, 4, 2].map((r, k) => circle(x, y, r, k === 1 ? "#4a2f8a" : "#2a1d4c", `stroke="${m[k ? 2 : 3]}" stroke-width="${k ? 0.35 : 0.6}"`)).join(""); }).join("")).join("") +
    circle(CX, CENTRE, 11.5, "#2a1d4c", `stroke="${m[3]}" stroke-width="1"`) + circle(CX, CENTRE, 9.8, "none", `stroke="${m[2]}" stroke-width=".4"`) + star(CX, CENTRE, 8.6, "url(#b)", 8, 0.42) + star(CX, CENTRE, 4.4, PURPLE, 8, 0.42));

const drawnCard = ({ picture, mark, scene }: Arcanum) => ({
  front: (m: Ramp) => hidden("drawn", card(m, picture(m), mark(m))) + hidden("back", back(m)),
  scene: { ...scene, drawn: seen([EDGES[1], EDGES[3]]), back: seen([EDGES[0], EDGES[1]], [EDGES[2], EDGES[3]]) } as Scene,
});
/** Each card, turning over and moving. */
export const tarotPack = PACK.map(drawnCard);
