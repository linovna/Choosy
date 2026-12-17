/** The trophies drawn with curves. Each one has its own technique: paper, glass, thread, neon. */
import {
  blob, CENTRE, circle, eye, grain, INK, LILAC, line, linear, NIGHT, note, PLUM, polar, polygon, PURPLE, radial, repeat, ring, sparkle, star, times, TURN, type Draw,
} from "@/lib/trophies/draw";

const defs = (...content: string[]) => `<defs>${content.join("")}</defs>`;
const path = (d: string, fill: string, more = "") => `<path d="${d}" fill="${fill}" ${more}/>`;
const stroke = (d: string, colour: string, width: number, more = "") => path(d, "none", `stroke="${colour}" stroke-width="${width}" ${more}`);
const group = (more: string, content: string) => `<g ${more}>${content}</g>`;
const shadow = (id: string, dy = 2, blur = 2, opacity = 0.45) =>
  `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="${dy}" stdDeviation="${blur}" flood-color="#000" flood-opacity="${opacity}"/></filter>`;

/** Sheets of paper cut one above the other, down to the purple at the bottom. */
export const paper: Draw = (m, t) => {
  const lobes = [5, 6, 8][t]!;
  const sheets = [m[4], m[3], m[2], m[1], m[0]];
  return (
    defs(shadow("s", 1.5, 1.6, 0.5)) +
    sheets.map((colour, i) => path(blob((a) => (44 - i * 7.2) * (1 + 0.075 * Math.cos(lobes * a + i * 0.75))), colour, 'filter="url(#s)"')).join("") +
    circle(CENTRE, CENTRE, 8.5, PURPLE, 'filter="url(#s)"') + circle(CENTRE, CENTRE, 3, INK)
  );
};

/** A stone seen from above. The higher the record, the more sides it has. */
const gemFacets = (n: number) => {
  const at = (r: number, i: number) => polar(r, ((i + 0.5) / n) * TURN - Math.PI / 2);
  return {
    at,
    of: (i: number) => [
      [at(45, i), at(45, i + 1), at(35, i + 0.5)],
      [at(45, i), at(35, i + 0.5), at(24, i), at(35, i - 0.5)],
      [at(24, i), at(24, i + 1), at(35, i + 0.5)],
    ],
  };
};
export const gem: Draw = (m, t) => {
  const n = [6, 8, 12][t]!;
  const { at, of } = gemFacets(n);
  const tone = (i: number, k: number) => {
    const lit = (Math.cos(((i + 0.5) / n) * TURN - Math.PI / 2 + Math.PI * 0.75) + 1) * 1.7 + (grain(i + 1, k) - 0.5) * 2.2;
    return t === 2 && grain(i + 3, k + 5) > 0.84 ? (k % 2 ? LILAC : PURPLE) : m[Math.max(0, Math.min(4, Math.round(lit)))]!;
  };
  return (
    repeat(n, (i) => of(i).map((facet, k) => polygon(facet, tone(k === 1 ? i : i + 0.5, k + 1))).join("")) +
    polygon(times(n, (i) => at(24, i)), m[3]) +
    polygon([...times(Math.ceil(n / 2) + 1, (i) => at(24, i + n * 0.6))], m[4], 'opacity=".75"') +
    (t === 2 ? sparkle(74, 20, 13) : sparkle(70, 23, 8))
  );
};

/** Those of the diamond one, each in white: they catch the light in turn. */
export const gemLights = () => times(12, gemFacets(12).of).flat().map((facet) => polygon(facet, "#fff"));

