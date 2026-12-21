/**
 * The arcana: cards engraved in the metal of the record on a ground the colour of the night sky. Each ranking has its own card, always
 * the same; each time the pointer comes, it turns over and another card of the pack shows for a moment.
 */
import { circle, defs, eye, grain, group, hidden, INK, LILAC, line, linear, part, path, polar, polygon, PURPLE, radial, type Draw, type Ramp, repeat, shadow, sparkle, star, stroke, times, TURN } from "@/lib/trophies/draw";
import { move, type Scene } from "@/lib/trophies/scene";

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

/** An eye that can shut: its lid waits above, cut to the eye, and comes down over the pupil. */
const EYELID = 20;
const liddedEye = (name: string, x: number, y: number, r: number, fill: string, gaze: readonly [number, number]) =>
  `<clipPath id="${name}Ball"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>` + eye(x, y, r, { fill, gaze }) +
  group(`clip-path="url(#${name}Ball)"`, part(`${name}Lid`, group(`transform="translate(0 ${-EYELID})"`,
    path(`M${x - r - 1} ${y - 30}H${x + r + 1}V${y}Q${x} ${y + r * 1.15} ${x - r - 1} ${y}Z`, fill) + stroke(`M${x - r - 1} ${y}Q${x} ${y + r * 1.15} ${x + r + 1} ${y}`, INK, 1.4))));
