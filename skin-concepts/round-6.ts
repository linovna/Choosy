/** Sixth round of drafts for Lino: The look, sober, from the logo; its galaxies, further; and three trios for broken ice with the frosted diamond. */
import { writeFileSync } from "node:fs";
import { played, type Scene } from "@/lib/trophies/scene";
import { circle, NIGHT, PLUM, PURPLE, stroke, defs, eye, grain, group, INK, LILAC, line, linear, path, polar, polygon, RAMPS, radial, repeat, shadow, sparkle, times, TURN, type Draw, type Ramp } from "@/lib/trophies/draw";

type Tier = 0 | 1 | 2;
type Point = readonly [number, number];

// ---- Stickers ----
const sparks = (t: Tier) => (t === 2 ? sparkle(80, 15, 11) + sparkle(14, 78, 7) + sparkle(15, 17, 5, LILAC) : t === 1 ? sparkle(81, 15, 7) : "");
const sticker = (m: Ramp, t: Tier, outer: string, inner: string, film: string, more = "", edge = "#fff") =>
  defs(`<clipPath id="o"><path d="M0 0H96V58L58 96H0Z"/></clipPath><clipPath id="c"><path d="${inner}"/></clipPath>`, linear("f", ["#fff", m[2], m[1]]), shadow("s", 1.5, 1.5), radial("v", [["#fff", 0], ["#ffffff00", 1]], [0.34, 0.28], 0.5), more) +
  group('filter="url(#s)"', group('clip-path="url(#o)"', path(outer, edge) + group('clip-path="url(#c)"', film) + eye(37, 47, 10.5) + eye(59, 47, 10.5, { wink: t === 1 })) + path("M83 71Q66 66 70 84Q71 85 83 71Z", "url(#f)")) + sparks(t);
/** With straight sides, through these radii one after the other. */
const cut = (radii: number[], n: number, turn = -TURN / 4, less = 0) => `${line(times(n, (i) => polar(radii[i % radii.length]! - less, (i / n) * TURN + turn)))}Z`;

const hsl = (h: number, s: number, l: number) => `hsl(${Math.round((h + 720) % 360)} ${Math.round(s)}% ${Math.round(l)}%)`;

