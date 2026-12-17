/** Fifth round of drafts for Lino: The look, the hardest skin to earn. Its eyes stay the subject of each. */
import { writeFileSync } from "node:fs";
import { trophyUrl } from "@/lib/trophies";
import { circle, defs, grain, group, INK, LILAC, line, linear, NIGHT, path, PLUM, polar, polygon, PURPLE, RAMPS, radial, repeat, ring, shadow, sparkle, star, stroke, times, TURN, type Draw, type Ramp } from "@/lib/trophies/draw";

type Point = readonly [number, number];
const hsl = (h: number, s: number, l: number) => `hsl(${Math.round((h + 720) % 360)} ${Math.round(s)}% ${Math.round(l)}%)`;
const common = (m: Ramp) => [linear("g", [m[4], m[3], m[2], m[1], m[2]]), linear("h", [m[1], m[3], m[4], m[2], m[0]]), shadow("s", 1.5, 1.5, 0.5)];
const oval = (cx: number, cy: number, rx: number, ry: number, fill: string, more = "") => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;

/** An eye whose iris is a cut stone, set in metal. */
const jewel = (m: Ramp, t: number, cx: number, cy: number, r: number, id: number, look: Point = [0.1, -0.05], stone?: (at: number, lit: number) => string) => {
  const n = 12, rim = r * 0.16, iris = r - rim;
  const tone = stone ?? ((at: number, lit: number) => (t === 2 ? hsl(188 + 130 * Math.abs(((at + 0.1) % 1) * 2 - 1), 92, 58 + 30 * lit) : t === 1 ? hsl(268 + 14 * lit, 92, 42 + 42 * lit) : hsl(272 + 20 * lit, 96, 36 + 40 * lit)));
  const p = (k: number, i: number, half = 0) => polar(iris * k, ((i + half) / n) * TURN, cx, cy);
  const lit = (i: number, k: number) => Math.max(0, Math.min(1, 0.5 + 0.38 * Math.cos((i / n) * TURN + 2.3) + (grain(i + id * 7, k) - 0.5) * 0.5));
  const [x, y] = [cx + look[0] * r, cy + look[1] * r];
  return (
    circle(cx, cy, r, "url(#g)") + circle(cx, cy, r - rim * 0.55, "none", `stroke="${m[0]}" stroke-width="${rim * 0.35}" opacity=".6"`) + circle(cx, cy, iris, INK) +
    repeat(n, (i) => polygon([p(1, i), p(1, i + 1), p(0.72, i, 0.5)], tone(i / n, lit(i, 1))) + polygon([p(1, i), p(0.72, i, 0.5), p(0.45, i), p(0.72, i, -0.5)], tone(i / n, lit(i, 2))) + polygon([p(0.45, i), p(0.72, i, 0.5), p(0.45, i + 1)], tone(i / n, lit(i, 3)))) +
    circle(x, y, iris * 0.47, INK) + (t === 2 ? sparkle(x - iris * 0.14, y - iris * 0.16, iris * 0.36) : circle(x - iris * 0.16, y - iris * 0.18, iris * 0.16, "#fff")) + circle(x + iris * 0.18, y + iris * 0.2, iris * 0.07, "#fff", 'opacity=".8"') +
    stroke(line(times(9, (i) => polar(iris * 0.84, TURN * (0.55 + i * 0.022), cx, cy))), "#fff", r * 0.07, 'stroke-linecap="round" opacity=".75"')
  );
};
/** The same one, winking: a crescent of metal. */
const winked = (m: Ramp, cx: number, cy: number, r: number) => stroke(`M${cx - r * 0.85} ${cy + r * 0.3}Q${cx} ${cy - r * 0.95} ${cx + r * 0.85} ${cy + r * 0.3}`, m[0], r * 0.46, 'stroke-linecap="round"') + stroke(`M${cx - r * 0.85} ${cy + r * 0.3}Q${cx} ${cy - r * 0.95} ${cx + r * 0.85} ${cy + r * 0.3}`, "url(#g)", r * 0.36, 'stroke-linecap="round"');

