/** Drafts shown to Lino, not part of the app. Drawn with the tools of the trophies, to move there once chosen. */
import { writeFileSync } from "node:fs";
import { MOTIF_NAMES, MOTIFS, randomFrom } from "@/lib/pixel-avatar";
import { blob, circle, defs, eye, group, INK, LILAC, line, linear, NIGHT, path, PLUM, polar, polygon, PURPLE, radial, RAMPS, repeat, sparkle, stroke as plain, times, TURN, type Draw, type Ramp } from "@/lib/trophies/draw";
import { trophyUrl } from "@/lib/trophies";
import { Grid } from "@/lib/trophies/pixel";

const stroke = (d: string, colour: string, width: number, more = "") => plain(d, colour, width, `stroke-linecap="round" stroke-linejoin="round" ${more}`);
const metalBody = (m: Ramp, id = "b") => radial(id, [m[4], m[3], m[2], m[1]], [0.34, 0.24], 0.85);
const at = (x: number, y: number, turn: number, content: string, size = 1) => group(`transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)}) scale(${size})"`, content);
const deg = (a: number) => (a * 360) / TURN;
const record = (cx: number, cy: number, r: number, m: Ramp, label = 0.36) => {
  const beam = (way: 1 | -1) => `M${cx} ${cy}L${cx - way * r * 0.5} ${cy - way * r * 0.8}A${r * 0.94} ${r * 0.94} 0 0 1 ${cx - way * r * 0.05} ${cy - way * r * 0.94}Z`;
  return circle(cx, cy, r, "url(#b)") + repeat(4, (i) => circle(cx, cy, r * (0.9 - i * 0.13), "none", `stroke="${m[0]}" stroke-width=".8" opacity=".4"`)) + path(beam(1) + beam(-1), "#fff", 'opacity=".4"') + circle(cx, cy, r * label, PURPLE) + circle(cx, cy, r * 0.1, INK);
};

// ---- Snake ----
type Spot = { x: number; y: number; r: number; a: number };
/** A body along a way, thin at its tail, with bands across it. */
const body = (m: Ramp, spots: Spot[], bands: (i: number) => string | undefined) =>
  spots.map(({ x, y, r }) => circle(x, y, r + 1.3, m[0])).join("") +
  spots.map(({ x, y, r }) => circle(x, y, r, m[2])).join("") +
  spots.map(({ x, y, r, a }, i) => {
    const colour = bands(i);
    return colour ? stroke(line([polar(r - 0.4, a, x, y), polar(-r + 0.4, a, x, y)]), colour, 2.6) : "";
  }).join("") +
  stroke(line(spots.slice(8).map(({ x, y, r, a }) => polar(-r * 0.45, a, x, y))), m[4], 2, 'opacity=".55"');

/** A: today's, with rings instead of the diamonds, and a head twice as large. */
const snakeRings: Draw = (m, t) => {
  const [tail, head] = [-0.95, TURN - 1.75];
  const n = 200;
  const spots = times(n, (i) => { const a = tail + ((head - tail) * i) / (n - 1); const [x, y] = polar(33, a); return { x, y, a, r: 1.6 + 7 * Math.min(1, i / 90) }; });
  const every = [26, 20, 14][t]!;
  const [hx, hy] = polar(33, head + 0.16);
  return (
    defs(metalBody(m), linear("h", [m[4], m[2], m[1]])) + record(48, 48, 19.5, m) +
    body(m, spots, (i) => (i > 24 && i < n - 8 ? (i % every < 5 ? PURPLE : i % every === 7 || i % every === every - 3 ? m[4] : undefined) : undefined)) +
    at(hx, hy, deg(head + 0.16) + 96, stroke("M20 0H27M27 0L31 -3M27 0L31 3", "#ff5fb0", 2) +
      path("M-11 -10C-4 -17 16 -13 21 -5C23 -2 23 2 21 5C16 13 -4 17 -11 10C-14 6 -14 -6 -11 -10Z", "url(#h)", `stroke="${m[0]}" stroke-width="1.4"`) +
      eye(2, -8, 7, { gaze: [0.3, 0.1] }) + eye(2, 8, 7, { gaze: [0.3, -0.1] }) + circle(17, -2.6, 1, m[0]) + circle(17, 2.6, 1, m[0])) +
    (t === 2 ? sparkle(86, 14, 8) + sparkle(9, 86, 6, LILAC) : "")
  );
};