/** A rose window, held by its lead. */
export const glass: Draw = (m, t) => {
  const n = [6, 8, 12][t]!;
  const panes = [m[2], PURPLE, m[3], PLUM];
  const lead = `stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"`;
  const petal = (r1: number, r2: number, wide: number) => `M48 ${48 - r1}C${48 - wide} ${48 - r1 - 5} ${48 - wide} ${48 - r2 + 4} 48 ${48 - r2}C${48 + wide} ${48 - r2 + 4} ${48 + wide} ${48 - r1 - 5} 48 ${48 - r1}Z`;
  const turned = (i: number, d: string, fill: string) => path(d, fill, `${lead} transform="rotate(${(i * 360) / n} 48 48)"`);
  return (
    defs(radial("l", [["#fff", 0], ["#ffffff00", 1]], [0.36, 0.3], 0.6)) +
    circle(48, 48, 45, m[1], `stroke="${m[0]}" stroke-width="2"`) +
    circle(48, 48, 41, NIGHT) +
    repeat(n, (i) => turned(i + 0.5, petal(22, 40.5, [13, 11, 7.5][t]!), panes[(i % 2) + (t === 1 ? 1 : 0)]!)) +
    repeat(n, (i) => turned(i, petal(9, 32, [13, 10, 7][t]!), i % 2 ? m[4] : m[2])) +
    circle(48, 48, 9, PURPLE, lead) + circle(48, 48, 4, m[4]) +
    circle(48, 48, 41, "url(#l)", 'opacity=".38"')
  );
};

/** Tubes lit in the dark: one more around the note for each record. */
export const neon: Draw = (m, t) => {
  const tube = (shape: (colour: string, width: number) => string, colour: string) =>
    group('filter="url(#g)"', shape(colour, 5)) + shape(colour, 3.2) + shape("#fff", 1.1);
  const tune = (colour: string, width: number) =>
    stroke("M40 62V36L60 31V57", colour, width, 'stroke-linejoin="round" stroke-linecap="round"') +
    `<g fill="none" stroke="${colour}" stroke-width="${width}"><ellipse cx="35" cy="62" rx="5" ry="4"/><ellipse cx="55" cy="57" rx="5" ry="4"/></g>`;
  return (
    defs('<filter id="g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.2"/></filter>') +
    circle(48, 48, 46, "#15101f") +
    repeat(t + 1, (i) => tube((c, w) => ring(40 - i * 5.5, c, w, `stroke-linecap="round" stroke-dasharray="${92 - i * 9} 8" pathLength="100" transform="rotate(${-60 + i * 130} 48 48)"`), m[i === 1 ? 3 : 2])) +
    group(`transform="translate(${48 * 0.1} ${48 * 0.1}) scale(.9)"`, tube(tune, LILAC))
  );
};

/** A paper crane, folded from one sheet. */
export const origami: Draw = (m, t) => {
  const face = (points: [number, number][], colour: string) => polygon(points, colour, `stroke="${colour}" stroke-width=".6" stroke-linejoin="round"`);
  const back = t === 0 ? m[1] : PURPLE;
  return (
    face([[44, 54], [16, 8], [58, 46]], back) +
    face([[44, 54], [16, 8], [34, 52]], t === 0 ? m[0] : PLUM) +
    face([[36, 60], [3, 46], [44, 70]], m[1]) +
    face([[36, 60], [3, 46], [40, 54]], m[2]) +
    face([[56, 66], [80, 32], [62, 54]], m[2]) +
    face([[56, 66], [80, 32], [68, 58]], m[1]) +
    face([[80, 32], [94, 42], [77, 41]], t === 2 ? PURPLE : m[3]) +
    face([[34, 54], [66, 54], [50, 86]], m[2]) +
    face([[34, 54], [50, 86], [47, 54]], m[3]) +
    face([[38, 56], [70, 2], [52, 62]], m[4]) +
    face([[52, 62], [70, 2], [66, 54]], m[3]) +
    (t === 2 ? sparkle(84, 14, 9) + sparkle(14, 74, 6, LILAC) : t === 1 ? sparkle(84, 16, 6) : "")
  );
};