type Tone = (t: Tier, at: number, light: number) => string;
/** Those of the first draft. */
const first: Tone = (t, at, light) => {
  const l = 58 + 30 * light;
  return t === 0 ? hsl(40 + 20 * Math.sin(at * TURN), 98, l) : t === 1 ? hsl(250 + 95 * Math.sin(at * TURN), 62, l + 13) : hsl(at * 360, 96, l + 2);
};
/** The same, with a platinum almost without colour, so that the rainbow belongs to the diamond. */
const apart: Tone = (t, at, light) => (t === 1 ? hsl(250 + 95 * Math.sin(at * TURN), 30, 74 + 24 * light) : t === 2 ? hsl(at * 360, 98, 54 + 34 * light) : first(t, at, light));
/** Opal: the pastels of the first draft, around the metal of each. */
const opal: Tone = (t, at, light) => {
  const l = 62 + 30 * light;
  return t === 0 ? hsl(28 + 30 * Math.sin(at * TURN), 96, l) : t === 1 ? hsl(225 + 45 * Math.sin(at * TURN), 38, l + 8) : hsl(205 + 115 * Math.sin(at * TURN * 0.9), 94, l - 2);
};
const shards = (t: Tier, from: "grid" | "middle", tone: Tone) => {
  const line_ = 'stroke="#fff" stroke-opacity=".6" stroke-width=".6" stroke-linejoin="round"';
  if (from === "grid") {
    const n = 8, step = 96 / (n - 1);
    const p = (i: number, j: number): Point => [i * step + (grain(i, j) - 0.5) * 10, j * step + (grain(j + 3, i + 5) - 0.5) * 10];
    return times((n - 1) ** 2, (k) => {
      const [i, j] = [k % (n - 1), Math.floor(k / (n - 1))];
      const [a, b, c, d] = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)];
      return (grain(k, 2) > 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]).map((shard, side) => polygon(shard, tone(t, (i + j * 0.6) / 7 + (grain(k, side + 7) - 0.5) * 0.25, grain(k + side * 31, 4)), line_)).join("");
    }).join("");
  }
  // It was struck in the middle: long pieces leave from there.
  const spokes = [12, 16, 20][t]!;
  const radii = [0, 15, 29, 52];
  const p = (ringAt: number, i: number): Point => polar(radii[ringAt]! * (1 + (ringAt && ringAt < 3 ? (grain(i % spokes, ringAt) - 0.5) * 0.34 : 0)), ((i + (ringAt % 2) * 0.5 + (grain(i % spokes, ringAt + 4) - 0.5) * 0.5) / spokes) * TURN);
  return times(3, (r) => times(spokes, (i) => {
    const [a, b, c, d] = [p(r, i), p(r, i + 1), p(r + 1, i), p(r + 1, i + 1)];
    return (r ? [[a, b, c], [b, c, d]] : [[a, c, d]]).map((shard, side) => polygon(shard, tone(t, i / spokes + (grain(i, r + side * 5) - 0.5) * 0.2, grain(i + side * 17, r + 9)), line_)).join("");
  }).join("")).join("");
};
const glare = path("M-4 60L52 -8H66L-4 78ZM34 104L104 18V27L44 104Z", "#fff", 'opacity=".28"');
const ice = (outlines: [string, string][], from: "grid" | "middle") => (tone: Tone): Draw => (m, t) => sticker(m, t, outlines[t]![0], outlines[t]![1], shards(t, from, tone) + glare);
const both = (radii: number[], n: number, turn?: number, less = 4.4): [string, string] => [cut(radii, n, turn), cut(radii, n, turn, less)];
/** A: cut as a gem: round, eight sides, then a star with sharp points. */
const iceStar = ice([both([43], 60), both([44], 8, TURN / 16), both([47, 33], 16, undefined, 5)], "grid");
/** B: struck in the middle: the pieces fly out. */
const iceBurst = ice([both([43], 12, 0), both([44, 39], 16), both([47, 37, 43, 35, 47, 38, 41, 36], 24, undefined, 4.6)], "middle");
/** C: a crystal of snow, with six arms. */
const crystal: [string, string] = [0, 4].map((less) => {
  const arm: Point[] = [[25, -0.5], [35, -0.3], [40, -0.24], [47, 0], [40, 0.24], [35, 0.3]];
  return `${line(times(6, (i) => arm.map(([r, a]) => polar(r - less * (r > 45 ? 1.7 : 1), a * (1 - less * 0.02) + (i / 6) * TURN - TURN / 4))).flat())}Z`;
}) as [string, string];
const iceCrystal = ice([both([43], 60), both([44], 6, 0), crystal], "grid");


// ---- Broken ice: three trios around the frosted diamond ----
type Shard = Point[];
const gridShards = (n = 8): Shard[] => {
  const step = 96 / (n - 1);
  const p = (i: number, j: number): Point => [i * step + (grain(i, j) - 0.5) * 10, j * step + (grain(j + 3, i + 5) - 0.5) * 10];
  return times((n - 1) ** 2, (k) => {
    const [i, j] = [k % (n - 1), Math.floor(k / (n - 1))];
    const [a, b, c, d] = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)];
    return grain(k, 2) > 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
  }).flat();
};
const middle = (shard: Shard): Point => [shard.reduce((s, [x]) => s + x, 0) / shard.length, shard.reduce((s, [, y]) => s + y, 0) / shard.length];
type Paint = (x: number, y: number, light: number, odd: number) => string;
const painted = (paint: Paint) => gridShards().map((shard, k) => polygon(shard, paint(...middle(shard), grain(k, 4), grain(k, 9)), 'stroke="#fff" stroke-opacity=".75" stroke-width=".6" stroke-linejoin="round"')).join("");
const OUTLINES: [string, string][] = [both([43], 60), both([44], 8, TURN / 16), both([47, 33], 16, undefined, 5)];
const iceOf = (paints: [Paint, Paint, Paint]): Draw => (m, t) => sticker(m, t, OUTLINES[t]![0], OUTLINES[t]![1], painted(paints[t]) + glare);
/** Frost: almost white, a few chips of colour. */
const frost = (base: number, chips: number[], share: number, saturation = 92): Paint => (_x, _y, light, odd) =>
  odd > 1 - share ? hsl(chips[Math.floor(light * chips.length)]!, saturation, 80) : hsl(base + 14 * light, 72, 78 + 20 * light);
