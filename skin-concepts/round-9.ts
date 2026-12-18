/** Ninth round for Lino: every animation of The look and the new Sound wave, as the app plays them, and six cards for The arcana. Played by hand. */
import { writeFileSync } from "node:fs";
import { skinNamed, trophyScene, trophyUrl } from "@/lib/trophies";
import { circle, defs, grain, group, INK, LILAC, line, linear, path, polar, polygon, PURPLE, RAMPS, radial, repeat, shadow, sparkle, star, stroke, times, TURN, type Ramp } from "@/lib/trophies/draw";
import { MOTIONS } from "@/lib/trophies/motions";
import { lookActs } from "@/lib/trophies/smooth";

const METALS = Object.values(RAMPS) as [Ramp, Ramp, Ramp];
const RECORDS = ["gold", "platinum", "diamond"] as const;

// ---------------------------------------------------------------- The arcana
/** The three pictures of the cards at rest: the sun, the moon and the star. `b` is the gradient of the metal. */
const SUN = (m: Ramp) => repeat(16, (i) => polygon([polar(14, (i / 16) * TURN - 0.13, 48, 46), polar(i % 2 ? 20 : 25, (i / 16) * TURN, 48, 46), polar(14, (i / 16) * TURN + 0.13, 48, 46)], i % 2 ? LILAC : m[2])) + circle(48, 46, 12.5, "url(#b)");
const MOON = (m: Ramp) => path("M56 24A23 23 0 1 0 69 57A19 19 0 0 1 56 24Z", "url(#b)") + star(64, 41, 5.5, LILAC, 4, 0.35) + circle(60, 28, 1.3, m[4]);
const STAR = () => star(48, 46, 25, "url(#b)", 8, 0.42) + star(48, 46, 13, PURPLE, 8, 0.42) + circle(48, 46, 3, "#fff") + sparkle(29, 26, 5, LILAC) + sparkle(67, 26, 5, LILAC);
const PICTURES = [SUN, MOON, STAR];
const NUMERALS = ["XIX", "XVIII", "XVII"];
const numeral = (text: string, cx: number, y: number, h: number, colour: string, width = 1.1) => {
  const w: Record<string, number> = { X: h * 0.62, V: h * 0.62, I: h * 0.12 };
  const gap = h * 0.22;
  let x = cx - [...text].reduce((sum, c) => sum + w[c]! + gap, -gap) / 2;
  let d = "";
  for (const c of text) {
    const cw = w[c]!;
    d += c === "X" ? `M${x} ${y}L${x + cw} ${y + h}M${x + cw} ${y}L${x} ${y + h}` : c === "V" ? `M${x} ${y}L${x + cw / 2} ${y + h}L${x + cw} ${y}` : `M${x + cw / 2} ${y}V${y + h}`;
    x += cw + gap;
  }
  return stroke(d, colour, width, 'stroke-linecap="round" stroke-linejoin="round"');
};
const scaled = (k: number, content: string, dy = 0) => group(`transform="translate(48 ${46 + dy}) scale(${k}) translate(-48 -46)"`, content);
const OUTER = (rx = 6) => `<rect x="17" y="3" width="62" height="90" rx="${rx}" fill="url(#b)" filter="url(#s)"/>`;
const base = (m: Ramp, ...more: string[]) => defs(linear("b", [m[4], m[2], m[1]]), shadow("s", 1.5, 1.5, 0.5), ...more);
type Card = (m: Ramp, picture: number) => string;