/** B: seen from the front, its tail under its chin. */
const snakeFace: Draw = (m, t) => {
  const [head, tail] = [-TURN / 4 - 0.2, TURN * 0.75 - 0.62];
  const n = 200;
  const spots = times(n, (i) => { const a = tail + ((head - tail) * i) / (n - 1); const [x, y] = polar(33, a, 48, 52); return { x, y, a, r: 1.4 + 7.4 * Math.min(1, i / 100) }; });
  const every = [26, 20, 14][t]!;
  return (
    defs(metalBody(m)) + record(48, 52, 19.5, m) +
    body(m, spots, (i) => (i > 24 && i < n - 24 ? (i % every < 5 ? PURPLE : undefined) : undefined)) +
    path("M22 20C22 8 32 5 43 5C56 5 66 9 66 20C66 31 56 35 44 35C31 35 22 31 22 20Z", "url(#b)", `stroke="${m[0]}" stroke-width="1.4"`) +
    eye(34, 15, 8.4, { gaze: [0.3, 0.2] }) + eye(54, 15, 8.4, { gaze: [0.2, 0.2], wink: t === 1 }) +
    stroke("M33 27Q44 33 56 26.5", INK, 2.2) + circle(42, 24, 0.9, m[0]) + circle(46, 24, 0.9, m[0]) +
    (t === 2 ? sparkle(86, 16, 8) + sparkle(9, 88, 6, LILAC) : "")
  );
};

/** C: coiled up, it is the record: its body is the groove. */
const snakeGroove: Draw = (m, t) => {
  const laps = 2.1;
  const n = 420;
  const spots = times(n, (i) => {
    const p = i / (n - 1);
    const a = -0.5 + p * laps * TURN;
    const [x, y] = polar(41 - 27 * p, a);
    return { x, y, a, r: 1 + 3.5 * Math.min(1, i / 80) };
  });
  const every = [42, 30, 21][t]!;
  return (
    defs(metalBody(m)) + circle(48, 48, 46.5, NIGHT) + circle(48, 48, 46.5, "none", `stroke="${m[1]}" stroke-width="1.2"`) +
    body(m, spots, (i) => (i > 30 && i % every < 6 ? PURPLE : undefined)) +
    path("M33 47C33 37 40 34 48 34S63 37 63 47C63 57 56 61 48 61S33 57 33 47Z", "url(#b)", `stroke="${m[0]}" stroke-width="1.4"`) +
    eye(41, 45, 6.6, { gaze: [0.25, 0.1] }) + eye(55, 45, 6.6, { gaze: [0.25, 0.1], wink: t === 1 }) + stroke("M44 55Q48 57.5 52 55", INK, 1.8) +
    (t === 2 ? sparkle(84, 12, 9) + sparkle(12, 84, 7, LILAC) : "")
  );
};

/** D: the one of the old phones, around a record: longer each time, until it nearly bites its tail. */
const snakePixel: Draw = (m, t) => {
  // On a board of 6 by 6, along its edge, from the head to the tail.
  const loop: [number, number][] = [
    ...times(4, (i): [number, number] => [3 - i, 0]), ...times(5, (i): [number, number] => [0, i + 1]),
    ...times(5, (i): [number, number] => [i + 1, 5]), ...times(3, (i): [number, number] => [5, 4 - i]),
  ];
  const grid = new Grid(m);
  grid.fill((x, y) => Math.hypot(x - 12, y - 12) <= 5.6).fill((x, y) => Math.hypot(x - 12, y - 12) <= 2.3, () => PURPLE, false).rect(11, 11, 2, 2, INK);
  loop.slice(0, [10, 13, 17][t]!).forEach(([x, y], i) => {
    const [px, py] = [x * 4, y * 4];
    grid.rect(px, py, 4, 4, m[2]).rect(px, py, 4, 1, m[3]).rect(px, py, 1, 4, m[3]).rect(px, py + 3, 4, 1, m[1]).rect(px + 3, py, 1, 4, m[1]).dot(px, py, m[4]);
    if (i % 2) grid.rect(px + 1, py + 1, 2, 2, PURPLE);
  });
  grid.rect(12, 0, 6, 5, m[3]).rect(12, 0, 6, 1, m[4]).rect(12, 4, 6, 1, m[1]).rect(17, 1, 1, 3, m[2]);
  grid.rect(13, 1, 1, 2, INK);
  if (t === 1) grid.rect(15, 2, 2, 1, INK); else grid.rect(16, 1, 1, 2, INK);
  grid.rect(18, 3, 1, 1, "#ff5fb0");
  // What it is after.
  grid.rect(20, 3, 2, 2, PURPLE).rect(21, 0, 1, 5, PURPLE).rect(22, 0, 1, 1, LILAC).rect(22, 1, 1, 1, PURPLE).dot(20, 3, LILAC);
  return grid.svg();
};