const firstPaint = (t: 0 | 1 | 2): Paint => (x, y, light, odd) => first(t, (x / 96 + (y / 96) * 0.6) / 1.6 + (odd - 0.5) * 0.25, light);
const DIAMOND = frost(200, [318, 265, 172, 48], 0.16);
const TRIOS: [string, string, Draw][] = [
  ["1 · Premier jet et givre", "L’or et le platine du premier jet, le diamant givré que tu as choisi.", iceOf([firstPaint(0), firstPaint(1), DIAMOND])],
  ["2 · Tout givré", "Les trois en givre : l’or devient du givre doré, le platine du givre argenté, chacun avec quelques éclats de couleur.", iceOf([(x, y, l, o) => (o > 0.86 ? hsl([20, 330, 48][Math.floor(l * 3)]!, 95, 70) : hsl(40 + 10 * l, 96, 66 + 26 * l)), (x, y, l, o) => (o > 0.86 ? hsl([265, 190, 320][Math.floor(l * 3)]!, 70, 80) : hsl(225 + 20 * l, 22, 78 + 20 * l)), DIAMOND])],
  ["3 · Givre vif", "Un or plus chaud, du miel au corail ; un platine argent et lilas ; un diamant givré aux éclats plus nombreux.", iceOf([firstPaint(0), (x, y, l, o) => hsl(o > 0.5 ? 268 : 210, o > 0.5 ? 55 : 25, 74 + 22 * l), frost(200, [318, 265, 172, 48, 210], 0.3, 96)])],
];

// ---- The look: the eyes of the logo, in metal ----
/** As in `docs/brand/mascot.md`: everything is a part of the radius. */
const LOGO = { left: 24.5, right: 71.5, y: 48, r: 22 };
const reflections = (cx: number, cy: number, r: number, shade: string, deep: string, more = "") =>
  group(`transform="translate(${cx} ${cy}) rotate(-7.52) scale(${r})" ${more}`, path("M-1 0A1 1 0 0 0 1 0A1 .739 0 0 1-1 0Z", shade) + path("M-1 0A1 1 0 0 0 1 0A1 .901 0 0 1-1 0Z", deep));
const pupil = (cx: number, cy: number, r: number, diamond: boolean, glint = "#fff") => {
  const [x, y] = [cx + 0.36 * r, cy - 0.12 * r];
  return circle(x, y, 0.33 * r, INK) + (diamond ? sparkle(x - 0.08 * r, y - 0.09 * r, 0.2 * r, glint) : circle(x - 0.1 * r, y - 0.1 * r, 0.1 * r, glint)) + circle(x + 0.12 * r, y + 0.12 * r, 0.04 * r, glint, 'opacity=".75"');
};
const shine = (cx: number, cy: number, r: number, colour = "#fff") =>
  group(`transform="translate(${cx} ${cy}) scale(${r})"`, '<path d="M-.81-.2175A.8375.8375 0 0 1-.3-.7825" fill="none" stroke="' + colour + '" stroke-width=".085" stroke-linecap="round"/>' + circle(-0.115, -0.83, 0.0425, colour));
const pair = (one: (cx: number) => string) => one(LOGO.left) + one(LOGO.right);

/** A: struck in the metal, in flat tones, exactly as the logo. */
const struck: Draw = (m, t) =>
  pair((cx) => circle(cx, LOGO.y, LOGO.r, m[2]) + reflections(cx, LOGO.y, LOGO.r, m[1], m[0]) + pupil(cx, LOGO.y, LOGO.r, t === 2) + shine(cx, LOGO.y, LOGO.r)) +
  (t === 2 ? sparkle(48, 16, 7, LILAC) : "");