/** A: the eyes themselves are jewels, with lashes of light for the diamond. */
const jewels: Draw = (m, t) =>
  defs(...common(m)) +
  (t === 2 ? [28, 68].map((cx) => repeat(16, (i) => polygon([polar(18, ((i - 0.36) / 16) * TURN, cx, 50), polar(i % 2 ? 24 : 27.5, (i / 16) * TURN, cx, 50), polar(18, ((i + 0.36) / 16) * TURN, cx, 50)], i % 2 ? LILAC : m[3]))).join("") : "") +
  group('filter="url(#s)"', jewel(m, t, t === 2 ? 28 : 24.5, 50, t === 2 ? 19.5 : 22.5, 1) + (t === 1 ? winked(m, 71.5, 52, 21) : jewel(m, t, t === 2 ? 68 : 71.5, 50, t === 2 ? 19.5 : 22.5, 2))) +
  (t === 2 ? sparkle(48, 14, 12) + sparkle(48, 86, 7, LILAC) : "");

/** B: a mask of carnival, with more feathers each time. */
const mask: Draw = (m, t) => {
  const feather = (angle: number, long: number, fill: string, eye_ = false) => group(`transform="rotate(${angle} 48 58)"`, path(`M48 50C${41} ${50 - long * 0.5} 42 ${52 - long} 48 ${48 - long}C54 ${52 - long} ${55} ${50 - long * 0.5} 48 50Z`, fill, `stroke="${INK}" stroke-width=".7"`) + stroke(`M48 50V${52 - long}`, m[4], 0.8, 'opacity=".7"') + (eye_ ? oval(48, 56 - long, 3.2, 4.4, PURPLE) + oval(48, 56.6 - long, 1.5, 2.2, m[4]) : ""));
  const n = [0, 7, 11][t]!;
  const spread = [0, 112, 138][t]!;
  return (
    defs(...common(m)) +
    group('filter="url(#s)"',
      repeat(n, (i) => feather(-spread / 2 + (i / (n - 1)) * spread, t === 2 ? (i % 2 ? 35 : 43) : i % 2 ? 31 : 38, t === 2 ? (i % 2 ? m[1] : m[2]) : i % 2 ? PLUM : m[2], t === 2 || i % 2 === 0)) +
      path("M48 43C58 36 78 34 93 36C94 56 85 76 68 77C57 77.600 53 69 48 66C43 69 39 77.600 28 77C11 76 2 56 3 36C18 34 38 36 48 43Z", "url(#g)", `stroke="${m[0]}" stroke-width="1.200"`) +
      stroke("M48 47.500C58 41 76 38.500 89 40C89 56 81 72 68 73C58 73 54 65 48 62C42 65 38 73 28 73C15 72 7 56 7 40C20 38.500 38 41 48 47.500Z", m[0], 0.9, 'opacity=".6"')) +
    jewel(m, t, 28, 56, 14.5, 1) + (t === 1 ? winked(m, 68, 57, 12) + "" : jewel(m, t, 68, 56, 14.5, 2)) +
    (t === 0 ? star(48, 38, 7, PURPLE, 4, 0.5) + sparkle(84, 24, 7) : polygon([[48, 33], [53.500, 40], [48, 50], [42.500, 40]], t === 2 ? LILAC : PURPLE, `stroke="${m[4]}" stroke-width="1.200"`)) +
    (t === 2 ? sparkle(48, 40, 4) : "")
  );
};

