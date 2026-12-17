/** Third round of drafts for Lino: the diamond coins, broken ice, and a richer holographic. */
import { writeFileSync } from "node:fs";
import { MOTIFS, randomFrom, type Motif } from "@/lib/pixel-avatar";
import { blob, circle, defs, eye, grain, group, INK, LILAC, line, linear, path, polar, polygon, RAMPS, radial, repeat, ring, shadow, sparkle, star, times, TURN, type Draw, type Ramp } from "@/lib/trophies/draw";
import { trophyUrl } from "@/lib/trophies";
import { Grid } from "@/lib/trophies/pixel";

type Tier = 0 | 1 | 2;
type Point = readonly [number, number];

// ---- Diamond coins ----
const points = (size: number) => (x: number, y: number) => Math.hypot(x - 12, y - 12) <= size * (0.92 + 0.09 * Math.cos(8 * Math.atan2(y - 12, x - 12)));
const coin = (motif: Motif, numbers: number[], folded = false) => {
  let next = 0;
  const shade = MOTIFS[motif](() => numbers[next++]!);
  const at = (x: number, y: number) => {
    const [u, v] = [(x - 12) / 9, (y - 12) / 9];
    return folded ? shade(Math.max(Math.abs(u), Math.abs(v)), Math.min(Math.abs(u), Math.abs(v))) : shade(u, v);
  };
  const inner = points(9.2);
  const values: number[] = [];
  for (let j = 0.5; j < 24; j++) for (let i = 0.5; i < 24; i++) if (inner(i, j)) values.push(at(i, j));
  const [low, high] = [Math.min(...values), Math.max(...values)];
  return new Grid(RAMPS.diamond).fill(points(11.6)).fill(inner, (x, y) => (((at(x, y) - low) / (high - low) - 0.5) * 1.35 + 0.5) * 4, false).svg();
};
const drawn = (seed: number, make: (r: () => number) => string) => { const r = randomFrom(seed); r(); return make(r); };
const whirl = (seed: number) => drawn(seed, (r) => coin("swirl", [r(), r(), 0.2]));
const galaxy = (seed: number) => drawn(seed, (r) => coin("swirl", [r(), r(), 0.8]));
const flake = (seed: number) => drawn(seed, (r) => coin("flower", [r(), r(), r()], true));
const spark = (seed: number) => drawn(seed, (r) => coin("swirl", [r(), r(), 0.8], true));
const chosen = coin("swirl", [0.002, 0.663, 0.202]);

// ---- Stickers ----
const sparks = (t: Tier) => (t === 2 ? sparkle(80, 15, 11) + sparkle(14, 78, 7) + sparkle(15, 17, 5, LILAC) : t === 1 ? sparkle(81, 15, 7) : "");
const sticker = (m: Ramp, t: Tier, outer: string, inner: string, film: string, more = "", edge = "#fff") =>
  defs(`<clipPath id="o"><path d="M0 0H96V58L58 96H0Z"/></clipPath><clipPath id="c"><path d="${inner}"/></clipPath>`, linear("f", ["#fff", m[2], m[1]]), shadow("s", 1.5, 1.5), radial("v", [["#fff", 0], ["#ffffff00", 1]], [0.34, 0.28], 0.5), more) +
  group('filter="url(#s)"', group('clip-path="url(#o)"', path(outer, edge) + group('clip-path="url(#c)"', film) + eye(37, 47, 10.5) + eye(59, 47, 10.5, { wink: t === 1 })) + path("M83 71Q66 66 70 84Q71 85 83 71Z", "url(#f)")) + sparks(t);
/** With straight sides, through these radii one after the other. */
const cut = (radii: number[], n: number, turn = -TURN / 4, less = 0) => `${line(times(n, (i) => polar(radii[i % radii.length]! - less, (i / n) * TURN + turn)))}Z`;

const hsl = (h: number, s: number, l: number) => `hsl(${Math.round((h + 720) % 360)} ${Math.round(s)}% ${Math.round(l)}%)`;
/** Every colour but the purple of the eyes, which would be lost in it. */
const apart = (at: number) => { const place = (((at % 1) + 1) % 1) * 290; return place < 85 ? 160 + place : 225 + place; };
/** Gold stays amber, platinum is a pale pearl, and the diamond is deep, with every colour. */
const shardTone = (t: Tier, at: number, light: number) =>
  t === 0 ? hsl(40 + 16 * Math.sin(at * TURN), 98, 50 + 40 * light) : t === 1 ? hsl(225 + 40 * Math.sin(at * TURN), 34, 70 + 28 * light) : hsl(apart(at), 97, 46 + 46 * light ** 1.3);