/** 1: engraved, finer: a paper card, the light of its picture drawn in strokes, its number in a cartouche, its name on a ribbon. */
const engraved: Card = (m, p) => {
  const paper = "#f6e9cc";
  const rays = repeat(48, (i) => stroke(line([polar(15, (i / 48) * TURN, 48, 46), polar(40, (i / 48) * TURN, 48, 46)]), INK, i % 2 ? 0.25 : 0.45, 'opacity=".45"'));
  const fleuron = (x: number, y: number, sx: number, sy: number) => group(`transform="translate(${x} ${y}) scale(${sx} ${sy})"`, stroke("M0 7C0 2 2 0 7 0M2.5 2.5L0 0", INK, 0.8, 'stroke-linecap="round"') + circle(3.6, 3.6, 0.9, INK));
  return (
    base(m, '<clipPath id="in"><rect x="25" y="20" width="46" height="54"/></clipPath>') +
    OUTER() + `<rect x="20" y="6" width="56" height="84" rx="3.5" fill="${paper}"/>` +
    `<rect x="22.5" y="8.5" width="51" height="79" rx="1.5" fill="none" stroke="${INK}" stroke-width="1.3"/><rect x="24.3" y="10.3" width="47.4" height="75.4" fill="none" stroke="${INK}" stroke-width=".4"/>` +
    fleuron(25.5, 13, 1, 1) + fleuron(70.5, 13, -1, 1) + fleuron(25.5, 83, 1, -1) + fleuron(70.5, 83, -1, -1) +
    group('clip-path="url(#in)"', rays) + `<path d="M25 20H71M25 74H71" stroke="${INK}" stroke-width=".8"/>` +
    `<rect x="35" y="11.5" width="26" height="7" rx="3.5" fill="${paper}" stroke="${INK}" stroke-width=".8"/>` + numeral(NUMERALS[p]!, 48, 13, 4, INK, 0.9) +
    group(`stroke="${INK}" stroke-width=".9" stroke-linejoin="round"`, scaled(0.92, PICTURES[p]!(m), 1)) +
    path("M27 77H33L31.5 79.5L33 82H27L29 79.5ZM69 77H63L64.5 79.5L63 82H69L67 79.5Z", m[1], `stroke="${INK}" stroke-width=".6"`) +
    `<rect x="32" y="76" width="32" height="7" rx=".8" fill="${m[2]}" stroke="${INK}" stroke-width=".8"/>` + repeat(4, (i) => stroke(`M${37 + i * 6.5} 79.5h${3 + (i % 2)}`, INK, 1, 'stroke-linecap="round"'))
  );
};
/** 2: art deco, in daylight: ivory, an arch of soft purple where the sun rises, steps of metal at its foot. */
const deco: Card = (m, p) => {
  const ivory = "#f7f0e3";
  const arch = "M29 78V35A19 19 0 0 1 67 35V78Z";
  return (
    base(m, linear("sky", [LILAC, "#b27df0", PURPLE], [0, 1]), `<clipPath id="arch"><path d="${arch}"/></clipPath>`) +
    OUTER(4) + `<rect x="20" y="6" width="56" height="84" rx="2" fill="${ivory}"/>` +
    `<path d="M20.5 15H24.5V10.5H29V6.5M75.5 15H71.5V10.5H67V6.5M20.5 81H24.5V85.5H29V89.5M75.5 81H71.5V85.5H67V89.5" fill="none" stroke="${m[1]}" stroke-width="1.1"/>` +
    group('clip-path="url(#arch)"', path(arch, "url(#sky)") + repeat(15, (i) => stroke(line([[48, 80], polar(60, Math.PI + (i + 0.5) * (Math.PI / 15), 48, 80)]), "#fff", 0.8, 'opacity=".35"'))) +
    path(arch, "none", `stroke="${m[1]}" stroke-width="1.6"`) + stroke("M25.5 78V35.5A22.5 22.5 0 0 1 70.5 35.5V78", m[2], 0.7) +
    scaled(0.74, PICTURES[p]!(m), 3) +
    path("M27 84V80H33V77H63V80H69V84Z", "url(#b)", `stroke="${m[1]}" stroke-width=".6"`) + numeral(NUMERALS[p]!, 48, 8.8, 3.4, m[1], 0.8)
  );
};
/** 3: stained glass: panes of light colours held by lead, the picture leaded the same way. */
const glass: Card = (m, p) => {
  const [cols, rows] = [4, 6];
  const at = (i: number, j: number): [number, number] => {
    const edge = i === 0 || j === 0 || i === cols || j === rows;
    return [23 + (50 * i) / cols + (edge ? 0 : (grain(i * 7 + j, 3) - 0.5) * 7), 9 + (78 * j) / rows + (edge ? 0 : (grain(i * 7 + j, 4) - 0.5) * 7)];
  };
  const tints = [m[4], m[3], LILAC, "#e9d8ff", "#ffd1ec", m[2]];
  const panes = times(cols * rows, (k) => {
    const [i, j] = [k % cols, Math.floor(k / cols)];
    const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
    const tint = (n: number) => tints[Math.floor(grain(k, n) * tints.length)]!;
    return k % 2 ? polygon([a, b, c], tint(1)) + polygon([a, c, d], tint(2)) : polygon([a, b, d], tint(1)) + polygon([b, c, d], tint(2));
  }).join("");
  const lead = `stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"`;
  return (
    base(m, '<clipPath id="win"><rect x="23" y="9" width="50" height="78" rx="2"/></clipPath>') +
    OUTER() + `<rect x="20" y="6" width="56" height="84" rx="3.5" fill="${INK}"/>` +
    group('clip-path="url(#win)"', group(lead, panes)) +
    circle(48, 46, 27, "#fff", 'opacity=".25"') + group(lead, PICTURES[p]!(m)) + `<rect x="23" y="9" width="50" height="78" rx="2" fill="none" ${lead}/>`
  );
};
/** 4: cut paper: layers of hills and clouds in the tones of the metal, each throwing its shadow on the one under it. */
const paper: Card = (m, p) => {
  const layer = (d: string, fill: string) => path(d, fill, 'filter="url(#lift)"');
  return (
    base(m, '<filter id="lift" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy=".9" stdDeviation=".9" flood-color="#2a1640" flood-opacity=".45"/></filter><clipPath id="in"><rect x="20" y="6" width="56" height="84" rx="3.5"/></clipPath>') +
    OUTER() +
    group('clip-path="url(#in)"',
      path("M20 6H76V90H20Z", m[4]) +
      layer("M20 30C28 26 33 33 40 29S54 22 60 27S72 30 76 26V6H20Z", "#ffffff") +
      layer("M20 62C30 55 38 64 48 58S66 52 76 58V90H20Z", LILAC) +
      layer("M20 72C28 66 40 75 52 69S68 66 76 70V90H20Z", "#b27df0") +
      layer("M20 81C32 76 42 84 56 79S70 78 76 80V90H20Z", PURPLE)) +
    group('filter="url(#lift)"', scaled(0.86, PICTURES[p]!(m), -3)) +
    numeral(NUMERALS[p]!, 48, 10, 3.6, m[0], 0.9)
  );
};
/** 5: a record: the picture is the label of a disc of metal, its grooves around it, its number on the sleeve. */
const record: Card = (m, p) =>
  base(m, radial("disc", [m[2], m[1], m[0]], [0.4, 0.35], 0.8), linear("sleeve", ["#efe4ff", LILAC], [0, 1])) +
  OUTER() + `<rect x="20" y="6" width="56" height="84" rx="3.5" fill="url(#sleeve)"/>` +
  circle(48, 46, 26, "url(#disc)") + repeat(7, (i) => circle(48, 46, 15.5 + i * 1.5, "none", `stroke="${m[4]}" stroke-width=".35" opacity=".45"`)) +
  stroke("M30 30A24 24 0 0 1 40 23", "#fff", 1.2, 'stroke-linecap="round" opacity=".6"') +
  circle(48, 46, 14, "#fff7ea") + scaled(0.46, PICTURES[p]!(m)) + circle(48, 46, 1.3, "#1b1325") +
  numeral(NUMERALS[p]!, 48, 78, 4, PURPLE, 1) + stroke("M28 12H68", PURPLE, 0.8, 'opacity=".5"');