/** C: a seraph: wings, a halo, and rings covered with eyes. */
const seraph: Draw = (m, t) => {
  const wing = (angle: number, size: number, fill: string) =>
    repeat(5, (i) => group(`transform="translate(50 52) rotate(${angle - 14 + i * 13}) scale(${size * (1 - i * 0.1)})"`, path("M0 0C14-11 34-10 45 0C34 5 14 7 0 0Z", i % 2 ? m[3] : fill, `stroke="${m[0]}" stroke-width=".9"`)));
  const side = (fill: string) => wing(t === 2 ? -42 : -24, 1, fill) + (t > 0 ? wing(t === 2 ? 16 : 22, 0.86, m[2]) : "");
  const orbit = (turn: number, front: boolean) => group(`transform="rotate(${turn} 48 52)"`, `<path d="M9 52A39 11 0 0 ${front ? 0 : 1} 87 52" fill="none" stroke="${m[0]}" stroke-width="5.6"/><path d="M9 52A39 11 0 0 ${front ? 0 : 1} 87 52" fill="none" stroke="url(#h)" stroke-width="4"/>` + repeat(5, (i) => { const a = Math.PI * ((i + 0.5) / 5); const [x, y] = [48 + 39 * Math.cos(a), 52 + (front ? 11 : -11) * Math.sin(a)]; return circle(x, y, 2.6, "#fff") + circle(x, y, 1.5, PURPLE); }));
  return (
    defs(...common(m)) +
    (t === 2 ? repeat(24, (i) => polygon([polar(26, ((i - 0.2) / 24) * TURN, 48, 50), polar(i % 2 ? 40 : 47, (i / 24) * TURN, 48, 50), polar(26, ((i + 0.2) / 24) * TURN, 48, 50)], LILAC, 'opacity=".55"')) : "") +
    group('filter="url(#s)"', side(m[2]) + group('transform="matrix(-1 0 0 1 96 0)"', side(m[2]))) +
    (t > 0 ? orbit(t === 2 ? 24 : 0, false) : "") + (t === 2 ? orbit(-24, false) + orbit(24, true) + orbit(-24, true) : t === 1 ? orbit(0, true) : "") +
    group('filter="url(#s)"', jewel(m, t, 35, 50, 14.5, 1, [0.12, 0]) + (t === 1 ? winked(m, 62, 51, 12.5) : jewel(m, t, 61, 50, 14.5, 2, [-0.12, 0]))) +
    oval(48, 20, 17, 4.6, "none", `stroke="${m[0]}" stroke-width="5"`) + oval(48, 20, 17, 4.6, "none", `stroke="${m[3]}" stroke-width="3.2"`) +
    (t === 2 ? sparkle(48, 8, 8) : "")
  );
};

/** D: each eye is a galaxy around a black hole. */
const galaxy: Draw = (m, t) => {
  const whirl = (cx: number, cy: number, r: number, way: 1 | -1) => {
    const arms = [2, 3, 4][t]!;
    const tint = (k: number, a: number) => (t === 2 ? hsl(185 + 150 * k + a * 20, 95, 88 - 30 * k) : k < 0.35 ? m[4] : k < 0.6 ? m[3] : k < 0.8 ? (a % 2 ? LILAC : m[2]) : a % 2 ? PURPLE : m[1]);
    return (
      circle(cx, cy, r, "url(#sky)") +
      times(arms, (a) => times(46, (i) => { const k = i / 45; const angle = way * (k * 3.9 + (a / arms) * TURN); const [x, y] = polar(r * (0.36 + 0.58 * k), angle, cx, cy); return circle(x, y, r * (0.15 - 0.085 * k), tint(k, a), `opacity="${(1 - k * 0.35).toFixed(2)}"`); }).join("")).join("") +
      times(26, (i) => circle(...polar(r * (0.45 + 0.5 * grain(i, 3)), grain(i, 5) * TURN, cx, cy), 0.35 + 0.6 * grain(i, 8), "#fff")).join("") +
      circle(cx, cy, r * 0.43, m[4], 'opacity=".55"') + circle(cx, cy, r * 0.38, INK) + circle(cx - r * 0.13, cy - r * 0.14, r * 0.12, "#fff") +
      circle(cx, cy, r - 0.8, "none", `stroke="url(#g)" stroke-width="2.6"`)
    );
  };
  return (
    defs(...common(m), radial("sky", [PLUM, NIGHT, INK], [0.5, 0.5], 0.55)) +
    (t === 2 ? group('transform="rotate(-16 48 49)"', oval(48, 49, 46.5, 15, "none", `stroke="${LILAC}" stroke-width="1" opacity=".7"`) + oval(48, 49, 43, 11, "none", `stroke="${m[3]}" stroke-width=".7" opacity=".6"`)) : "") +
    group('filter="url(#s)"', whirl(25, 49, 22.500, 1) + (t === 1 ? winked(m, 71.5, 51, 21) : whirl(71, 49, 22.500, -1))) +
    (t === 2 ? sparkle(50, 13, 11) + circle(88, 20, 3.4, m[2]) + circle(87, 19, 1.2, "#fff") + circle(10, 82, 2.6, PURPLE) + sparkle(80, 84, 6, LILAC) : t === 1 ? sparkle(50, 15, 6) : "")
  );
};