// ---- One of a kind ----
type Mask = (x: number, y: number) => boolean;
const disc = (r: number): Mask => (x, y) => Math.hypot(x - 12, y - 12) <= r;
const struck = (seed: number, inner: Mask, fold = (x: number, y: number): [number, number] => [x, y]) => {
  const random = randomFrom(seed);
  const motif = MOTIFS[MOTIF_NAMES[Math.floor(random() * MOTIF_NAMES.length)]!](random);
  const value = (x: number, y: number) => motif(...fold((x - 12) / 9, (y - 12) / 9));
  const seen: number[] = [];
  for (let j = 0.5; j < 24; j++) for (let i = 0.5; i < 24; i++) if (inner(i, j)) seen.push(value(i, j));
  const [low, high] = [Math.min(...seen), Math.max(...seen)];
  return (x: number, y: number) => (((value(x, y) - low) / (high - low) - 0.5) * 1.35 + 0.5) * 4;
};
/** A: the same motif, folded like paper: each coin becomes a small rose window. */
const coinFolded: Draw = (m, _t, seed) => {
  const inner = disc(9.2);
  return new Grid(m).fill(disc(11.4)).fill(inner, struck(seed, inner, (x, y) => [Math.max(Math.abs(x), Math.abs(y)), Math.min(Math.abs(x), Math.abs(y))]), false).svg();
};
/** B: the hollows are in the purple of the app. */
const coinPurple: Draw = (m, _t, seed) => {
  const inner = disc(9.2);
  return new Grid(m).fill(disc(11.4)).svg() + new Grid([PLUM, PURPLE, m[2], m[3], m[4]]).fill(inner, struck(seed, inner), false).svg();
};
/** C: a milled edge and a groove around the motif. */
const coinMilled: Draw = (m, _t, seed) => {
  const inner = disc(7.9);
  return new Grid(m)
    .fill(disc(11.6), (x, y) => (Math.floor(((Math.atan2(y - 12, x - 12) + TURN) / TURN) * 32) % 2 ? 3 - (x + y - 24) / 14 : 0.9), false)
    .fill(disc(9.2), () => m[0], false).fill(inner, struck(seed, inner), false).svg();
};
/** D: the coin itself changes shape from one ranking to another. */
const OUTLINES: ((size: number) => Mask)[] = [
  (s) => (x, y) => Math.hypot(x - 12, y - 12) <= s,
  (s) => (x, y) => { const [u, v] = [Math.abs(x - 12), Math.abs(y - 12)]; return Math.max(u, v, (u + v) * 0.72) <= s * 0.97; },
  (s) => (x, y) => { const [u, v] = [x - 12, y - 12]; return Math.hypot(u, v) <= s * (0.92 + 0.09 * Math.cos(8 * Math.atan2(v, u))); },
  (s) => (x, y) => Math.abs(x - 12) ** 4 + Math.abs(y - 12) ** 4 <= (s * 0.92) ** 4,
  (s) => (x, y) => { const [u, v] = [Math.abs(x - 12), Math.abs(y - 12)]; return Math.max(u, u / 2 + v * 0.866) <= s * 0.92; },
];
const coinShaped: Draw = (m, _t, seed) => {
  const outline = OUTLINES[Math.floor(randomFrom(seed + 999)() * OUTLINES.length)]!;
  const inner = outline(9.2);
  return new Grid(m).fill(outline(11.6)).fill(inner, struck(seed, inner), false).svg();
};

// ---- New ----
/** Its shell is a record. */
const snail: Draw = (m, t) => (
  defs(metalBody(m), linear("p", [LILAC, PURPLE, PLUM], [0.3, 1])) +
  stroke("M22 60Q20 46 14 33M25 60Q29 46 33 34", PURPLE, 4.4) +
  path("M10 66C9 54 18 49 26 53C33 57 33 70 43 73H76C84 74 90 80 94 88C94 90 92 91 90 91H26C15 91 11 80 10 66Z", "url(#p)", `stroke="${PLUM}" stroke-width="1.2"`) +
  stroke("M22 86H82", LILAC, 2, 'opacity=".55"') +
  record(59, 48, 31, m, 0.3) + circle(59, 48, 31, "none", `stroke="${m[0]}" stroke-width="1.3"`) +
  stroke(line(times(90, (i) => polar(28 - i * 0.2, i * 0.16 + 1.9, 59, 48))), m[0], 1.8, 'opacity=".75"') +
  eye(13, 29, 8.6, { fill: "#fff", gaze: [0.3, 0.05] }) + eye(34, 30, 8.6, { fill: t === 1 ? LILAC : "#fff", gaze: [0.2, 0.05], wink: t === 1 }) +
  stroke("M15 71Q20 76 25 71", INK, 2.2) +
  (t === 2 ? sparkle(88, 14, 8) + sparkle(8, 10, 5, LILAC) : "")
);