/** Wax pressed with a stamp. */
export const seal: Draw = (m, t) => {
  const edge = (r: number) => blob((a) => r + 1.9 * Math.sin(5 * a + 1) + 1.3 * Math.sin(8 * a + 4) + 0.9 * Math.sin(13 * a), 110);
  const stamp = [note, (c: string) => star(48, 48, 22, c), (c: string) => polygon([[34, 33], [62, 33], [72, 45], [48, 70], [24, 45]], c)][t]!;
  return (
    defs(radial("w", [m[3], m[2], m[1]], [0.32, 0.26], 0.85), linear("d", [m[0], m[2]]), shadow("s", 1.5, 1.5, 0.5)) +
    path(edge(42), "url(#w)", 'filter="url(#s)"') +
    stroke(edge(39.5), m[4], 1.4, 'opacity=".55" stroke-dasharray="70 400" stroke-dashoffset="-150" stroke-linecap="round"') +
    circle(48, 48, 31, m[1], 'opacity=".75"') + circle(48, 49, 30, "url(#w)") +
    ring(27, m[1], 1, 'stroke-dasharray=".1 3.3" stroke-linecap="round"') +
    group('transform="translate(0 1.5)"', stamp(m[4])) + group('transform="translate(0 -1)"', stamp(m[0])) + stamp(m[1])
  );
};

/** A holographic sticker, one corner already lifted. */
export const holo: Draw = (m, t) => {
  const shape = [() => 42, (a: number) => 40 + 3 * Math.cos(8 * a), (a: number) => 39 + 4.5 * Math.cos(5 * a + Math.PI / 2)][t]!;
  const [from, span, light, sat] = [[18, 62, 68, 96], [190, 120, 84, 46], [0, 360, 76, 92]][t]!;
  const wedge = TURN / 60;
  const hue = (i: number) => from! + span! * (0.5 + 0.5 * Math.sin((i / 60) * TURN * 2 + 0.6));
  const outer = blob(shape);
  return (
    defs(`<clipPath id="c"><path d="${blob((a) => shape(a) - 4.5)}"/></clipPath>`, `<clipPath id="o"><path d="M0 0H96V58L58 96H0Z"/></clipPath>`, linear("f", ["#fff", m[2], m[1]]), shadow("s", 1.5, 1.5, 0.5)) +
    group('filter="url(#s)"',
      group('clip-path="url(#o)"',
        path(outer, "#fff") +
        group('clip-path="url(#c)"',
          repeat(60, (i) => polygon([[48, 48], polar(60, i * wedge - 0.02), polar(60, (i + 1) * wedge + 0.02)], `hsl(${Math.round(t === 2 ? (i * 12) % 360 : hue(i))} ${sat}% ${light! + Math.round(9 * Math.sin(i * 0.8))}%)`)) +
          repeat(7, (i) => ring(6 + i * 6, "#fff", 0.7, 'opacity=".45"'))) +
        eye(37, 47, 10.5) + eye(59, 47, 10.5, { wink: t === 1 })) +
      path("M83 71Q66 66 70 84Q71 85 83 71Z", "url(#f)"))
  );
};

/** The stub of a concert, kept in a drawer. */
export const ticket: Draw = (m, t) => (
    defs(linear("p", [m[3], m[2], m[1]]), linear("q", [m[4], m[2]]), shadow("s", 1.5, 1.5, 0.5)) +
    group('transform="rotate(-18 48 48)" filter="url(#s)"',
      path("M7 24H62a4 4 0 0 0 8 0H89V43a5 5 0 0 0 0 10V72H70a4 4 0 0 0-8 0H7V53a5 5 0 0 0 0-10Z", "url(#p)") +
      stroke("M66 30V66", m[0], 1.6, 'stroke-dasharray="2.5 3"') +
      path("M14 30H58V66H14Z", PLUM) + circle(36, 48, 14, "url(#q)") + repeat(3, (i) => `<circle cx="36" cy="48" r="${7 + i * 2.4}" fill="none" stroke="${m[1]}" stroke-width=".7"/>`) + circle(36, 48, 4.5, PURPLE) + circle(36, 48, 1.5, INK) +
      repeat(t + 1, (i) => star(78, 48 + (i - t / 2) * 11.5, 5, m[0])))
);