/** 6: the sky at dusk, not at night: violet to pink, stars, and the picture in a constellation. */
const dusk: Card = (m, p) => {
  const stars = times(24, (i) => circle(24 + 48 * grain(i, 11), 10 + 76 * grain(i, 12), 0.35 + 0.6 * grain(i, 13), "#fff", `opacity="${(0.4 + 0.6 * grain(i, 14)).toFixed(2)}"`)).join("");
  const points = times(6, (i) => polar(30, (i / 6) * TURN + 0.3 + grain(i, 9) * 0.4, 48, 46));
  return (
    base(m, linear("dusk", ["#6c4fd0", "#9b6be0", "#ef9fd0"], [0, 1])) +
    OUTER(8) + `<rect x="20" y="6" width="56" height="84" rx="5.5" fill="url(#dusk)"/><rect x="22.5" y="8.5" width="51" height="79" rx="4" fill="none" stroke="${m[3]}" stroke-width=".6"/>` +
    stars + stroke(`${line(points)}Z`, "#fff", 0.4, 'opacity=".55" stroke-dasharray="1.2 1.6"') + points.map(([x, y]) => circle(x, y, 1, "#fff")).join("") +
    scaled(0.88, PICTURES[p]!(m)) + numeral(NUMERALS[p]!, 48, 80, 3.4, "#fff", 0.8)
  );
};
const CARDS: [string, string, Card][] = [
  ["The arcana · 1 · Gravure", "La gravure, plus fine : la lumière du dessin tracée en traits, des fleurons aux coins, son numéro dans un cartouche et son nom sur un ruban.", engraved],
  ["The arcana · 2 · Art déco clair", "L’art déco sans le noir : une carte ivoire, une arche d’un violet doux où se lève le soleil, des gradins de métal à son pied.", deco],
  ["The arcana · 3 · Vitrail", "Des verres de couleurs claires tenus par le plomb, et le dessin serti de la même façon.", glass],
  ["The arcana · 4 · Papier découpé", "Des couches de collines et de nuages dans les tons du métal, chacune portant son ombre sur la suivante.", paper],
  ["The arcana · 5 · Disque", "Le dessin devient l’étiquette d’un disque de métal, avec ses sillons ; la carte en est la pochette.", record],
  ["The arcana · 6 · Crépuscule", "Le ciel avant la nuit, du violet au rose, des étoiles, et une constellation autour du dessin.", dusk],
];