const shards = (t: Tier, from: "grid" | "middle") => {
  const line_ = 'stroke="#fff" stroke-opacity=".6" stroke-width=".6" stroke-linejoin="round"';
  if (from === "grid") {
    const n = 8, step = 96 / (n - 1);
    const p = (i: number, j: number): Point => [i * step + (grain(i, j) - 0.5) * 10, j * step + (grain(j + 3, i + 5) - 0.5) * 10];
    return times((n - 1) ** 2, (k) => {
      const [i, j] = [k % (n - 1), Math.floor(k / (n - 1))];
      const [a, b, c, d] = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)];
      return (grain(k, 2) > 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]).map((shard, side) => polygon(shard, shardTone(t, (i + j * 0.7) / (t === 2 ? 24 : 10) + 0.04 + (grain(k, side + 7) - 0.5) * 0.25, grain(k + side * 31, 4)), line_)).join("");
    }).join("");
  }
  // It was struck in the middle: long pieces leave from there.
  const spokes = [12, 16, 20][t]!;
  const radii = [0, 15, 29, 52];
  const p = (ringAt: number, i: number): Point => polar(radii[ringAt]! * (1 + (ringAt && ringAt < 3 ? (grain(i % spokes, ringAt) - 0.5) * 0.34 : 0)), ((i + (ringAt % 2) * 0.5 + (grain(i % spokes, ringAt + 4) - 0.5) * 0.5) / spokes) * TURN);
  return times(3, (r) => times(spokes, (i) => {
    const [a, b, c, d] = [p(r, i), p(r, i + 1), p(r + 1, i), p(r + 1, i + 1)];
    return (r ? [[a, b, c], [b, c, d]] : [[a, c, d]]).map((shard, side) => polygon(shard, shardTone(t, i / spokes + (grain(i, r + side * 5) - 0.5) * 0.2, grain(i + side * 17, r + 9)), line_)).join("");
  }).join("")).join("");
};
const glare = path("M-4 60L52 -8H66L-4 78ZM34 104L104 18V27L44 104Z", "#fff", 'opacity=".28"');
const ice = (outlines: [string, string][], from: "grid" | "middle"): Draw => (m, t) => sticker(m, t, outlines[t]![0], outlines[t]![1], shards(t, from) + glare);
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

// ---- Holographic ----
const SHAPES = [() => 42, (a: number) => 40 + 3 * Math.cos(8 * a), (a: number) => 39 + 4.5 * Math.cos(5 * a + Math.PI / 2)];
/** The colours of today's. */
const silk = (t: Tier, at: number, more = 0) =>
  t === 0 ? hsl(49 + 31 * Math.sin(at * 2 * TURN + 0.6), 96, 68 + more) : t === 1 ? hsl(250 + 60 * Math.sin(at * 2 * TURN + 0.6), 50, 84 + more * 0.7) : hsl(at * 720, 94, 74 + more);
const wheel = (t: Tier, n: number, turn: number, radius = 62, way = 1) => repeat(n, (i) => polygon([[48, 48], polar(radius, (i / n) * TURN * way - 0.02 + turn), polar(radius, ((i + 1) / n) * TURN * way + 0.02 + turn)], silk(t, i / n, 9 * Math.sin(i * 0.8))));
const grooves = (n = 10) => repeat(n, (i) => ring(6 + i * 3.8, "#fff", 0.7, 'opacity=".45"'));
const shine = circle(48, 48, 42, "url(#v)", 'opacity=".4"');

/** A: two films, one on the other: the small one turns the other way. */
const holoLayers: Draw = (m, t) => {
  const shape = t === 2 ? (a: number) => 40 + 4.6 * Math.cos(10 * a) : SHAPES[t]!;
  const small = (a: number) => (t === 2 ? 29 + 5 * Math.cos(5 * a + Math.PI / 2) : t === 1 ? 29 + 2 * Math.cos(8 * a + Math.PI) : 28);
  return sticker(m, t, blob(shape, 180), blob((a) => shape(a) - 3.8, 180),
    wheel(t, 72, 0) + grooves() + path(blob(small, 180), "#fff", 'filter="url(#s2)"') + group('clip-path="url(#c2)"', wheel(t, 60, 1.3, 62, -1) + grooves(8)) + shine,
    `<clipPath id="c2"><path d="${blob((a) => small(a) - 2.2, 180)}"/></clipPath>${shadow("s2", 0.8, 1.4, 0.35)}`);
};
/** B: a printed film, as on a concert ticket: small stars come out of the rainbow, each in the colour of another place. */
const holoPrint: Draw = (m, t) => {
  const shape = SHAPES[t]!;
  const bands = times(50, (i) => path(`M${i * 5 - 60} 0h5.3l-40 96h-5.3Z`, silk(t, i / 34, 6 * Math.sin(i * 1.1)))).join("");
  const step = [17, 15, 13.5][t]!;
  const motif = times(90, (k) => {
    const [i, j] = [k % 9, Math.floor(k / 9)];
    const [x, y] = [i * step + (j % 2 ? step / 2 : 0) - 6, j * step * 0.82 - 2];
    const colour = silk(t, (x + y * 0.42) / 170 + 0.28, (i + j) % 3 ? 4 : 18);
    return (i + j) % 2 ? star(x, y, t === 2 ? 5.4 : 4.8, colour) : sparkle(x, y, t === 2 ? 6.6 : 5.4, colour);
  }).join("");
  return sticker(m, t, blob(shape, 180), blob((a) => shape(a) - 4, 180), bands + motif + path("M6 84L58 4H72L6 104Z", "#fff", 'opacity=".32"') + shine);
};
/** C: the back of a disc: fine beams of every colour leave the middle of a mirror. */
const holoMirror: Draw = (m, t) => {
  const shape = t === 2 ? (a: number) => 39.5 + 4.2 * Math.abs(Math.cos(4 * a)) ** 0.8 * 1.3 - 1 : SHAPES[t]!;
  const n = 120;
  const beams = repeat(n, (i) => {
    const a = (i / n) * TURN;
    const near = Math.abs(Math.cos(a * [1, 1.5, 2][t]! + 0.75)) ** 3;
    const hue = t === 0 ? 20 + 50 * ((i % 20) / 20) : t === 1 ? 190 + 150 * ((i % 30) / 30) : (i / n) * 1440;
    const mirror = 60 + 24 * Math.abs(Math.sin(a * 2 + 0.4));
    return polygon([[48, 48], polar(62, a - 0.01), polar(62, a + TURN / n + 0.02)], hsl(near > 0.1 ? hue : [42, 220, 205][t]!, (near > 0.1 ? [98, 70, 98] : [80, 18, 70])[t]! , mirror * (1 - near) + [72, 84, 70][t]! * near));
  });
  return sticker(m, t, blob(shape, 240), blob((a) => shape(a) - 3.8, 240), beams + repeat(16, (i) => ring(16 + i * 1.8, "#fff", 0.5, 'opacity=".35"')) + circle(48, 48, 13, "#fff", 'opacity=".5"') + ring(13, m[1], 0.8, 'opacity=".5"') + shine);
};

