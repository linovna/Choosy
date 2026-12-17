/** Second round of drafts for Lino: Summer hit, Foil sticker, Holographic. */
import { writeFileSync } from "node:fs";
import { blob, circle, defs, eye, grain, group, INK, LILAC, line, linear, NIGHT, path, PLUM, polar, polygon, PURPLE, radial, RAMPS, repeat, ring, shadow, sparkle, stroke as plain, times, TURN, type Draw, type Ramp } from "@/lib/trophies/draw";
import { trophyUrl } from "@/lib/trophies";

const stroke = (d: string, colour: string, width: number, more = "") => plain(d, colour, width, `stroke-linecap="round" stroke-linejoin="round" ${more}`);
const metalBody = (m: Ramp) => radial("b", [m[4], m[3], m[2], m[1]], [0.34, 0.24], 0.85);
const record = (cx: number, cy: number, r: number, m: Ramp, label = 0.3) => {
  const beam = (way: 1 | -1) => `M${cx} ${cy}L${cx - way * r * 0.5} ${cy - way * r * 0.8}A${r * 0.94} ${r * 0.94} 0 0 1 ${cx - way * r * 0.05} ${cy - way * r * 0.94}Z`;
  return circle(cx, cy, r, "url(#b)") + repeat(5, (i) => circle(cx, cy, r * (0.92 - i * 0.12), "none", `stroke="${m[0]}" stroke-width=".8" opacity=".4"`)) + path(beam(1) + beam(-1), "#fff", 'opacity=".4"') + circle(cx, cy, r * label, PURPLE) + circle(cx, cy, r * 0.08, INK);
};
/** Seven leaves that hang from the top of a leaning trunk. */
const palm = (x: number, y: number, tall: number, lean: number, colour: string, size = 1) => {
  const [tx, ty] = [x + lean, y - tall];
  const leaf = (a: number, long: number) => {
    const [ex, ey] = [tx + Math.cos(a) * long * size, ty + Math.sin(a) * long * size * 0.7 + 6 * size];
    const [mx, my] = [tx + Math.cos(a) * long * 0.55 * size, ty + Math.sin(a) * long * 0.6 * size - 5 * size];
    return path(`M${tx} ${ty}Q${mx} ${my - 2.4 * size} ${ex} ${ey}Q${mx} ${my + 3.6 * size} ${tx} ${ty}Z`, colour);
  };
  return path(`M${x - 2.2 * size} ${y}Q${x + lean * 0.35 - 1.4} ${y - tall * 0.5} ${tx - 1} ${ty}L${tx + 1} ${ty}Q${x + lean * 0.35 + 2.2} ${y - tall * 0.5} ${x + 2.2 * size} ${y}Z`, colour) +
    [-0.15, -0.75, -1.5, -2.35, -3].map((a, i) => leaf(a, [19, 18, 12, 18, 19][i]!)).join("") + leaf(0.65, 12) + leaf(2.5, 12);
};

/** The one of the first round. */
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

/** A: no frame: the record is the sun, cut by the haze, behind palms. */
const summerSun: Draw = (m, t) => {
  const slits = times(6, (i) => [50 + i * 7, 1.3 + i * 0.75] as const);
  return (
    defs(metalBody(m), linear("g", [[`${PURPLE}00`, 0.45], [PURPLE, 1]], [0, 1]), `<mask id="k"><path d="M0 0H96V96H0Z" fill="#fff"/>${slits.map(([y, h]) => `<path d="M0 ${y}H96V${y + h}H0Z" fill="#000"/>`).join("")}</mask>`, '<clipPath id="c"><circle cx="48" cy="48" r="45"/></clipPath>') +
    group('mask="url(#k)"', record(48, 48, 45, m, 0.26) + circle(48, 48, 45, "url(#g)", 'opacity=".75"')) +
    group('clip-path="url(#c)"', palm(68, 97, 47, 7, NIGHT, 1.15) + (t > 0 ? palm(26, 97, 33, -5, NIGHT, 0.9) : "")) +
    (t === 2 ? sparkle(28, 20, 9) + sparkle(88, 12, 6, LILAC) : "")
  );
};