// ---------------------------------------------------------------- The page
const svgOf = (url: string) => decodeURIComponent(url.split(",").slice(1).join(",")).replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
type Tile = { still: string; scene: string; ms: number; frames?: unknown; easing?: string; label?: string; next?: string[] };
const real = (name: "look" | "wave", rec: (typeof RECORDS)[number], act = skinNamed(name), label?: string): Tile => {
  const motion = MOTIONS[act.motion];
  return { still: svgOf(trophyUrl(name, rec, 3)!), scene: svgOf(trophyScene(name, rec, 3, act)!), ms: motion.ms, frames: motion.frames, easing: "easing" in motion ? motion.easing : "ease-in-out", label };
};
const MOODS = ["Coup d’œil", "Tour d’horizon", "Hésite", "Sursaute", "Yeux au ciel", "Juge", "Ravi", "Clin d’œil", "Louche", "Supplie", "Impatient", "Jette un œil", "Somnole", "En rythme"];
const LOOKS: [number, string][] = [[0.1, "Tournent"], [0.3, "Scratch"], ...MOODS.map((label, i): [number, string] => [0.4 + ((i + 0.5) / MOODS.length) * 0.6, label])];
const lookRow = (rec: (typeof RECORDS)[number]) => LOOKS.map(([chance, label]) => real("look", rec, lookActs(chance), label));
const cards = (draw: Card): Tile[] =>
  METALS.map((m, t) => {
    const faces = [0, 1, 2].map((p) => draw(m, (p + t) % 3));
    return { still: faces[0]!, scene: faces[0]!, ms: 700, next: faces };
  });
const SECTIONS: [string, string, Tile[]][] = [
  ["The look · or", "Toutes ses animations, comme dans l’app. Les deux premières, propres à des yeux qui sont des disques, tombent chacune une fois sur cinq ; les humeurs de la mascotte se partagent le reste.", lookRow("gold")],
  ["The look · platine", "", lookRow("platinum")],
  ["The look · diamant", "", lookRow("diamond")],
  ["Sound wave · Miroir centré", "Dans l’app maintenant.", RECORDS.map((rec) => real("wave", rec))],
  ...CARDS.map(([title, text, draw]): [string, string, Tile[]] => [title, `${text} Touche une carte pour la retourner sur la suivante.`, cards(draw)]),
];