/** The spots on its wings are the eyes of Choosy. */
const butterfly: Draw = (m, t) => {
  const high = "M47 46C42 26 28 8 12 9C1 10 2 27 7 38C11 48 24 54 47 52Z";
  const low = "M47 52C32 52 16 56 15 69C14 82 24 90 32 86C41 82 46 68 47 56Z";
  const wing = (isRight: boolean) => group(isRight ? 'transform="translate(96 0) scale(-1 1)"' : "",
    [[high, 24, 30], [low, 29, 69]].map(([d, x, y], i) =>
      path(d as string, m[1], `stroke="${m[0]}" stroke-width="1.6" stroke-linejoin="round"`) +
      group(`clip-path="url(#w${i})"`, circle(x as number, y as number, 44, i ? "url(#q)" : "url(#b)") + repeat(i ? 3 : 5, (k) => circle(x as number, y as number, (i ? 10 : 13) + k * 3.6, "none", `stroke="${m[0]}" stroke-width=".9" opacity=".45"`)) +
        path(d as string, "none", `stroke="${t > 0 ? PURPLE : m[1]}" stroke-width="${t > 0 ? 5 : 4}"`) ) +
      (t === 2 ? (i ? [[19, 78], [27, 85]] : [[8, 17], [6, 27], [10, 37]]).map(([a, b]) => circle(a!, b!, 1.3, "#fff")).join("") : "")).join(""));
  const spot = (x: number, gaze: number, wink = false) => circle(x, 30, 10.5, "#fff") + (wink ? eye(x, 31, 8.6, { wink }) : eye(x, 30, 8.6, { gaze: [gaze, 0.05] }));
  return (
    defs(radial("b", [m[4], m[3], m[2]], [0.5, 0.5], 0.5), radial("q", [m[3], m[2], m[1]], [0.5, 0.5], 0.5), linear("p", [LILAC, PURPLE, PLUM], [0, 1]), `<clipPath id="w0"><path d="${high}"/></clipPath><clipPath id="w1"><path d="${low}"/></clipPath>`) +
    wing(false) + wing(true) + spot(24, 0.3) + spot(72, 0.3, t === 1) +
    circle(28, 69, 5, PURPLE) + circle(28, 69, 1.6, INK) + circle(68, 69, 5, PURPLE) + circle(68, 69, 1.6, INK) +
    stroke("M47 34Q43 20 35 13M49 34Q53 20 61 13", LILAC, 2) + circle(35, 13, 2.2, LILAC) + circle(61, 13, 2.2, LILAC) +
    path("M48 32C52.5 32 53 38 52.4 46C52 62 50 78 48 80C46 78 44 62 43.6 46C43 38 43.5 32 48 32Z", "url(#p)", `stroke="${NIGHT}" stroke-width="1"`)
  );
};

/** The sun of a summer cover is a record going down into the sea. */
const sunset: Draw = (m, t) => {
  const bands = times(5, (i) => [44 + i * 5.4, 1 + i * 0.65] as const);
  return (
    defs(metalBody(m), linear("n", [INK, NIGHT, PLUM, PURPLE], [0, 1]), linear("w", [PLUM, NIGHT], [0, 1]), '<clipPath id="c"><circle cx="48" cy="48" r="44"/></clipPath>',
      `<mask id="k"><path d="M0 0H96V68H0Z" fill="#fff"/>${bands.map(([y, h]) => `<path d="M0 ${y}H96V${y + h}H0Z" fill="#000"/>`).join("")}</mask>`) +
    group('clip-path="url(#c)"',
      path("M0 0H96V68H0Z", "url(#n)") +
      repeat([4, 7, 12][t]!, (i) => circle(12 + ((i * 29) % 74), 10 + ((i * 17) % 26), 0.9, "#fff", 'opacity=".9"')) +
      group('mask="url(#k)"', record(48, 45, 28, m, 0.3)) +
      path("M0 68H96V96H0Z", "url(#w)") +
      repeat(5, (i) => stroke(`M${48 - [22, 14, 18, 9, 5][i]!} ${71 + i * 4.6}H${48 + [20, 17, 11, 12, 4][i]!}`, i % 2 ? LILAC : m[3], 2.2)) +
      (t > 0 ? stroke("M15 35Q18 31 21 35Q24 31 27 35", "#fff", 1.6) : "")) +
    circle(48, 48, 44, "none", `stroke="${m[2]}" stroke-width="3.4"`) + circle(48, 48, 46, "none", `stroke="${m[0]}" stroke-width="1"`) +
    (t === 2 ? sparkle(80, 16, 9) : "")
  );
};

