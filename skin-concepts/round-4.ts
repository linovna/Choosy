/** Fourth round of drafts for Lino: broken ice, three shapes in three palettes. */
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


const wrap = (svg: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${svg}</svg>`)}`;
const three = (draw: Draw) => ([0, 1, 2] as const).map((t) => wrap(draw(Object.values(RAMPS)[t]!, t, 1)));
const img = (src: string, size: number) => `<img src="${src}" width="${size}" height="${size}" alt="">`;
const card = (name: string, all: string[]) => `<figure><div class="big">${all.map((s) => img(s, 112)).join("")}</div><div class="small">${all.map((s) => img(s, 44)).join("")}${all.map((s) => img(s, 24)).join("")}</div><figcaption><b>${name}</b></figcaption></figure>`;
const PALETTES: [string, string, Tone][] = [["1 · Premier jet", "Exactement les couleurs du premier dessin.", first], ["2 · Premier jet, platine plus pâle", "Les mêmes, mais l’arc-en-ciel est réservé au diamant.", apart], ["3 · Opale", "Les mêmes pastels, resserrés autour de chaque métal : le diamant va du turquoise au rose.", opal]];
const FORMS: [string, (tone: Tone) => Draw][] = [["A · Étoile taillée", iceStar], ["B · Impact", iceBurst], ["C · Cristal", iceCrystal]];
writeFileSync(process.argv[2]!, `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Glace brisée : couleurs</title><style>
body{margin:0;padding:32px;background:${INK};color:#f4f2f7;font:15px/1.45 system-ui,sans-serif}h2{font-size:21px;margin:30px 0 2px}h2:first-child{margin-top:0}p{margin:0 0 14px;color:#b9b3c4}
.row{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}figure{margin:0;padding:18px;border-radius:16px;background:#1a1720}.big{display:flex;gap:8px}.small{display:flex;align-items:center;gap:8px;margin:12px 0 10px}figcaption b{font-size:16px;color:#fff}</style>
${PALETTES.map(([title, text, tone], i) => `<h2>${title}</h2><p>${text}</p><div class="row">${FORMS.map(([name, form]) => card(`${name.slice(0, 1)}${i + 1}${name.slice(1)}`, three(form(tone)))).join("")}</div>`).join("")}</html>`);
