/** Fifth round of drafts for Lino: the diamond of broken ice. Gold and platinum keep the colours of the first draft, or of the opal. */
import { writeFileSync } from "node:fs";
import { defs, eye, grain, group, INK, LILAC, line, linear, path, polar, polygon, RAMPS, radial, repeat, shadow, sparkle, times, TURN, type Draw, type Ramp } from "@/lib/trophies/draw";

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


// ---- The diamonds ----
const at2 = (t: number, stops: [number, number, number][]) => {
  const x = Math.max(0, Math.min(0.999, t)) * (stops.length - 1), k = Math.floor(x), f = x - k;
  return [0, 1, 2].map((c) => stops[k]![c]! + (stops[k + 1]![c]! - stops[k]![c]!) * f) as [number, number, number];
};
type Paint = (x: number, y: number, light: number, odd: number) => string;
const along = (stops: [number, number, number][], spread: number): Paint => (x, y, light, odd) => {
  const [h, s, l] = at2((x * 0.55 + y) / 150 + 0.02 + (odd - 0.5) * 0.12, stops);
  return hsl(h, s, l + (light - 0.5) * spread);
};
const frost: Paint = (_x, _y, light, odd) => (odd > 0.84 ? hsl([318, 265, 172, 48][Math.floor(light * 4)]!, 92, 82) : hsl(200 + 14 * light, 72, 78 + 20 * light));
const aurora = along([[168, 72, 78], [190, 82, 74], [218, 85, 76], [262, 80, 78], [312, 75, 82]], 18);
const pearl = along([[190, 55, 91], [265, 50, 91], [330, 62, 92], [40, 70, 92], [165, 45, 90]], 11);
const glacier: Paint = (x, y, light, odd) => (odd > 0.9 ? LILAC : hsl(203 + 12 * odd, 88, 92 - ((x * 0.4 + y) / 134) * 42 + (light - 0.5) * 26));
const polar_: Paint = (x, y, light) => hsl(228 + 30 * ((x + y) / 192), 62, 13 + 18 * light);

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
const struckShards = (spokes = 20): Shard[] => {
  const radii = [0, 15, 29, 52];
  const p = (r: number, i: number): Point => polar(radii[r]! * (1 + (r && r < 3 ? (grain(i % spokes, r) - 0.5) * 0.34 : 0)), ((i + (r % 2) * 0.5 + (grain(i % spokes, r + 4) - 0.5) * 0.5) / spokes) * TURN);
  return times(3, (r) => times(spokes, (i) => { const [a, b, c, d] = [p(r, i), p(r, i + 1), p(r + 1, i), p(r + 1, i + 1)]; return r ? [[a, b, c], [b, c, d]] : [[a, c, d]]; }).flat()).flat();
};
const middle = (shard: Shard): Point => [shard.reduce((s, [x]) => s + x, 0) / shard.length, shard.reduce((s, [, y]) => s + y, 0) / shard.length];
const painted = (all: Shard[], paint: Paint, line_ = (_: Point) => 'stroke="#fff" stroke-opacity=".75" stroke-width=".6" stroke-linejoin="round"') =>
  all.map((shard, k) => { const c = middle(shard); return polygon(shard, paint(...c, grain(k, 4), grain(k, 9)), line_(c)); }).join("");
const dia = (outline: [string, string], film: string, edge = "#fff"): Draw => (m) => sticker(m, 2, outline[0], outline[1], film + glare, "", edge);
const STAR = both([47, 33], 16, undefined, 5);
const BURST = both([47, 37, 43, 35, 47, 38, 41, 36], 24, undefined, 4.6);
/** Sharp, with eight long points and eight short: a star of ice. */
const NOVA = both([47.5, 31, 40, 31], 32, undefined, 4.4);