/** B: the purple eye of the logo, set in a thin ring of its metal, as a jewel. */
const set_: Draw = (m, t) =>
  defs(linear("g", [m[4], m[3], m[2], m[1], m[2], m[3]])) +
  pair((cx) => {
    const r = LOGO.r - 2.6;
    return circle(cx, LOGO.y, LOGO.r, "url(#g)") + circle(cx, LOGO.y, LOGO.r - 0.9, "none", `stroke="${m[0]}" stroke-width=".6" opacity=".5"`) + circle(cx, LOGO.y, r, PURPLE) + reflections(cx, LOGO.y, r, "#8a24e6", "#7415cc") + pupil(cx, LOGO.y, r, t === 2) + shine(cx, LOGO.y, r);
  }) +
  (t === 2 ? sparkle(48, 16, 7, LILAC) : "");
/** C: polished: the same, with a light that turns on the metal, and fine grooves, as on a record. */
const polished: Draw = (m, t) =>
  defs(radial("b", [m[4], m[3], m[2], m[2], m[1]], [0.34, 0.28], 0.9)) +
  pair((cx) => circle(cx, LOGO.y, LOGO.r, "url(#b)") + repeat(5, (i) => circle(cx, LOGO.y, 9.5 + i * 2.4, "none", `stroke="${m[0]}" stroke-width=".35" opacity=".28"`)) + reflections(cx, LOGO.y, LOGO.r, m[1], m[0], 'opacity=".75"') + pupil(cx, LOGO.y, LOGO.r, t === 2) + shine(cx, LOGO.y, LOGO.r)) +
  (t === 2 ? sparkle(48, 16, 7, LILAC) : "");

/** D: galaxies. The eye of the logo, its reflections and its white comma, around a spiral that turns, and a black hole for a pupil. */
const galaxy: Draw = (m, t) => {
  const arms = [2, 2, 3][t]!;
  const whirl = (cx: number, way: 1 | -1, id: string) => {
    const r = LOGO.r;
    const dust = (k: number, a: number) => (t === 2 ? hsl(195 + 125 * k + a * 12, 95, 90 - 34 * k) : k < 0.3 ? m[4] : k < 0.65 ? m[3] : k < 0.85 ? (a % 2 ? LILAC : m[2]) : m[1]);
    const spiral = times(arms, (a) => times(70, (i) => {
      const k = i / 69;
      const angle = way * (k * 4.4 + (a / arms) * TURN);
      const [x, y] = polar(r * (0.3 + 0.66 * k), angle, cx, LOGO.y);
      return circle(x, y, r * (0.13 - 0.09 * k), dust(k, a), `opacity="${(0.95 - k * 0.45).toFixed(2)}"`);
    }).join("")).join("") + times(40, (i) => circle(...polar(r * (0.32 + 0.64 * grain(i, 3 + way)), grain(i, 5 + way) * TURN, cx, LOGO.y), 0.3 + 0.55 * grain(i, 8), "#fff", `opacity="${(0.5 + 0.5 * grain(i, 2)).toFixed(2)}"`)).join("");
    const [px, py] = [cx + 0.36 * r * 0.5, LOGO.y - 0.12 * r * 0.5];
    return (
      defs(`<clipPath id="${id}"><circle cx="${cx}" cy="${LOGO.y}" r="${r}"/></clipPath>`) +
      circle(cx, LOGO.y, r, "url(#sky)") +
      group(`clip-path="url(#${id})"`, group(`class="${id}spin"`, spiral) + reflections(cx, LOGO.y, r, NIGHT, INK, 'opacity=".55"')) +
      // The black hole: its light bent all around it, then nothing.
      circle(px, py, r * 0.42, t === 2 ? "#fff6d8" : m[4], 'opacity=".35"') + circle(px, py, r * 0.37, "none", `stroke="${t === 2 ? "#ffe4a8" : m[3]}" stroke-width="1.1"`) + circle(px, py, r * 0.33, INK) +
      circle(px - 0.1 * r, py - 0.1 * r, 0.1 * r, "#fff") +
      shine(cx, LOGO.y, r) + circle(cx, LOGO.y, r - 0.7, "none", `stroke="url(#rim)" stroke-width="1.6"`)
    );
  };
  return (
    defs(radial("sky", t === 2 ? ["#3b2a8f", "#1b1650", INK] : [PLUM, NIGHT, INK], [0.5, 0.5], 0.6), linear("rim", [m[4], m[2], m[1], m[3]])) +
    whirl(LOGO.left, 1, "l") + whirl(LOGO.right, -1, "r") +
    (t === 2 ? sparkle(48, 15, 6, LILAC) : "")
  );
};
const galaxyScene: Scene = { lspin: { origin: `${LOGO.left}px ${LOGO.y}px`, frames: "to{transform:rotate(360deg)}" }, rspin: { origin: `${LOGO.right}px ${LOGO.y}px`, frames: "to{transform:rotate(-360deg)}" } };