/** Shut from the first moment to the second, in %. */
const shutting = (from: number, to: number, takes = 7) => ({ frames: `0%,${from - takes}%{transform:none}${from}%,${to}%{transform:translateY(${EYELID}px)}${to + takes}%,100%{transform:none}` });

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
/** The star as before, engraved: eight points of metal around eight of purple, a white heart. */
// V · L’étoile
const STAR: Arcanum = {
  mark: numbered("V"),
  picture: () =>
    part("glow", circle(CX, CY, 17, LILAC, 'opacity=".22"')) +
    star(CX, CY, 25, "url(#b)", 8, 0.42).replace("/>", ` ${ink}/>`) + part("starHeart", star(CX, CY, 13, PURPLE, 8, 0.42).replace("/>", ` ${ink}/>`) + circle(CX, CY, 3, "#fff")) +
    part("twinkles", sparkle(29, 26, 5, LILAC) + sparkle(67, 26, 5, LILAC) + sparkle(66, 66, 3, "#fff") + sparkle(30, 66, 2.6, "#fff")),
  // Only its heart beats, and the light around it.
  scene: { starHeart: move(`${CX}px ${CY}px`, "scale(1.16)", "none", "scale(1.16)"), glow: move(`${CX}px ${CY}px`, "scale(1.4)", "none", "scale(1.4)"), twinkles: { frames: "0%,100%{opacity:1}25%,75%{opacity:.2}50%{opacity:1}" } },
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
const QUASAR: Arcanum = {
  mark: numbered("VII"),
  picture: (m) => {
    const [OUT, IN] = [[24, 7.6], [9.6, 2.7]] as const;
    // A jet: narrow at the heart, wider and fainter as it goes, gone before the frame.
    const jet = (way: 1 | -1) => polygon([[CX - 0.8, CY], [CX - 3.6, CY + way * 25], [CX + 3.6, CY + way * 25], [CX + 0.8, CY]], "url(#jet)") + stroke(`M${CX} ${CY}V${CY + way * 23}`, "url(#jet)", 0.9) +
      times(3, (i) => hidden(`${way < 0 ? "up" : "down"}${i}`, circle(CX, CY + way * 7, 1.2, "#fff"))).join("");
    const half = (isNear: boolean) => {
      const sweep = isNear ? 0 : 1;
      const rim = ([rx, ry]: readonly [number, number]) => `M${CX - rx} ${CY}A${rx} ${ry} 0 0 ${sweep} ${CX + rx} ${CY}`;
      // Whole rings, of which only this half shows: what leaves one half enters the other.
      const ring = (name: string, t: number, colour: string, width: number, dashes: string) =>
        part(name, `<ellipse cx="${CX}" cy="${CY}" rx="${IN[0] + (OUT[0] - IN[0]) * t}" ry="${IN[1] + (OUT[1] - IN[1]) * t}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" pathLength="60" stroke-dasharray="${dashes}"/>`);
      return path(`${rim(OUT)}L${CX + IN[0]} ${CY}A${IN[0]} ${IN[1]} 0 0 ${1 - sweep} ${CX - IN[0]} ${CY}Z`, "url(#b)") +
        (isNear ? "" : path(`${rim(OUT)}L${CX + IN[0]} ${CY}A${IN[0]} ${IN[1]} 0 0 ${1 - sweep} ${CX - IN[0]} ${CY}Z`, SHADE, 'opacity=".42"')) +
        group(`clip-path="url(#${isNear ? "near" : "far"})"`,
          ring("flow0", 0.2, SHADE, 0.45, "4 2") + ring("flow1", 0.5, SHADE, 0.45, "3 2") + ring("flow2", 0.8, SHADE, 0.45, "4 1") +
          ring("flow0", 0.35, m[4], 1, "2 18") + ring("flow1", 0.65, m[4], 1.2, "1.5 28.5")) +
        stroke(rim(OUT) + rim(IN), SHADE, 0.8);
    };
    return defs(`<linearGradient id="jet" gradientUnits="userSpaceOnUse" x1="0" y1="${CY}" x2="0" y2="${CY - 25}" spreadMethod="reflect"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="${LILAC}" stop-opacity=".9"/><stop offset="1" stop-color="${LILAC}" stop-opacity="0"/></linearGradient>` +
        `<clipPath id="far"><rect x="0" y="0" width="96" height="${CY}"/></clipPath><clipPath id="near"><rect x="0" y="${CY}" width="96" height="50"/></clipPath>`, radial("blaze", ["#fff", "#fff", m[3]], [0.5, 0.45], 0.55)) +
      part("halo", circle(CX, CY, 14, LILAC, 'opacity=".2"')) +
      group(`transform="rotate(-14 ${CX} ${CY})"`, half(false) + jet(-1) + jet(1) + part("heart", circle(CX, CY, 6.6, "url(#blaze)", ink)) + half(true)) +
      sparkle(31, 28, 2.2, "#fff") + sparkle(66, 67, 2, LILAC);
  },
  scene: {
    ...Object.fromEntries(times(3, (i) => [`flow${i}`, { frames: `0%{stroke-dashoffset:0;animation-timing-function:linear}100%{stroke-dashoffset:${(3 - i) * 60}}` }])),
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
/** A neutron star: tiny, dense and blinding, held in the loops of its magnetic field, its two beams leaving from its magnetic poles.
 * Those are tilted from the axis it spins on, so the beams sweep round it as a lighthouse's, and it flashes each time one of them
 * faces us. The turn is drawn by squeezing the field from side to side. */
// VI · L’étoile à neutrons
const PULSAR: Arcanum = {
  mark: numbered("VI"),
  picture: (m) => {
    // The lines of a dipole: r = L sin²θ around the magnetic axis, from the surface of the star outwards.
    const loop = (L: number, side: 1 | -1) => {
      const from = Math.asin(Math.sqrt(5.2 / L));
      return line(times(25, (k) => { const t = from + ((Math.PI - 2 * from) * k) / 24; const r = L * Math.sin(t) ** 2; return [CX + side * r * Math.sin(t), CY - r * Math.cos(t)]; }));
    };
    const field = [10, 15, 22, 31].map((L, i) => stroke(loop(L, 1) + loop(L, -1), i % 2 ? LILAC : m[3], 0.55, `opacity="${(0.9 - i * 0.15).toFixed(2)}"`)).join("");
    // A beam: bright at the pole, fading out before the frame.
    const beam = (way: 1 | -1) => polygon([[CX - 1, CY], [CX - 4.5, CY + way * 27], [CX + 4.5, CY + way * 27], [CX + 1, CY]], "url(#beam)", 'opacity=".7"') + stroke(`M${CX} ${CY}V${CY + way * 26}`, "url(#beam)", 1.1);
    return defs(`<linearGradient id="beam" gradientUnits="userSpaceOnUse" x1="0" y1="${CY}" x2="0" y2="${CY - 27}" spreadMethod="reflect"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="${LILAC}"/><stop offset="1" stop-color="${LILAC}" stop-opacity="0"/></linearGradient>`) + stroke(`M${CX} 22V72`, m[2], 0.45, 'stroke-dasharray="1.2 1.6" opacity=".7"') +
      group('clip-path="url(#in)"', part("spin", group(`transform="rotate(24 ${CX} ${CY})"`, field + beam(-1) + beam(1)))) +
      part("flash", circle(CX, CY, 13, "#fff", 'opacity=".12"') + circle(CX, CY, 9, LILAC, 'opacity=".3"')) +
      circle(CX, CY, 5.2, "url(#b)", ink) + hatched("pulsarShade", `<circle cx="${CX + 2}" cy="${CY + 2}" r="4.6"/>`, SHADE, -35, 1, 0.3, 0.55) + circle(CX - 1.7, CY - 1.7, 1.5, "#fff") +
      sparkle(31, 27, 2.4, "#fff") + sparkle(66, 52, 2, LILAC) + sparkle(33, 68, 1.8, "#fff");
  },
  scene: {
    // Two turns: seen from the side the field is as wide as it is, seen along a beam it is squeezed to a line.
    spin: { origin: `${CX}px ${CY}px`, frames: times(17, (k) => `${((k / 16) * 100).toFixed(2)}%{transform:scaleX(${Math.cos((k / 16) * 2 * TURN).toFixed(3)})}`).join("") },
    flash: { origin: `${CX}px ${CY}px`, frames: [12.5, 37.5, 62.5, 87.5].map((p) => `${p - 5}%,${p + 5}%{transform:none;opacity:1}${p}%{transform:scale(1.9);opacity:1}`).join("") + "0%,100%{transform:none}" },
  },
};
/** The lovers: two eyes of the app that lean together and close their lids as they kiss; small hearts rise from the kiss. */
// VIII · Les amoureux
const LOVERS: Arcanum = {
  mark: numbered("VIII"),
  picture: (m) => {
    const HEART = "M0 8C-9 1-9-6-4-7C-1.5-7.4 0-5 0-5S1.5-7.4 4-7C9-6 9 1 0 8Z";
    const lover = (name: string, x: number, fill: string, gaze: number) =>
      part(name, `<ellipse cx="${x}" cy="64.5" rx="7" ry="1.3" fill="${SHADE}" opacity=".35"/>` + liddedEye(name, x, 53, 9.4, fill, [gaze, -0.1]) + circle(x, 53, 9.6, "none", ink));
    return circle(CX, 31, 10, LILAC, 'opacity=".18"') + repeat(12, (i) => circle(...polar(11.5, (i / 12) * TURN, CX, 31), 0.65, m[3])) +
      group(`transform="translate(${CX} 31.5)"`, part("beats", path(HEART, "#ff7fc8", ink) + stroke("M-5.2-4.3Q-6.5-1.5-3.5 1.6", "#fff", 0.9, 'stroke-linecap="round" opacity=".8"'))) +
      lover("one", 36, PURPLE, 0.45) + lover("two", 60, LILAC, -0.45) +
      times(3, (i) => hidden(`kiss${i}`, group(`transform="translate(${CX + (i - 1) * 5} 44) scale(.32)"`, path(HEART, i === 1 ? "#ff7fc8" : LILAC)))).join("");
  },
  scene: {
    one: move("36px 62px", "none", "translate(2.8px,0)", "translate(2.8px,0)", "none"),
    two: move("60px 62px", "none", "translate(-2.8px,0)", "translate(-2.8px,0)", "none"),
    // The lids come down as they lean, and open as they part.
    oneLid: shutting(37, 65),
    twoLid: shutting(37, 65),
    beats: move("0px 0px", "none", "scale(1.3)", "scale(1)", "scale(1.3)", "none"),
    ...Object.fromEntries(times(3, (i) => [`kiss${i}`, { frames: `0%,${36 + i * 6}%{transform:none;opacity:0}${40 + i * 6}%{opacity:1}${70 + i * 6}%,100%{transform:translate(${(i - 1) * 4}px,-14px);opacity:0}` }])),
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
      ruff + eye(40, 56, 7, { gaze: [0.35, -0.1] }) + liddedEye("wink", 56, 56, 7, PURPLE, [0.35, -0.1]) +
      sparkle(29, 57, 2.4, LILAC) + sparkle(67, 58, 2.2, "#fff");
  },
  scene: {
    cap: move(`${CX}px 48px`, "rotate(-7deg)", "rotate(6deg)", "rotate(-5deg)", "rotate(3deg)"),
    bellLeft: move("30px 33px", "rotate(25deg)", "rotate(-20deg)", "rotate(18deg)", "rotate(-10deg)"),
    bellTop: move("48px 27px", "rotate(-22deg)", "rotate(22deg)", "rotate(-16deg)", "rotate(10deg)"),
    bellRight: move("66px 33px", "rotate(-25deg)", "rotate(20deg)", "rotate(-18deg)", "rotate(10deg)"),
    winkLid: shutting(45, 58, 5),
  },
};

/** From I to IX. The last two, the lovers and the fool, are rare. */
const PACK = [MOON, PLANET, JUPITER, SUN, STAR, PULSAR, QUASAR, LOVERS, FOOL] as const;
const [LOVERS_AT, FOOL_AT] = [7, 8];
/** Cards as likely as one another. */
const COMMON = 7;
/** The rare card that this chance, from 0 to 1, draws, if any. */
const rareCard = (chance: number) => (chance < 1 / 40 ? FOOL_AT : chance < 1 / 40 + 1 / 20 ? LOVERS_AT : undefined);
/** Without a ranking, the model of the skin: the moon, the sun and the neutron star. */
const MODELS = [0, 3, 5] as const;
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

/** The middle of a back, which is the same upside down. */
const MID = 48;
const twice = (half: string) => half + group(`transform="rotate(180 ${CX} ${MID})"`, half);
/** What the backs are made of: engraved all over, without a cartouche nor a ribbon, for none to be taken for a card. */
const BACKS: ((m: Ramp) => string)[] = [
  // The eyes of the app, shut, on a lattice: nobody looks before the card turns.
  (m) =>
    times(23, (i) => stroke(`M${CX - 80 + i * 7} ${MID - 40}l80 80M${CX + 80 - i * 7} ${MID - 40}l-80 80`, m[2], 0.4, 'opacity=".55"')).join("") +
    polygon([[CX, 22], [70, MID], [CX, 74], [26, MID]], "#2a1d4c", `stroke="${m[3]}" stroke-width="1"`) + polygon([[CX, 26], [66.5, MID], [CX, 70], [29.5, MID]], "none", `stroke="${m[2]}" stroke-width=".4"`) +
    [39.6, 56.4].map((x, i) => circle(x, MID, 7.6, i ? LILAC : PURPLE, ink) + stroke(`M${x - 5} ${MID}q5 4.6 10 0`, INK, 1.3, 'stroke-linecap="round"')).join("") +
    twice(sparkle(CX, 33, 2.8, m[4]) + sparkle(30, 16, 2.4, LILAC) + sparkle(66, 16, 2.4, LILAC)),
  // A record, its grooves and its label.
  (m) =>
    repeat(36, (i) => stroke(line([polar(23, (i / 36) * TURN, CX, MID), polar(60, (i / 36) * TURN, CX, MID)]), m[2], i % 2 ? 0.3 : 0.7, 'opacity=".6"')) +
    circle(CX, MID, 21.5, SHADE, `stroke="${m[3]}" stroke-width="1"`) + repeat(6, (i) => circle(CX, MID, 10 + i * 1.8, "none", `stroke="${m[2]}" stroke-width=".35" opacity=".75"`)) +
    twice(path(`M${CX} ${MID}L${polar(20.5, -1.05, CX, MID).join(" ")}A20.5 20.5 0 0 1 ${polar(20.5, -0.6, CX, MID).join(" ")}Z`, m[4], 'opacity=".22"')) +
    circle(CX, MID, 7.6, "url(#b)", ink) + star(CX, MID, 5.4, PURPLE, 8, 0.45) + circle(CX, MID, 1.3, SHADE) + twice(sparkle(CX, 18, 3, m[4]) + sparkle(31, 20, 1.8, LILAC) + sparkle(65, 20, 1.8, LILAC)),
  // Waves, as scales over the whole card.
  (m) =>
    times(12, (row) => times(6, (i) => { const [x, y] = [25 + i * 10 + (row % 2 ? 0 : -5), 14 + row * 7]; return [6, 4, 2].map((r, k) => circle(x, y, r, k === 1 ? "#4a2f8a" : "#2a1d4c", `stroke="${m[k ? 2 : 3]}" stroke-width="${k ? 0.35 : 0.6}"`)).join(""); }).join("")).join("") +
    circle(CX, MID, 11.5, "#2a1d4c", `stroke="${m[3]}" stroke-width="1"`) + circle(CX, MID, 9.8, "none", `stroke="${m[2]}" stroke-width=".4"`) + star(CX, MID, 8.6, "url(#b)", 8, 0.42) + star(CX, MID, 4.4, PURPLE, 8, 0.42),
  // The moon and its phases, half of them the other way up.
  (m) =>
    repeat(40, (i) => circle(...polar(30, (i / 40) * TURN, CX, MID), 0.45, m[3])) + circle(CX, MID, 15.6, "none", `stroke="${m[2]}" stroke-width=".5"`) + circle(CX, MID, 22.8, "none", `stroke="${m[2]}" stroke-width=".4" stroke-dasharray="1 1.6"`) +
    repeat(8, (i) => { const [x, y] = polar(19.2, (i / 8) * TURN - TURN / 4, CX, MID); const full = 1 - Math.abs(i - 4) / 4; return circle(x, y, 2.7, "#2a1d4c", `stroke="${m[3]}" stroke-width=".5"`) + (full ? path(`M${x} ${y - 2.6}A2.6 2.6 0 0 ${i < 4 ? 1 : 0} ${x} ${y + 2.6}A${Math.abs(2.6 * (full * 2 - 1))} 2.6 0 0 ${(full > 0.5) === i < 4 ? 1 : 0} ${x} ${y - 2.6}Z`, m[4]) : ""); }) +
    path(`M${CX + 4.5} ${MID - 9.6}A10.6 10.6 0 1 0 ${CX + 4.5} ${MID + 9.6}A8.6 8.6 0 1 1 ${CX + 4.5} ${MID - 9.6}Z`, "url(#b)", ink) + sparkle(CX + 4.6, MID, 4.2, LILAC) +
    twice(sparkle(CX, 15.5, 2.8, m[4]) + sparkle(31, 17, 2, LILAC) + sparkle(65, 17, 2, LILAC)),
];
/** The back of a card: the design `n`, engraved on the whole of it. */
const cardBack = (m: Ramp, n: number) => blank(m) + '<clipPath id="whole"><rect x="24.5" y="10.5" width="47" height="75"/></clipPath>' + group('clip-path="url(#whole)"', BACKS[n % BACKS.length]!(m));

const drawnCard = ({ picture, mark, scene }: Arcanum, n: number) => ({
  front: (m: Ramp) => hidden("drawn", card(m, picture(m), mark(m))) + hidden("back", cardBack(m, n)),
  scene: { ...scene, drawn: seen([EDGES[1], EDGES[3]]), back: seen([EDGES[0], EDGES[1]], [EDGES[2], EDGES[3]]) } as Scene,
});
/** Each card, turning over and moving. */
export const tarotPack = PACK.map(drawnCard);