/** The rosette of a banknote: one line that never stops. */
export const rosette: Draw = (m, t) => {
  const k = [9, 13, 18][t]!;
  const turn = (r: number, depth: number, lobes: number, loops: number, phase = 0) =>
    `${line(times(60 * loops + 1, (i) => { const a = (i / 60) * TURN; return polar(r + depth * Math.sin((lobes + 0.5) * a + phase), a); }))}`;
  return (
    defs(radial("g", [NIGHT, INK], [0.5, 0.5], 0.5)) +
    circle(48, 48, 46, "url(#g)") +
    stroke(turn(37, 7.5, k, 2), m[2], 1.1) + stroke(turn(37, 7.5, k, 2, 1.1), m[3], 0.8) +
    stroke(turn(25.5, 8, k - 3, 2, 0.4), PURPLE, 1) + stroke(turn(25.5, 8, k - 3, 2, 1.6), LILAC, 0.7) +
    stroke(turn(12.5, 6.5, 6, 2), m[3], 1) + stroke(turn(12.5, 6.5, 6, 2, 1.5), m[4], 0.7) +
    circle(48, 48, 4.5, m[4])
  );
};

/** A song around a record. */
export const wave: Draw = (m, t) => {
  const n = [32, 40, 48][t]!;
  return (
    repeat(n, (i) => {
      const a = (i / n) * TURN - Math.PI / 2;
      const high = 5 + 15 * Math.abs(Math.sin(a * 2.5 + t) * Math.cos(a * 1.5 + 0.6) * 0.75 + (grain(i, t) - 0.5) * 0.7);
      return stroke(line([polar(25, a), polar(25 + high, a)]), t > 0 && i % (t === 1 ? 5 : 4) === 0 ? PURPLE : m[1 + Math.round(1.2 + 1.3 * Math.cos(a + 2.2))]!, 2.9, 'stroke-linecap="round"');
    }) +
    circle(48, 48, 20, m[2]) + path("M48 48L34 34A20 20 0 0 1 62 34ZM48 48L62 62A20 20 0 0 1 34 62Z", m[3]) +
    ring(16, m[1], 0.8) + ring(12.5, m[1], 0.8) +
    circle(48, 48, 8, PURPLE) + circle(48, 48, 2.5, INK)
  );
};

/** A world whose rings are grooves. */
export const saturn: Draw = (m, t) => {
  const half = (sweep: 0 | 1) =>
    repeat(5, (i) => stroke(`M${5 + i * 3.6} 48A${43 - i * 3.6} ${12 - i} 0 0 ${sweep} ${91 - i * 3.6} 48`, [PLUM, PURPLE, LILAC, PURPLE, PLUM][i]!, i === 1 || i === 3 ? 3 : 1.7));
  return (
    defs(radial("b", [m[4], m[3], m[2], m[1], m[0]], [0.32, 0.28], 0.8), '<clipPath id="c"><circle cx="48" cy="48" r="25"/></clipPath>') +
    group('transform="rotate(-20 48 48)"',
      half(1) + circle(48, 48, 25, "url(#b)") +
      group('clip-path="url(#c)"', repeat(4, (i) => `<ellipse cx="48" cy="${32 + i * 10}" rx="30" ry="${[3, 2, 4, 3][i]}" fill="${i % 2 ? m[4] : m[0]}" opacity=".22"/>`)) +
      half(0)) +
    (t > 0 ? circle(80, 18, 5, m[2]) + circle(78.5, 16.5, 2, m[4]) : "") + (t === 2 ? circle(15, 76, 3.5, LILAC) + sparkle(17, 18, 9) : "")
  );
};

/** The moon passes in front of the sun: a crescent, a ring, then the crown of light. */
export const eclipse: Draw = (m, t) => {
  const rays = [0, 24, 36][t]!;
  return (
    defs(radial("h", [[m[2], 0.55], [`${m[1]}66`, 0.72], [`${m[1]}00`, 1]], [0.5, 0.5], 0.5), linear("l", [m[4], m[2], m[1]]), radial("n", [NIGHT, INK], [0.6, 0.65], 0.7)) +
    circle(48, 48, 48, "url(#h)", `opacity="${[0.45, 0.8, 0.9][t]}"`) +
    repeat(rays, (i) => {
      const a = (i / rays) * TURN;
      const far = (t === 2 ? 37 : 33) + 10 * grain(i, 7);
      return polygon([polar(27, a - 0.07), polar(far, a), polar(27, a + 0.07)], i % 3 ? m[3] : t === 2 ? LILAC : m[4], 'opacity=".9"');
    }) +
    circle(48, 48, 29, "url(#l)") +
    (t === 0 ? circle(57, 42, 25.5, "url(#n)") + circle(79, 24, 1.4, m[4]) + circle(70, 78, 1.1, LILAC) + circle(86, 60, 1, m[3]) : circle(48, 48, 26, "url(#n)")) +
    (t === 2 ? circle(67, 29, 5, "#fff") + sparkle(67, 29, 19) : "")
  );
};