/** B: the same scene, with an island, and a sun half gone whose reflection breaks on the water. */
const summerIsland: Draw = (m, t) => {
  const horizon = 58;
  const strips = times(8, (i) => [horizon + 1.8 + i * 4.3, 2.9 - i * 0.12, Math.sin(i * 1.7) * 3.2] as const);
  return (
    defs(metalBody(m), linear("n", [[INK, 0], [NIGHT, 0.3], [PLUM, 0.75], [LILAC, 1]], [0, 1]), linear("w", [PURPLE, PLUM, NIGHT], [0, 1]), radial("h", [[`${m[3]}cc`, 0.3], [`${m[2]}00`, 1]], [0.5, 0.5], 0.5), '<clipPath id="c"><circle cx="48" cy="48" r="44.5"/></clipPath>',
      `<clipPath id="up"><path d="M0 0H96V${horizon}H0Z"/></clipPath>`, strips.map(([y, h], i) => `<clipPath id="r${i}"><path d="M0 ${y}H96V${y + h}H0Z"/></clipPath>`).join("")) +
    group('clip-path="url(#c)"',
      path(`M0 0H96V${horizon}H0Z`, "url(#n)") + repeat([5, 8, 14][t]!, (i) => circle(10 + ((i * 31) % 78), 9 + ((i * 13) % 20), 0.8 + (i % 3) * 0.2, "#fff", 'opacity=".9"')) +
      group('clip-path="url(#up)"', circle(44, horizon, 43, "url(#h)", 'opacity=".55"') + record(44, horizon - 4, 29, m)) +
      path(`M0 ${horizon}H96V96H0Z`, "url(#w)") +
      strips.map(([, , shift], i) => group(`clip-path="url(#r${i})"`, group(`transform="translate(${shift.toFixed(1)} ${2 * horizon}) scale(1 -1)"`, record(44, horizon - 4, 29 - i * 0.8, m)))).join("") +
      path("M52 72Q62 62 78 63Q90 63 100 70V76Q74 80 52 72Z", INK) + palm(76, 66, 33, -7, INK, 1) + (t > 0 ? palm(85, 67, 20, 5, INK, 0.65) : "")) +
    circle(48, 48, 44.5, "none", `stroke="${m[3]}" stroke-width="2.2"`) + circle(48, 48, 46, "none", `stroke="${m[1]}" stroke-width="1"`) +
    (t === 2 ? sparkle(18, 16, 9) : "")
  );
};

// ---- Stickers ----
const sticker = (m: Ramp, outer: string, film: string, inner: string, edge: string, wink: boolean, above = "") =>
  defs(`<clipPath id="o"><path d="M0 0H96V58L58 96H0Z"/></clipPath><clipPath id="c"><path d="${inner}"/></clipPath>`, linear("f", ["#fff", m[2], m[1]]), shadow("s", 1.5, 1.5), radial("v", [["#fff", 0], ["#ffffff00", 1]], [0.34, 0.28], 0.5)) +
  group('filter="url(#s)"', group('clip-path="url(#o)"', path(outer, edge) + group('clip-path="url(#c)"', film) + eye(37, 47, 10.5) + eye(59, 47, 10.5, { wink })) + path("M83 71Q66 66 70 84Q71 85 83 71Z", "url(#f)")) + above;

/** Foil: the diamond one is blue metal, as gold is gold. */
const foilIce: Draw = (m, t) => {
  if (t < 2) throw new Error("the others do not change");
  const ice = ["#2488dc", "#8fe3ff", "#ffffff", "#4fc9f5", "#d3f5ff", "#3aa6ea"];
  const edge = (a: number) => 39.5 + 4 * Math.cos(12 * a);
  const film = repeat(48, (i) => polygon([[48, 48], polar(60, (i / 48) * TURN - 0.02), polar(60, ((i + 1) / 48) * TURN + 0.02)], ice[Math.round(i * 1.5) % 6]!)) + repeat(9, (i) => ring(5 + i * 4.4, m[1], 0.9, 'opacity=".4"')) + circle(48, 48, 40, "url(#v)", 'opacity=".5"');
  return sticker(m, blob(edge, 180), film, blob((a) => edge(a) - 4.5, 180), "#fff", false);
};