const wrap = (svg: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${svg}</svg>`)}`;
const img = (src: string, size: number) => `<img src="${src}" width="${size}" height="${size}" alt="">`;
const [GOLD, PLAT, DIA] = Object.values(RAMPS) as [Ramp, Ramp, Ramp];
const three = (draw: Draw) => ([GOLD, PLAT, DIA] as const).map((m, t) => wrap(draw(m, t as 0 | 1 | 2, 1)));
const card = (name: string, text: string, all: string[]) =>
  `<figure><div class="big">${all.map((s) => img(s, 150)).join("")}</div><div class="small">${all.map((s) => img(s, 44)).join("")}<span style="width:16px"></span>${all.map((s) => img(s, 24)).join("")}</div><figcaption><b>${name}</b><br>${text}</figcaption></figure>`;
const STYLE = `body{margin:0;padding:32px;background:${INK};color:#f4f2f7;font:15px/1.45 system-ui,sans-serif}h2{font-size:21px;margin:0 0 4px}p{margin:0 0 16px;color:#b9b3c4}
.row{display:grid;grid-template-columns:repeat(2,1fr);gap:16px;margin-bottom:34px}figure{margin:0;padding:20px;border-radius:16px;background:#1a1720}.big{display:flex;gap:14px}.small{display:flex;align-items:center;gap:8px;margin:14px 0 10px}figcaption{color:#b9b3c4}figcaption b{font-size:16px;color:#fff}`;
const LOOKS: [string, string, Draw][] = [
  ["A · Frappé", "Le logo exact, en aplats du métal : ses reflets en bas, sa virgule blanche.", struck],
  ["B · Serti", "L’œil violet du logo tel quel, serti dans un anneau de métal, comme un bijou.", set_],
  ["C · Poli", "Le métal poli, avec de fins sillons de disque sous les mêmes reflets.", polished],
  ["D · Galaxies", "Approfondi : la forme et les reflets du logo, une spirale qui tourne, un trou noir pour pupille.", galaxy],
];
writeFileSync(process.argv[2]!, JSON.stringify({
  html: `<!doctype html><html lang="fr"><meta charset="utf-8"><title>The look et glace brisée</title><style>${STYLE}</style>
<h2>The look : à partir du logo</h2><p>Les yeux du logo, tels quels, dans le métal de chaque disque. Le platine garde les deux yeux ouverts, comme le logo.</p>
<div class="row">${LOOKS.map(([n, d, draw]) => card(n, d, three(draw))).join("")}</div>
<h2>Glace brisée : trois trios autour du givre</h2><p>Le diamant givré que tu as choisi, avec l’or et le platine accordés de trois façons.</p>
<div class="row">${TRIOS.map(([n, d, draw]) => card(n, d, three(draw))).join("")}</div></html>`,
  galaxy: ([GOLD, PLAT, DIA] as const).map((m, t) => galaxy(m, t as 0 | 1 | 2, 1) + played(galaxyScene, 6000).replace(/animation:(\w+) 6000ms ease-in-out both/g, "animation:$1 6000ms linear infinite")),
  look: LOOKS.slice(0, 3).map(([n, , draw]) => [n, ([GOLD, PLAT, DIA] as const).map((m, t) => draw(m, t as 0 | 1 | 2, 1))]),
  ice: TRIOS.map(([n, , draw]) => [n, ([GOLD, PLAT, DIA] as const).map((m, t) => draw(m, t as 0 | 1 | 2, 1))]),
}));
void stroke; void eye; void line; void linear; void shadow; void opal;