/** Someone lives in the trophy. */
export const cup: Draw = (m, t) => {
  const y = [31, 25, 20][t]!;
  return (
    defs(linear("b", [m[1], m[3], m[4], m[2], m[1]], [1, 0]), linear("h", [m[3], m[1]]), linear("p", [LILAC, PURPLE, PLUM], [1, 0])) +
    stroke("M24 40H11Q10 61 34 62M72 40H85Q86 61 62 62", "url(#h)", 5, 'stroke-linecap="round"') +
    `<ellipse cx="48" cy="36" rx="27" ry="5" fill="${m[0]}"/>` +
    eye(35, y, 12.5, { gaze: t === 0 ? [0.2, 0.15] : [0.36, -0.12] }) + eye(61, y, 12.5, { gaze: t === 0 ? [0.2, 0.15] : [0.36, -0.12], wink: t === 1 }) +
    path("M21 36Q48 46 75 36Q75 66 53 69V77H43V69Q21 66 21 36Z", "url(#b)") + stroke("M21 36Q48 46 75 36", m[4], 1.6) +
    path("M36 76H60L63 82H33Z", m[2]) + path("M29 82H67V92H29Z", "url(#p)") +
    (t === 2 ? sparkle(84, 18, 9) + sparkle(12, 24, 6, LILAC) : "")
  );
};

/** The eyes of Choosy, in metal. */
export const look: Draw = (m, t) => {
  const one = (cx: number, wink: boolean) =>
    wink
      ? eye(cx, 50, 21, { fill: m[2], wink: true })
      : circle(cx, 48, 22, "url(#b)") +
        repeat(3, (i) => `<circle cx="${cx}" cy="48" r="${12 + i * 3.2}" fill="none" stroke="${m[0]}" stroke-width=".8" opacity=".35"/>`) +
        circle(cx + 7, 45, 9, INK) + (t === 2 ? sparkle(cx + 6, 44, 7) : circle(cx + 4, 42, 3, "#fff"));
  return defs(radial("b", [m[4], m[3], m[2], m[1]], [0.3, 0.26], 0.85)) + one(24.5, false) + one(71.5, t === 1) + (t === 2 ? sparkle(48, 14, 10, LILAC) + sparkle(14, 82, 7, LILAC) + sparkle(84, 80, 5) : "");
};

/** A record with ears: it purrs at thirty-three turns a minute. */
export const cat: Draw = (m, t) => (
  defs(radial("b", [m[3], m[2], m[1]], [0.34, 0.28], 0.8), linear("e", [m[3], m[1]])) +
  path("M13 45L15 8Q16 4 20 7L46 24ZM83 45L81 8Q80 4 76 7L50 24Z", "url(#e)", `stroke="url(#e)" stroke-width="3" stroke-linejoin="round"`) +
  path("M19 34L20 14L36 25ZM77 34L76 14L60 25Z", PURPLE) +
  circle(48, 54, 38, "url(#b)") +
  repeat(4, (i) => `<circle cx="48" cy="54" r="${36 - i * 3}" fill="none" stroke="${m[0]}" stroke-width=".9" opacity=".3"/>`) +
  eye(33, 50, 12.5, { gaze: [0.2, 0] }) + eye(63, 50, 12.5, { gaze: [-0.2, 0], wink: t === 1 }) +
  path("M44 64H52L48 68.5Z", m[0], `stroke="${m[0]}" stroke-width="2" stroke-linejoin="round"`) +
  stroke("M48 69Q48 75 41 74M48 69Q48 75 55 74", m[0], 2, 'stroke-linecap="round"') +
  stroke("M8 62L22 65M8 73L22 71M88 62L74 65M88 73L74 71", m[4], 1.5, 'stroke-linecap="round"') +
  (t === 2 ? star(48, 27, 8, "#fff", 4, 0.35) : "")
);