const SHAPES = [() => 42, (a: number) => 40 + 3 * Math.cos(8 * a), (a: number) => 39 + 4.5 * Math.cos(5 * a + Math.PI / 2)];
const tones = (t: number, at: number, light: number) => {
  // Gold goes from orange to yellow, platinum is a pearl, diamond has every colour.
  if (t === 0) return `hsl(${Math.round(40 + 20 * Math.sin(at * TURN))} 98% ${Math.round(light)}%)`;
  if (t === 1) return `hsl(${Math.round(250 + 95 * Math.sin(at * TURN))} 62% ${Math.round(light + 13)}%)`;
  return `hsl(${Math.round((at * 360 + 720) % 360)} 96% ${Math.round(light + 2)}%)`;
};
/** A: the rainbow of today's foil goes to the rarest one. */
const holoSilk: Draw = (m, t) => {
  const shape = SHAPES[t]!;
  const film = repeat(72, (i) => polygon([[48, 48], polar(60, (i / 72) * TURN - 0.02), polar(60, ((i + 1) / 72) * TURN + 0.02)], tones(t, i / 24, 74 + 10 * Math.sin(i * 1.9)))) +
    repeat(10, (i) => ring(6 + i * 3.8, "#fff", 0.7, 'opacity=".5"')) + path("M48 48L14 -6H44ZM48 48L82 102H52Z", "#fff", 'opacity=".38"') + circle(48, 48, 40, "url(#v)", 'opacity=".45"');
  return sticker(m, blob(shape, 180), film, blob((a) => shape(a) - 4, 180), "#fff", t === 1, t === 2 ? sparkle(79, 17, 11) + sparkle(15, 76, 7) + sparkle(17, 18, 5, LILAC) : t === 1 ? sparkle(80, 16, 7) : "");
};
/** B: cracked ice, as on the rarest trading cards: each shard catches its own colour. */
const holoShards: Draw = (m, t) => {
  const shape = SHAPES[t]!;
  const n = 9;
  const step = 96 / (n - 1);
  const point = (i: number, j: number): [number, number] => [i * step + (grain(i, j) - 0.5) * 9, j * step + (grain(j + 3, i + 5) - 0.5) * 9];
  const shards = times((n - 1) * (n - 1), (k) => {
    const [i, j] = [k % (n - 1), Math.floor(k / (n - 1))];
    const [a, b, c, d] = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)];
    const halves = grain(k, 2) > 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
    return halves.map((shard, side) => {
      const colour = tones(t, (i + j * 0.6) / 8 + (grain(k, side + 7) - 0.5) * 0.22, 58 + 30 * grain(k + side * 31, 4));
      return polygon(shard, colour, 'stroke="#fff" stroke-opacity=".55" stroke-width=".5" stroke-linejoin="round"');
    }).join("");
  }).join("");
  const film = shards + path("M-4 60L52 -8H70L-4 84ZM30 104L104 14V26L42 104Z", "#fff", 'opacity=".3"') + circle(48, 48, 40, "url(#v)", 'opacity=".35"');
  return sticker(m, blob(shape, 180), film, blob((a) => shape(a) - 3.6, 180), "#fff", t === 1,
    stroke(line([...times(91, (i) => polar(shape((i / 90) * TURN) - 3.6, (i / 90) * TURN))].filter(([x, y]) => x + y < 150)), m[2], 0, "") + (t === 2 ? sparkle(79, 17, 11) + sparkle(15, 76, 7) + sparkle(17, 18, 5, LILAC) : t === 1 ? sparkle(80, 16, 7) : ""));
};

// ---- The page ----
const url = (draw: Draw, t: 0 | 1 | 2) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${draw(Object.values(RAMPS)[t]!, t, 1)}</svg>`)}`;
const three = (draw: Draw) => ([0, 1, 2] as const).map((t) => url(draw, t));
const now = (name: "foil" | "holo") => (["gold", "platinum", "diamond"] as const).map((r) => trophyUrl(name, r)!);
const img = (src: string, size: number) => `<img src="${src}" width="${size}" height="${size}" alt="">`;
const card = (name: string, text: string, all: string[], isNow = false) => `<figure${isNow ? ' class="now"' : ""}><div class="big">${all.map((s) => img(s, 112)).join("")}</div><div class="small">${all.map((s) => img(s, 44)).join("")}${all.map((s) => img(s, 24)).join("")}</div><figcaption><b>${name}</b>${text}</figcaption></figure>`;
writeFileSync(process.argv[2]!, `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Skins : deuxième tour</title><style>
body{margin:0;padding:32px;background:${INK};color:#f4f2f7;font:15px/1.45 system-ui,sans-serif}h2{font-size:21px;margin:34px 0 14px}h2:first-child{margin-top:0}
.row{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}figure{margin:0;padding:18px;border-radius:16px;background:#1a1720}figure.now{background:none;outline:1px solid #37323f}
.big{display:flex;gap:8px}.small{display:flex;align-items:center;gap:8px;margin:12px 0 10px}figcaption b{display:block;font-size:16px;color:#fff}figcaption{color:#b9b3c4}</style>
<h2>Summer hit</h2><div class="row">${card("La première", "", three(sunset), true)}${card("A · Plein soleil", "Sans cadre : le disque est le soleil, derrière des palmiers.", three(summerSun))}${card("B · L’île", "La même scène, plus riche : une île, et le reflet du disque qui se brise sur l’eau.", three(summerIsland))}</div>
<h2>Foil sticker, plus simple</h2><div class="row">${card("Aujourd’hui", "", now("foil"), true)}${card("Métal bleu", "L’or et le platine ne changent pas. Le diamant devient un vrai bleu glacé, sans arc-en-ciel ni éclats.", [...now("foil").slice(0, 2), url(foilIce, 2)])}</div>
<h2>Holographic, plus rare</h2><div class="row">${card("Aujourd’hui", "", now("holo"), true)}${card("A · Soie", "L’arc-en-ciel de Foil passe ici, en plus fin, avec des éclats.", three(holoSilk))}${card("B · Glace brisée", "Comme les cartes à collectionner les plus rares : chaque éclat prend sa couleur.", three(holoShards))}</div></html>`);