writeFileSync(process.argv[2]!, `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Choosy · The look, Sound wave, The arcana</title><style>
body{margin:0;padding:24px 16px 60px;background:${INK};color:#f4f2f7;font:15px/1.45 system-ui,sans-serif}main{max-width:980px;margin:auto}h1{font-size:24px;margin:0 0 4px}h1+p{margin:0 0 20px;color:#b9b3c4}
section{padding:18px;border-radius:16px;background:#1a1720;margin-bottom:12px}h2{font-size:17px;margin:0}section p{margin:2px 0 12px;color:#b9b3c4}
.row{display:flex;flex-wrap:wrap;align-items:flex-start;gap:6px}button{all:unset;cursor:pointer;-webkit-tap-highlight-color:transparent;border-radius:14px;padding:6px;transition:background .2s;text-align:center}button:hover{background:#ffffff0d}
.t{width:min(104px,26vw)}.t img{width:100%;aspect-ratio:1;display:block}.t span{display:block;font-size:12px;color:#b9b3c4;margin-top:2px}.big .t{width:min(150px,28vw)}
.all{all:unset;cursor:pointer;margin-left:auto;padding:8px 14px;border-radius:999px;background:#2a2533;font-weight:600;font-size:13px}.head{display:flex;align-items:baseline;gap:12px}</style>
<main><h1>The look, Sound wave, The arcana</h1><p>Touche ou survole un trophée pour le lancer. « Tout » lance la ligne.</p>
${SECTIONS.map(([title, text, tiles], r) => `<section class="${tiles.length > 3 ? "" : "big"}"><div class="head"><h2>${title}</h2><button class="all" data-row="${r}">Tout</button></div>${text ? `<p>${text}</p>` : ""}<div class="row">${tiles.map((t, i) => `<button class="t" data-row="${r}" data-i="${i}" aria-label="Jouer"><img alt="">${t.label ? `<span>${t.label}</span>` : ""}</button>`).join("")}</div></section>`).join("")}</main>
<script>
const ROWS = ${JSON.stringify(SECTIONS.map(([, , tiles]) => tiles))};
const url = (svg) => "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">' + svg + "<!--" + Math.random() + "--></svg>");
const busy = new Set();
const faces = {};
const imgOf = (r, i) => document.querySelector('[data-row="' + r + '"][data-i="' + i + '"] img');
ROWS.forEach((tiles, r) => tiles.forEach((t, i) => (imgOf(r, i).src = url(t.still))));
const play = (r, i) => {
  const key = r + "-" + i;
  if (busy.has(key)) return;
  busy.add(key);
  const t = ROWS[r][i];
  const img = imgOf(r, i);
  if (t.next) {
    faces[key] = ((faces[key] || 0) + 1) % t.next.length;
    img.animate([{ transform: "perspective(300px) rotateY(0)" }, { transform: "perspective(300px) rotateY(90deg)" }], { duration: t.ms / 2, easing: "ease-in" }).onfinish = () => {
      img.src = url(t.next[faces[key]]);
      img.animate([{ transform: "perspective(300px) rotateY(-90deg)" }, { transform: "perspective(300px) rotateY(0)" }], { duration: t.ms / 2, easing: "ease-out" }).onfinish = () => busy.delete(key);
    };
    return;
  }
  img.src = url(t.scene);
  if (t.frames) img.animate(t.frames, { duration: t.ms, easing: t.easing || "ease-in-out" });
  setTimeout(() => { img.src = url(t.still); busy.delete(key); }, t.ms + 60);
};
document.querySelectorAll("button[data-i]").forEach((b) => { const go = () => play(+b.dataset.row, +b.dataset.i); b.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && go()); b.addEventListener("click", go); });
document.querySelectorAll("button.all").forEach((b) => b.addEventListener("click", () => ROWS[+b.dataset.row].forEach((_, i) => play(+b.dataset.row, i))));
</script></html>`);