/** Sewn on a jacket. */
export const patch: Draw = (m, t) => {
  const motif = [
    "M48 72C28 58 24 47 29 38C34 30 45 32 48 41C51 32 62 30 67 38C72 47 68 58 48 72Z",
    "M54 21L30 52H45L41 76L67 42H51Z",
    "M48 20L55.5 39L76 40L60 53L65.5 73L48 62L30.5 73L36 53L20 40L40.5 39Z",
  ][t]!;
  const threads = (y0: number, step: number, colour: string, width: number, skew: number) =>
    repeat(Math.ceil(96 / step), (i) => stroke(`M0 ${y0 + i * step}L96 ${y0 + i * step - skew}`, colour, width, `stroke-dasharray="${5 + 3 * grain(i)} .9" stroke-dashoffset="${(grain(i, 2) * 9).toFixed(1)}"`));
  return (
    defs(`<clipPath id="c"><circle cx="48" cy="48" r="39"/></clipPath><clipPath id="m"><path d="${motif}"/></clipPath>`, shadow("s", 1, 1, 0.6)) +
    circle(48, 48, 44, m[0]) + circle(48, 48, 40, NIGHT) +
    group('clip-path="url(#c)"', threads(0, 2.2, PLUM, 1.7, 0)) +
    group('filter="url(#s)"', path(motif, m[1]) + group('clip-path="url(#m)"', threads(0, 2, m[2], 1.6, -24) + threads(1, 6, m[3], 1.3, -24))) +
    repeat(84, (i) => { const a = (i / 84) * TURN; return stroke(line([polar(38.5, a), polar(45.5, a + 0.05)]), m[i % 3 ? 2 : 3]!, 2.5, 'stroke-linecap="round"'); })
  );
};

/** Circles, quarters and squares, as in Dessau. */
export const bauhaus: Draw = (m, t) => {
  const cream = "#fff4e2";
  const tile = (x: number, y: number, turn: number, ground: string, shape: string) =>
    group(`transform="translate(${x} ${y}) rotate(${turn * 90} 20 20)"`, path("M0 0H40V40H0Z", ground) + shape);
  const quarter = (c: string, d: string) => path("M0 0H40A40 40 0 0 1 0 40Z", c) + path("M0 0H22A22 22 0 0 1 0 22Z", d);
  const discs = (c: string, d: string) => circle(20, 20, 16, c) + circle(20, 20, 6, d);
  const halves = (c: string) => path("M0 0H40A20 20 0 0 1 0 0ZM0 20H40A20 20 0 0 1 0 20Z", c);
  const bars = (c: string, d: string) => path("M0 0L40 40H0Z", c) + path("M20 0H40V20Z", d);
  const tiles = [
    [tile(8, 8, 0, NIGHT, quarter(m[2], PURPLE)), tile(48, 8, 0, m[3], discs(NIGHT, m[2])), tile(8, 48, 0, PURPLE, halves(cream)), tile(48, 48, 2, cream, quarter(m[1], NIGHT))],
    [tile(8, 8, 0, m[2], discs(PURPLE, cream)), tile(48, 8, 1, NIGHT, quarter(m[3], m[1])), tile(8, 48, 3, cream, quarter(PURPLE, NIGHT)), tile(48, 48, 0, m[1], bars(m[4], PURPLE))],
    [tile(8, 8, 2, PURPLE, quarter(m[3], NIGHT)), tile(48, 8, 3, NIGHT, quarter(m[2], cream)), tile(8, 48, 1, m[1], quarter(cream, PURPLE)), tile(48, 48, 0, m[3], quarter(PLUM, m[2]))],
  ][t]!;
  return defs('<clipPath id="c"><rect x="8" y="8" width="80" height="80" rx="9"/></clipPath>') + group('clip-path="url(#c)"', tiles.join(""));
};