// ---- The page ----
const url = (draw: Draw, tier: 0 | 1 | 2, seed = 1) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${draw(Object.values(RAMPS)[tier]!, tier, seed)}</svg>`)}`;
const img = (src: string, size: number) => `<img src="${src}" width="${size}" height="${size}" alt="">`;
const tiers = [0, 1, 2] as const;
const card = (name: string, text: string, big: string[], small: string[], size = 104) => `<figure><div class="big">${big.map((s) => img(s, size)).join("")}</div><div class="small">${small.map((s) => img(s, 32)).join("")}</div><figcaption><b>${name}</b>${text}</figcaption></figure>`;
const three = (name: string, text: string, draw: Draw) => { const all = tiers.map((t) => url(draw, t)); return card(name, text, all, all); };
const SEEDS = [2, 4, 6, 11, 14, 8];
const coins = (name: string, text: string, draw: Draw) => card(name, text, SEEDS.map((s, i) => url(draw, (i % 3) as 0 | 1 | 2, s)), SEEDS.map((s, i) => url(draw, (i % 3) as 0 | 1 | 2, s)), 80);
const RECORDS = ["gold", "platinum", "diamond"] as const;
const snakeNow = RECORDS.map((r) => trophyUrl("snake", r)!);
const coinNow = SEEDS.map((s, i) => trophyUrl("coin", RECORDS[i % 3]!, s)!);
writeFileSync(process.argv[2]!, `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Skins : propositions</title><style>
body{margin:0;padding:32px;background:${INK};color:#f4f2f7;font:15px/1.45 system-ui,sans-serif}h2{font-size:21px;margin:34px 0 14px}h2:first-child{margin-top:0}
.row{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.row.wide{grid-template-columns:repeat(2,1fr)}figure{margin:0;padding:18px;border-radius:16px;background:#1a1720}figure.now{background:none;outline:1px solid #37323f}
.big{display:flex;gap:10px;flex-wrap:wrap}.small{display:flex;gap:8px;margin:12px 0 10px}figcaption b{display:block;font-size:16px}figcaption{color:#b9b3c4}figcaption b{color:#fff}</style>
<h2>Snake</h2><div class="row">${card("Aujourd’hui", "", snakeNow, snakeNow).replace("<figure>", '<figure class="now">')}${three("A · Anneaux", "La même pose, des anneaux à la place des losanges, une tête bien plus grande.", snakeRings)}${three("B · De face", "Un vrai visage, et la queue qui disparaît sous son menton.", snakeFace)}${three("C · Le sillon", "Enroulé, il devient le disque : son corps est le sillon.", snakeGroove)}${three("D · Le vieux téléphone", "En pixels, autour du disque. Il s’allonge à chaque palier.", snakePixel)}</div>
<h2>One of a kind</h2><div class="row wide">${card("Aujourd’hui", "", coinNow, coinNow, 80).replace("<figure>", '<figure class="now">')}${coins("A · Rosace", "Le même motif, plié en huit : chaque pièce devient symétrique.", coinFolded)}${coins("B · Creux violets", "Les creux prennent le violet de Choosy.", coinPurple)}${coins("C · Tranche striée", "Un bord de vraie pièce, le motif au milieu.", coinMilled)}${coins("D · Formes", "La forme de la pièce change aussi d’un classement à l’autre.", coinShaped)}</div>
<h2>Nouveaux</h2><div class="row">${three("Slow mover", "Un escargot dont la coquille est un disque. Or avec un morceau de plus de 8 minutes.", snail)}${three("Butterfly", "Les taches de ses ailes sont les yeux de Choosy. 100 duels sur un même album.", butterfly)}${three("Summer hit", "Le soleil est un disque qui se couche. Or sur un album sorti en été.", sunset)}</div></html>`);