// ---- The page ----
const wrap = (svg: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${svg}</svg>`)}`;
const three = (draw: Draw) => ([0, 1, 2] as const).map((t) => wrap(draw(Object.values(RAMPS)[t]!, t, 1)));
const now = (name: "foil" | "holo") => (["gold", "platinum", "diamond"] as const).map((r) => trophyUrl(name, r)!);
const img = (src: string, size: number) => `<img src="${src}" width="${size}" height="${size}" alt="">`;
const card = (name: string, text: string, all: string[], isNow = false, size = 112) => `<figure${isNow ? ' class="now"' : ""}><div class="big">${all.map((s) => img(s, size)).join("")}</div><div class="small">${all.map((s) => img(s, 44)).join("")}${all.length === 3 ? all.map((s) => img(s, 24)).join("") : ""}</div><figcaption><b>${name}</b>${text}</figcaption></figure>`;
const coins = (name: string, text: string, make: (seed: number) => string) => card(name, text, times(6, (i) => wrap(make(i + 3))), false, 84);
writeFileSync(process.argv[2]!, `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Skins : troisième tour</title><style>
body{margin:0;padding:32px;background:${INK};color:#f4f2f7;font:15px/1.45 system-ui,sans-serif}h2{font-size:21px;margin:34px 0 14px}h2:first-child{margin-top:0}
.row{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.two{grid-template-columns:repeat(2,1fr)}figure{margin:0;padding:18px;border-radius:16px;background:#1a1720}figure.now{background:none;outline:1px solid #37323f}
.big{display:flex;gap:8px}.small{display:flex;align-items:center;gap:8px;margin:12px 0 10px}figcaption b{display:block;font-size:16px;color:#fff}figcaption{color:#b9b3c4}.model{display:flex;align-items:center;gap:14px;margin:0 0 14px;color:#b9b3c4}</style>
<h2>One of a kind, le diamant</h2><div class="model">${img(wrap(chosen), 84)} Le modèle, qui ne change pas dans la collection. Autour de lui, une pièce par classement :</div>
<div class="row two">${coins("1 · Tourbillon", "Le modèle, tourné autrement, dans un sens ou dans l’autre.", whirl)}${coins("2 · Galaxie", "Deux bras au lieu d’un.", galaxy)}${coins("3 · Flocon", "Plié en huit, comme les rosaces du platine.", flake)}${coins("4 · Étincelle", "La galaxie pliée en huit.", spark)}</div>
<h2>Glace brisée, un nouveau skin</h2><div class="row">${card("A · Étoile taillée", "Rond, octogone, puis une étoile à huit pointes nettes.", three(iceStar))}${card("B · Impact", "Frappé au centre : les éclats partent vers l’extérieur.", three(iceBurst))}${card("C · Cristal", "Rond, hexagone, puis un cristal de neige à six branches.", three(iceCrystal))}</div>
<h2>Holographic</h2><div class="row">${card("Aujourd’hui", "", now("holo"), true)}${card("A · Double film", "Un second autocollant posé sur le premier, aux couleurs inversées.", three(holoLayers))}${card("B · Film imprimé", "De petites étoiles apparaissent dans l’arc-en-ciel, comme sur un billet de concert.", three(holoPrint))}${card("C · Dos de disque", "Les reflets d’un CD : des rayons de couleur sur un miroir.", three(holoMirror))}${card("Foil sticker, pour comparer", "Il ne change pas.", now("foil"), true)}</div></html>`);