/** The pieces leave each other: no edge holds them. */
const apartShards = (paint: Paint): Draw => () => {
  const n = 11;
  const pieces = times(n, (i) => {
    const [a, b] = [i, i + 1].map((k) => ((k + (grain(k % n, 3) - 0.5) * 0.45) / n) * TURN - TURN / 4) as [number, number];
    const far = [47, 40, 44, 38, 46, 41][i % 6]!;
    const mid = (a + b) / 2;
    const out = 2.4;
    const move = ([x, y]: Point): Point => [x + Math.cos(mid) * out, y + Math.sin(mid) * out];
    const [p, q, r, s, tip] = [polar(15, a), polar(15, b), polar(far * 0.78, b), polar(far * 0.78, a), polar(far - out, mid + (grain(i, 8) - 0.5) * 0.2)].map(move) as [Point, Point, Point, Point, Point];
    const heart = move(polar(far * 0.55, mid));
    return [[p, q, heart], [q, r, heart], [r, tip, heart], [tip, s, heart], [s, p, heart]].map((f, k) => polygon(f, paint(...middle(f), grain(i, k), grain(k, i + 3)), 'stroke="#fff" stroke-opacity=".8" stroke-width=".5" stroke-linejoin="round"')).join("");
  }).join("");
  const core = times(8, (i) => polygon([[48, 48], polar(17, (i / 8) * TURN), polar(17, ((i + 1) / 8) * TURN)], paint(...polar(12, (i / 8) * TURN), grain(i, 2), 0.3))).join("");
  return defs(shadow("s", 1.5, 1.5)) + group('filter="url(#s)"', pieces + core) + eye(37, 47, 10.5) + eye(59, 47, 10.5) + sparks(2);
};
/** The stone itself, seen from the side. */
const brilliant = (paint: Paint): Draw => () => {
  const [L, R, top, girdle, tip] = [4, 92, 14, 36, 91];
  const xs = [L, 26, 48, 70, R];
  const crown = [20, 39, 57, 76];
  const facets: Shard[] = [];
  times(4, (i) => { facets.push([[xs[i]!, girdle], [crown[i]!, top], [xs[i + 1]!, girdle]]); if (i < 3) facets.push([[crown[i]!, top], [crown[i + 1]!, top], [xs[i + 1]!, girdle]]); });
  times(4, (i) => { const [a, b] = [xs[i]!, xs[i + 1]!]; const low: Point = [48 + ((a + b) / 2 - 48) * 0.55, 62]; facets.push([[a, girdle], [b, girdle], low], [[a, girdle], low, [48, tip]], [[b, girdle], low, [48, tip]]); });
  return defs(shadow("s", 1.5, 1.5)) + group('filter="url(#s)"', path(`M${crown[0]} ${top}H${crown[3]}L${R} ${girdle}L48 ${tip}L${L} ${girdle}Z`, "#fff", 'stroke="#fff" stroke-width="6" stroke-linejoin="round"') + painted(facets, paint)) + eye(37, 46, 10.5) + eye(59, 46, 10.5) + sparkle(84, 14, 10) + sparkle(14, 72, 7) + sparkle(12, 14, 5, LILAC);
};

const wrap = (svg: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${svg}</svg>`)}`;
const img = (src: string, size: number) => `<img src="${src}" width="${size}" height="${size}" alt="">`;
const [GOLD, PLAT, DIA] = Object.values(RAMPS) as [Ramp, Ramp, Ramp];
const metals: [string, string, string][] = [["Premier jet", wrap(iceStar(first)(GOLD, 0, 1)), wrap(iceStar(first)(PLAT, 1, 1))], ["Opale", wrap(iceStar(opal)(GOLD, 0, 1)), wrap(iceStar(opal)(PLAT, 1, 1))]];
const edgeOf = ([x, y]: Point) => `stroke="${hsl(165 + ((x * 0.5 + y) / 144) * 150, 95, 74)}" stroke-width=".9" stroke-linejoin="round"`;
const OPTIONS: [string, string, Draw][] = [
  ["1 · Givre", "Presque blanc, quelques éclats de couleur seulement. Même étoile.", dia(STAR, painted(gridShards(), frost))],
  ["2 · Aurore", "Un seul dégradé, du turquoise au rose, au lieu de couleurs au hasard.", dia(STAR, painted(gridShards(), aurora))],
  ["3 · Nacre", "Des reflets de perle, très pâles.", dia(NOVA, painted(gridShards(), pearl))],
  ["4 · Glacier", "Le bleu du diamant de l’app, en facettes contrastées.", dia(BURST, painted(struckShards(), glacier))],
  ["5 · Nuit polaire", "Glace sombre : seules les fêlures portent les couleurs.", dia(NOVA, painted(gridShards(), polar_, edgeOf), "#d9f6ff")],
  ["6 · Éclats", "Nouvelle forme : les morceaux se séparent, sans bord blanc.", apartShards(aurora)],
  ["7 · Brillant", "Nouvelle forme : la pierre taillée, vue de côté.", brilliant(aurora)],
  ["8 · Cristal de givre", "Le flocon du tour précédent, en givre.", dia(crystal, painted(gridShards(), frost))],
];
writeFileSync(process.argv[2]!, `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Glace brisée : le diamant</title><style>
body{margin:0;padding:32px;background:${INK};color:#f4f2f7;font:15px/1.45 system-ui,sans-serif}h2{font-size:21px;margin:30px 0 2px}h2:first-child{margin-top:0}p{margin:0 0 14px;color:#b9b3c4}
.row{display:grid;grid-template-columns:repeat(2,1fr);gap:16px}figure{margin:0;padding:18px;border-radius:16px;background:#1a1720}.big{display:flex;gap:10px;align-items:center}.small{display:flex;align-items:center;gap:8px;margin:12px 0 10px}figcaption b{font-size:16px;color:#fff}figcaption{color:#b9b3c4}.big img:last-child{margin-left:8px}</style>
<h2>Glace brisée : huit diamants</h2><p>L’or et le platine ne bougent pas : à gauche ceux du premier jet, puis ceux d’Opale. Le diamant proposé est à droite, puis les trois en petit.</p>
<div class="row">${OPTIONS.map(([name, text, draw]) => { const d = wrap(draw(DIA, 2, 1)); return `<figure><div class="big">${metals.flatMap(([, g, p]) => [img(g, 74), img(p, 74)]).join("")}${img(d, 168)}</div><div class="small">${metals.map(([, g, p]) => [g, p, d].map((x) => img(x, 40)).join("")).join('<span style="width:20px"></span>')}<span style="width:20px"></span>${[metals[0]![1], metals[0]![2], d].map((x) => img(x, 24)).join("")}</div><figcaption><b>${name}</b><br>${text}</figcaption></figure>`; }).join("")}</div></html>`);