/** E: arms: the eyes under a crown, between two laurels. */
const crowned: Draw = (m, t) => {
  const leaf = (a: number, tilt: number, size: number) => { const [x, y] = polar(39, a, 48, 50); return group(`transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((a * 360) / TURN + 90 + tilt).toFixed(0)}) scale(${size})"`, path("M0 0C3-5 9-6 14 0C9 5 3 4 0 0Z", "url(#g)", `stroke="${m[0]}" stroke-width=".9"`)); };
  const branch = stroke(line(times(16, (i) => polar(39, TURN * (0.27 + i * 0.0175), 48, 50))), m[1], 1.8) + times(6, (i) => { const a = TURN * (0.28 + i * 0.047), size = 0.92 - i * 0.06; return leaf(a, 38, size) + leaf(a + 0.07, -38, size); }).join("") + leaf(TURN * 0.535, 0, 0.6);
  const stones = [PURPLE, "#ff7fc8", "#4fc9f5"];
  return (
    defs(...common(m)) +
    (t === 2 ? repeat(20, (i) => polygon([[48, 52], polar(47, (i / 20) * TURN - 0.07, 48, 48), polar(47, (i / 20) * TURN + 0.07, 48, 48)], LILAC, 'opacity=".28"')) : "") +
    (t > 0 ? group('filter="url(#s)"', branch + group('transform="matrix(-1 0 0 1 96 0)"', branch)) : "") +
    group('filter="url(#s)"',
      jewel(m, t, 30, 58, 18, 1) + (t === 1 ? winked(m, 67, 59, 16) : jewel(m, t, 66, 58, 18, 2)) +
      path("M25 37L20 12L34 23L48 5L62 23L76 12L71 37Q48 31 25 37Z", "url(#g)", `stroke="${m[0]}" stroke-width="1.200" stroke-linejoin="round"`) +
      path("M25 37L23.800 31Q48 25 72.200 31L71 37Q48 31 25 37Z", m[1]) +
      [[20, 12], [48, 5], [76, 12]].map(([x, y]) => circle(x!, y!, 3.200, t === 2 ? "#fff" : PURPLE, `stroke="${m[0]}" stroke-width=".8"`)).join("") +
      [35, 48, 61].map((x, i) => oval(x, x === 48 ? 22 : 26, 3, 4, t === 2 ? stones[i]! : PURPLE, `stroke="${m[4]}" stroke-width=".9"`)).join("")) +
    (t === 2 ? sparkle(84, 34, 8) + sparkle(12, 36, 6) : "")
  );
};
void ring;

const wrap = (svg: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${svg}</svg>`)}`;
const three = (draw: Draw) => ([0, 1, 2] as const).map((t) => wrap(draw(Object.values(RAMPS)[t]!, t, 1)));
const img = (src: string, size: number) => `<img src="${src}" width="${size}" height="${size}" alt="">`;
const card = (name: string, text: string, all: string[]) => `<figure><div class="big">${all.map((s) => img(s, 156)).join("")}</div><div class="small">${all.map((s) => img(s, 44)).join("")}<span style="width:16px"></span>${all.map((s) => img(s, 24)).join("")}</div><figcaption><b>${name}</b><br>${text}</figcaption></figure>`;
const now = (["gold", "platinum", "diamond"] as const).map((r) => trophyUrl("look", r)!);
writeFileSync(process.argv[2]!, `<!doctype html><html lang="fr"><meta charset="utf-8"><title>The look</title><style>
body{margin:0;padding:32px;background:${INK};color:#f4f2f7;font:15px/1.45 system-ui,sans-serif}h2{font-size:21px;margin:0 0 14px}
.row{display:grid;grid-template-columns:repeat(2,1fr);gap:16px}figure{margin:0;padding:20px;border-radius:16px;background:#1a1720}.big{display:flex;gap:14px}.small{display:flex;align-items:center;gap:8px;margin:14px 0 10px}figcaption{color:#b9b3c4}figcaption b{font-size:16px;color:#fff}</style>
<h2>The look : cinq propositions</h2><div class="row">${card("Aujourd’hui", "Pour comparer.", now)}${card("A · Joyaux", "Les yeux deviennent des pierres taillées, serties dans le métal.", three(jewels))}${card("B · Masque royal", "Un masque de carnaval, de plus en plus de plumes.", three(mask))}${card("C · Séraphin", "L’ange couvert d’yeux : ailes, auréole, puis anneaux.", three(seraph))}${card("D · Galaxies", "Chaque œil est une galaxie autour d’un trou noir.", three(galaxy))}${card("E · Couronnés", "Les joyaux sous une couronne, puis des lauriers.", three(crowned))}</div></html>`);