/** It starts with gold, and goes on until the morning. */
const BALL = { cy: 53, r: 38, rows: 11 };
const discoTiles = (tile: (corners: Parameters<typeof polygon>[0], i: number, j: number, x: number, y: number) => string) =>
  times(BALL.rows, (j) => {
    const { cy, r, rows } = BALL;
    const [a, b] = [(j / rows) * Math.PI, ((j + 1) / rows) * Math.PI];
    const [y1, y2, w1, w2] = [cy - r * Math.cos(a), cy - r * Math.cos(b), r * Math.sin(a), r * Math.sin(b)];
    const n = Math.max(3, Math.round(12 * Math.sin((a + b) / 2)));
    return times(n, (i) => {
      const [u, v] = [-Math.cos((i / n) * Math.PI), -Math.cos(((i + 1) / n) * Math.PI)];
      return tile([[48 + u * w1, y1], [48 + v * w1, y1], [48 + v * w2, y2], [48 + u * w2, y2]], i, j, (u + v) / 2, ((y1 + y2) / 2 - cy) / r);
    });
  }).flat();
export const discoLights = () => discoTiles((corners) => polygon(corners, "#fff"));
export const disco: Draw = (m, t) => {
  const { cy, r } = BALL;
  const tiles = discoTiles((corners, i, j, x, y) => {
    const lit = 3.9 - 2.3 * Math.hypot(x + 0.4, y + 0.4) + (grain(i + 1, j + 1) - 0.5) * 2.4;
    const pink = grain(i + 5, j + 9) > [0.94, 0.88, 0.8][t]!;
    return polygon(corners, pink ? (lit > 2 ? LILAC : PURPLE) : m[Math.max(0, Math.min(4, Math.round(lit)))]!, `stroke="${m[0]}" stroke-width=".9"`);
  });
  return stroke("M48 0V14", LILAC, 2.5) + path("M43 11H53V17H43Z", PURPLE) + circle(48, cy, r + 0.5, m[0]) + tiles.join("") + sparkle(32, 37, 13) + (t > 0 ? sparkle(80, 22, 9, LILAC) : "") + (t === 2 ? sparkle(14, 80, 8) + sparkle(86, 78, 6) : "");
};

/** Ready to play. */
export const turntable: Draw = (m, t) => (
  defs(linear("b", [LILAC, PURPLE, PLUM]), linear("a", [m[4], m[1]]), linear("d", [m[4], m[2], m[3], m[1]])) +
  '<rect x="4" y="10" width="88" height="76" rx="12" fill="url(#b)"/><rect x="4" y="80" width="88" height="6" rx="3" fill="#0003"/>' +
  circle(40, 48, 32, INK) + circle(40, 48, 29.5, "url(#d)") +
  path("M40 48L30 20.3A29.5 29.5 0 0 1 50 20.3ZM40 48L50 75.7A29.5 29.5 0 0 1 30 75.7Z", m[4], 'opacity=".6"') +
  repeat(5, (i) => `<circle cx="40" cy="48" r="${26 - i * 3}" fill="none" stroke="${m[0]}" stroke-width=".8" opacity=".45"/>`) +
  circle(40, 48, 10, PURPLE) + circle(40, 48, 2.5, INK) +
  circle(81, 23, 7, INK) + stroke("M81 23V50L62 63", "url(#a)", 3.6, 'stroke-linecap="round" stroke-linejoin="round"') + path("M66 56L70 62L60 69L56 63Z", m[4]) + circle(81, 23, 3.5, m[3]) +
  repeat(t + 1, (i) => circle(82 - i * 8, 76, 2.6, m[3]))
);

/** Petal after petal. */
export const dahlia: Draw = (m, t) => {
  const n = [10, 12, 16][t]!;
  const petal = (r: number, wide: number) => `M48 48C${48 - wide} ${48 - r * 0.45} ${48 - wide} ${48 - r * 0.85} 48 ${48 - r}C${48 + wide} ${48 - r * 0.85} ${48 + wide} ${48 - r * 0.45} 48 48Z`;
  const row = (id: string, r: number, wide: number, shift: number) =>
    repeat(n, (i) => path(petal(r, wide), `url(#${id})`, `stroke="${m[0]}" stroke-width=".7" stroke-opacity=".5" transform="rotate(${((i + shift) * 360) / n} 48 48)"`));
  const w = 130 / n;
  return (
    defs(linear("x", [m[2], m[1], m[0]], [0, 1]), linear("y", [m[3], m[2], m[1]], [0, 1]), linear("z", [m[4], m[3], m[1]], [0, 1]), linear("v", [LILAC, PURPLE, PLUM], [0, 1])) +
    row("x", 46, w, 0) + row("y", 38, w * 0.9, 0.5) + row("z", 29, w * 0.8, 0) + row("v", 19, w * 0.65, 0.5) + circle(48, 48, 4.5, m[4])
  );
};

/** A star of liquid metal, from the year 2000. */
export const chrome: Draw = (m, t) => {
  const points = [4, 5, 6][t]!;
  const shape = (r: number) => blob((a) => r * (0.27 + 0.73 * (1 - Math.abs(Math.asin(Math.sin(((a + Math.PI / 2) * points) / 2))) / (Math.PI / 2)) ** 2.1), 360);
  return (
    defs(
      linear("o", [m[0], m[3], m[0]]),
      linear("b", [[m[4], 0], [m[3], 0.2], [m[2], 0.42], [m[0], 0.5], [m[1], 0.56], [m[3], 0.72], [m[4], 0.84], [m[2], 1]], [0.18, 1]),
      linear("c", [["#fff", 0], [`${m[4]}00`, 0.5]], [0.2, 1]),
    ) +
    path(shape(47), "url(#o)", `stroke="url(#o)" stroke-width="2" stroke-linejoin="round"`) + path(shape(43.5), "url(#b)") + path(shape(30), "url(#c)", 'opacity=".8"') +
    circle(48, 48, 7, PURPLE) + circle(46, 46, 2.2, "#fff") + sparkle(69, 24, 12) + (t === 2 ? sparkle(22, 76, 8, LILAC) : "")
  );
};

/** Three cards: the sun, the moon and the star. */
export const tarot: Draw = (m, t) => {
  const thin = `fill="none" stroke="${m[2]}"`;
  const emblem = [
    repeat(16, (i) => polygon([polar(14, (i / 16) * TURN - 0.13, 48, 46), polar(i % 2 ? 20 : 25, (i / 16) * TURN, 48, 46), polar(14, (i / 16) * TURN + 0.13, 48, 46)], i % 2 ? LILAC : m[2])) + circle(48, 46, 12.5, "url(#b)"),
    path("M56 24A23 23 0 1 0 69 57A19 19 0 0 1 56 24Z", "url(#b)") + star(64, 41, 5.5, LILAC, 4, 0.35) + circle(60, 28, 1.3, m[4]),
    star(48, 46, 25, "url(#b)", 8, 0.42) + star(48, 46, 13, PURPLE, 8, 0.42) + circle(48, 46, 3, "#fff") + sparkle(29, 26, 5, LILAC) + sparkle(67, 26, 5, LILAC),
  ][t]!;
  return (
    defs(linear("b", [m[4], m[2], m[1]]), linear("n", [PLUM, NIGHT, INK], [0.2, 1]), shadow("s", 1.5, 1.5, 0.5)) +
    `<rect x="17" y="3" width="62" height="90" rx="7" fill="url(#b)" filter="url(#s)"/><rect x="20" y="6" width="56" height="84" rx="4.5" fill="url(#n)"/><rect x="23" y="9" width="50" height="78" rx="2.5" ${thin} stroke-width="1"/>` +
    emblem +
    `<path d="M27 79Q34 73 41 79T55 79T69 79" ${thin} stroke-width="1.8"/>` + repeat(t + 1, (i) => circle(48 + (i - t / 2) * 6, 15, 1.6, m[3]))
  );
};
