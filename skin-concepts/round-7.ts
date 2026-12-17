/** Seventh round of drafts for Lino: three ways for Sound wave to play, The look in galaxies, alive, and another light for Rose window. */
import { writeFileSync } from "node:fs";
import { circle, defs, grain, group, hidden, INK, LILAC, line, linear, NIGHT, part, path, PLUM, polar, PURPLE, RAMPS, radial, repeat, ring, sparkle, stroke, times, TURN, type Ramp } from "@/lib/trophies/draw";
import { blinks, DOWN, LEFT, lids, living, type Mood, mooded, type Pair, RIGHT, UP } from "@/lib/trophies/eyes";
import { follow, morph, played, turns, type Scene } from "@/lib/trophies/scene";
import { glass } from "@/lib/trophies/smooth";

type Tier = 0 | 1 | 2;
const METALS = Object.values(RAMPS) as [Ramp, Ramp, Ramp];
const hsl = (h: number, s: number, l: number) => `hsl(${Math.round((h + 720) % 360)} ${Math.round(s)}% ${Math.round(l)}%)`;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const eased = (x: number) => { const p = clamp(x); return p * p * (3 - 2 * p); };
const near = (d: number, wide: number) => Math.exp(-((d / wide) ** 2));
const r1 = (n: number) => Math.round(n * 10) / 10;

// ---------------------------------------------------------------- The song
/** In ms: a beat, how long a scene lasts, how many moments are written. */
const [BEAT, MS, STEPS] = [500, 4000, 120];
const TUNE = [0.42, 0.52, 0.6, 0.52, 0.7, 0.62, 0.52, 0.46];
/** How loud each band is, from the lowest, 0, to the highest, 1, before the analyser smooths it. */
const raw = (band: number, ms: number, t: Tier) => {
  const inBeat = ms % BEAT;
  const beat = Math.floor(ms / BEAT);
  const kick = Math.exp(-inBeat / 170);
  const snare = beat % 2 ? Math.exp(-inBeat / 150) : 0;
  const hat = Math.exp(-(ms % (BEAT / 2)) / 70);
  const note = TUNE[(Math.floor(ms / (BEAT / 2)) + t * 3) % TUNE.length]!;
  const pad = 0.5 + 0.5 * Math.sin(band * 7 + ms / 900 + t) * Math.sin(band * 3.1 - ms / 1300);
  return clamp(
    kick * near(band, 0.2) * 0.95 + near(band - 0.08, 0.12) * 0.3 +
    snare * near(band - 0.5, 0.28) * 0.5 +
    hat * near(band - 0.88, 0.14) * 0.38 +
    Math.exp(-(ms % (BEAT / 2)) / 320) * near(band - note, 0.06) * 0.6 +
    pad * (0.28 - 0.18 * band),
  );
};
/** What the analyser shows, one row for each moment: quick to rise, slow to fall, and each band blurred with its neighbours, so that nothing jumps. */
function spectrum(bands: number, t: Tier) {
  const rows: number[][] = [];
  let level = Array.from({ length: bands }, () => 0);
  // A beat before, so that it starts in the middle of the song.
  const before = 15;
  for (let k = -before; k <= STEPS; k++) {
    const ms = Math.max(0, (k / STEPS) * MS + BEAT * 2);
    const target = level.map((_, b) => raw(b / (bands - 1), ms, t));
    level = level.map((value, b) => value + (target[b]! - value) * (target[b]! > value ? 0.55 : 0.16));
    let blurred = level;
    for (let pass = 0; pass < 2; pass++) blurred = blurred.map((_, b) => 0.25 * blurred[Math.max(0, b - 1)]! + 0.5 * blurred[b]! + 0.25 * blurred[Math.min(bands - 1, b + 1)]!);
    if (k >= 0) rows.push(blurred);
  }
  // Each band as loud as the others on average, as an analyser shows them: the low ones are not the only ones to move.
  const means = rows[0]!.map((_, b) => rows.reduce((sum, row) => sum + row[b]!, 0) / rows.length);
  return rows.map((row) => row.map((value, b) => clamp((value / means[b]!) * (0.5 - 0.1 * (b / (bands - 1))))));
}
/** From the drawing at rest to the song, and back. */
const playing = (k: number) => eased((k / STEPS) * MS / 380) * (1 - eased(((k / STEPS) * MS - (MS - 560)) / 560));
const bass = (row: number[]) => (row[0]! + row[1]! + row[2]!) / 3;
/** The record in the middle, the same for the three. */
const record = (m: Ramp, r = 20) =>
  part("core", circle(48, 48, r, m[2]) + part("spin", path(`M48 48L${48 - r * 0.7} ${48 - r * 0.7}A${r} ${r} 0 0 1 ${48 + r * 0.7} ${48 - r * 0.7}ZM48 48L${48 + r * 0.7} ${48 + r * 0.7}A${r} ${r} 0 0 1 ${48 - r * 0.7} ${48 + r * 0.7}Z`, m[3])) + ring(r * 0.8, m[1], 0.8) + ring(r * 0.62, m[1], 0.8) + circle(48, 48, r * 0.4, PURPLE) + circle(48, 48, r * 0.12, INK));
const pulse = (rows: number[][], k: number) => 1 + 0.07 * bass(rows[k]!) * playing(k);
/** A bar at rest: a quiet song, the same each time. */
const quiet = (band: number, i: number) => 0.18 + 0.32 * near(band, 0.35) + 0.12 * grain(i, 3);

/** 1: thin bars all around, as in the videos of NoCopyrightSounds: the lowest at the top, the same on both sides, and the whole ring beats with the drum. */
function bars(m: Ramp, t: Tier) {
  const n = 64;
  const half = n / 2;
  const rows = spectrum(half + 1, t);
  const bandOf = (i: number) => Math.abs(i > half ? n - i : i) / half;
  const colour = (i: number) => {
    const k = bandOf(i);
    return t === 2 ? hsl(195 + 110 * k, 92, 68) : [m[3], m[2], LILAC, PURPLE][Math.min(3, Math.floor(k * 4))]!;
  };
  const way = (i: number) => { const a = (i / n) * TURN - Math.PI / 2; return line([polar(23, a), polar(46, a)]); };
  const dash = (level: number) => `${r1(0.6 + 20 * level)} 99`;
  const still = repeat(n, (i) => stroke(way(i), colour(i), 1.9, `id="b${i}" stroke-linecap="round" stroke-dasharray="${dash(quiet(bandOf(i), Math.min(i, n - i)))}"`)) + record(m);
  const scene: Scene = {
    ...Object.fromEntries(times(n, (i) => [`b${i}`, morph(STEPS, (at) => { const k = Math.round(at * STEPS); const b = Math.round(bandOf(i) * half); return dash(quiet(bandOf(i), Math.min(i, n - i)) * (1 - playing(k)) + rows[k]![b]! * playing(k)); }, "stroke-dasharray")])),
    ring: follow(STEPS, (at) => `scale(${pulse(rows, Math.round(at * STEPS)).toFixed(3)})`, "48px 48px"),
    spin: turns("48px 48px", 2),
  };
  return { still: part("ring", still), scene };
}

/** 2: a wave that closes on itself, filled, with its echo a little later behind it. */
function waves(m: Ramp, t: Tier) {
  const points = 72;
  const half = points / 2;
  const rows = spectrum(half + 1, t);
  const shape = (level: (b: number, i: number) => number, base: number, reach: number) =>
    `${line(times(points, (i) => { const b = Math.abs(i > half ? points - i : i); return polar(base + reach * level(b, i), (i / points) * TURN - Math.PI / 2); }))}Z`;
  const restLevel = (b: number, i: number) => quiet(b / half, Math.min(i, points - i)) * 0.8;
  const at = (k: number) => (b: number, i: number) => restLevel(b, i) * (1 - playing(k)) + rows[Math.max(0, k)]![b]! * playing(k);
  const fills = t === 2 ? ["#6fe3ff", "#c78bff"] : [m[3], LILAC];
  const still =
    defs(radial("w", [[fills[0]!, 0.4], [fills[1]!, 1]], [0.5, 0.5], 0.5)) +
    path(shape(restLevel, 24, 22), LILAC, 'id="echo" opacity=".35"') +
    path(shape(restLevel, 23, 19), "url(#w)", `id="wave" stroke="${m[4]}" stroke-width="1" stroke-linejoin="round" opacity=".9"`) +
    record(m);
  const scene: Scene = {
    wave: morph(STEPS, (a) => shape(at(Math.round(a * STEPS)), 23, 19)),
    echo: morph(STEPS, (a) => shape(at(Math.round(a * STEPS) - 6), 24, 22)),
    core: follow(STEPS, (a) => `scale(${pulse(rows, Math.round(a * STEPS)).toFixed(3)})`, "48px 48px"),
    spin: turns("48px 48px", 2),
  };
  return { still, scene };
}

/** 3: the bars leave a thin ring both ways, out and a little in, as the shape of a sound seen on a screen. Smaller record. */
function mirror(m: Ramp, t: Tier) {
  const n = 56;
  const half = n / 2;
  const rows = spectrum(half + 1, t);
  const bandOf = (i: number) => Math.abs(i > half ? n - i : i) / half;
  const colour = (i: number) => (t === 2 ? hsl(200 + 100 * bandOf(i), 90, 70) : i % 7 === 0 ? PURPLE : m[3]);
  const way = (i: number) => { const a = (i / n) * TURN - Math.PI / 2; return line([polar(33, a), polar(47, a)]); };
  const inward = (i: number) => { const a = (i / n) * TURN - Math.PI / 2; return line([polar(33, a), polar(19, a)]); };
  const dash = (level: number, far: number) => `${r1(0.4 + far * level)} 99`;
  const still =
    ring(33, m[2], 1.2) +
    repeat(n, (i) => stroke(way(i), colour(i), 2, `id="o${i}" stroke-linecap="round" stroke-dasharray="${dash(quiet(bandOf(i), Math.min(i, n - i)), 13)}"`) + stroke(inward(i), colour(i), 1.4, `id="i${i}" stroke-linecap="round" opacity=".7" stroke-dasharray="${dash(quiet(bandOf(i), Math.min(i, n - i)), 5)}"`)) +
    record(m, 15);
  const level = (i: number, k: number) => quiet(bandOf(i), Math.min(i, n - i)) * (1 - playing(k)) + rows[k]![Math.round(bandOf(i) * half)]! * playing(k);
  const scene: Scene = {
    ...Object.fromEntries(times(n, (i) => [`o${i}`, morph(STEPS, (a) => dash(level(i, Math.round(a * STEPS)), 13), "stroke-dasharray")])),
    ...Object.fromEntries(times(n, (i) => [`i${i}`, morph(STEPS, (a) => dash(level(i, Math.round(a * STEPS)), 5), "stroke-dasharray")])),
    core: follow(STEPS, (a) => `scale(${pulse(rows, Math.round(a * STEPS)).toFixed(3)})`, "48px 48px"),
    spin: turns("48px 48px", 2),
  };
  return { still, scene };
}

// ---------------------------------------------------------------- The look in galaxies
const LOOK: Pair = { left: 24.5, right: 71.5, y: 48, r: 22, pupil: [4, -1.3] };
const reflections = (cx: number, cy: number, r: number, shade: string, deep: string, more = "") =>
  group(`transform="translate(${cx} ${cy}) rotate(-7.52) scale(${r})" ${more}`, path("M-1 0A1 1 0 0 0 1 0A1 .739 0 0 1-1 0Z", shade) + path("M-1 0A1 1 0 0 0 1 0A1 .901 0 0 1-1 0Z", deep));
const shine = (cx: number, cy: number, r: number) =>
  group(`transform="translate(${cx} ${cy}) scale(${r})"`, '<path d="M-.81-.2175A.8375.8375 0 0 1-.3-.7825" fill="none" stroke="#fff" stroke-width=".085" stroke-linecap="round"/>' + circle(-0.115, -0.83, 0.0425, "#fff"));
function galaxy(m: Ramp, t: Tier) {
  const r = LOOK.r;
  const arms = [2, 2, 3][t]!;
  const eye = (side: "left" | "right", way: 1 | -1) => {
    const cx = LOOK[side];
    const dust = (k: number, a: number) => (t === 2 ? hsl(195 + 125 * k + a * 12, 95, 90 - 34 * k) : k < 0.3 ? m[4] : k < 0.65 ? m[3] : k < 0.85 ? (a % 2 ? LILAC : m[2]) : m[1]);
    const spiral = times(arms, (a) => times(70, (i) => {
      const k = i / 69;
      const [x, y] = polar(r * (0.3 + 0.66 * k), way * (k * 4.4 + (a / arms) * TURN), cx, LOOK.y);
      return circle(x, y, r * (0.13 - 0.09 * k), dust(k, a), `opacity="${(0.95 - k * 0.45).toFixed(2)}"`);
    }).join("")).join("");
    const stars = times(40, (i) => circle(...polar(r * (0.32 + 0.64 * grain(i, 3 + way)), grain(i, 5 + way) * TURN, cx, LOOK.y), 0.3 + 0.55 * grain(i, 8), "#fff", `opacity="${(0.5 + 0.5 * grain(i, 2)).toFixed(2)}"`)).join("");
    const [px, py] = [cx + LOOK.pupil[0], LOOK.y + LOOK.pupil[1]];
    const hole = circle(px, py, r * 0.42, t === 2 ? "#fff6d8" : m[4], 'opacity=".35"') + part(`${side}Ring`, circle(px, py, r * 0.37, "none", `stroke="${t === 2 ? "#ffe4a8" : m[3]}" stroke-width="1.1" stroke-dasharray="5 2 9 3"`)) + circle(px, py, r * 0.33, INK) + circle(px - 0.1 * r, py - 0.1 * r, 0.1 * r, "#fff");
    return living(side, circle(cx, LOOK.y, r, "url(#sky)") + part(`${side}Spin`, spiral) + part(`${side}Stars`, stars) + reflections(cx, LOOK.y, r, NIGHT, INK, 'opacity=".55"'), hole) +
      shine(cx, LOOK.y, r) + circle(cx, LOOK.y, r - 0.7, "none", `stroke="url(#rim)" stroke-width="1.6"`);
  };
  const still =
    defs(radial("sky", t === 2 ? ["#3b2a8f", "#1b1650", INK] : [PLUM, NIGHT, INK], [0.5, 0.5], 0.6), linear("rim", [m[4], m[2], m[1], m[3]]), lids(LOOK)) +
    eye("left", 1) + eye("right", -1) + (t === 2 ? part("star", sparkle(48, 15, 6, LILAC)) : "");
  const moods: [Mood, Mood, Mood] = [
    { gaze: [[200, LEFT], [1100, RIGHT], [2100, UP], [2900, "home"]], lids: blinks(1000, 2700) },
    { gaze: [[300, RIGHT], [1300, DOWN], [2300, LEFT], [3000, "home"]], lids: blinks(1250), pupil: [[2300, 1.25], [3200, 1]] },
    { gaze: [[200, UP], [900, LEFT], [1600, RIGHT], [2600, "home"]], lids: blinks(800, 2500), pupil: [[1600, 1.3], [3000, 1]] },
  ];
  const ms = 3800;
  const scene: Scene = {
    ...mooded(LOOK, moods[t], ms),
    leftSpin: turns(`${LOOK.left}px ${LOOK.y}px`, 0.5), rightSpin: turns(`${LOOK.right}px ${LOOK.y}px`, -0.5),
    leftStars: turns(`${LOOK.left}px ${LOOK.y}px`, 0.15), rightStars: turns(`${LOOK.right}px ${LOOK.y}px`, -0.15),
    leftRing: turns(`${LOOK.left + LOOK.pupil[0]}px ${LOOK.y + LOOK.pupil[1]}px`, 3), rightRing: turns(`${LOOK.right + LOOK.pupil[0]}px ${LOOK.y + LOOK.pupil[1]}px`, -3),
    star: { origin: "48px 15px", frames: "0%,100%{transform:none}50%{transform:scale(1.8) rotate(90deg)}" },
  };
  return { still, scene, ms };
}

// ---------------------------------------------------------------- Rose window
/** The light comes through: its panes light up one after the other, from the heart, then the whole window shines, and a ray crosses it. */
function rose(m: Ramp, t: Tier) {
  const n = [6, 8, 12][t]!;
  const petal = (r1_: number, r2: number, wide: number) => `M48 ${48 - r1_}C${48 - wide} ${48 - r1_ - 5} ${48 - wide} ${48 - r2 + 4} 48 ${48 - r2}C${48 + wide} ${48 - r2 + 4} ${48 + wide} ${48 - r1_ - 5} 48 ${48 - r1_}Z`;
  const lit = (name: string, i: number, d: string) => hidden(name, path(d, "#fff", `transform="rotate(${(i * 360) / n} 48 48)" filter="url(#glow)"`));
  const still =
    glass(m, t, 0) +
    defs('<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6"/></filter>', linear("ray", [["#ffffff00", 0], ["#fff", 0.5], ["#ffffff00", 1]], [1, 0])) +
    hidden("heart", circle(48, 48, 9, "#fff", 'filter="url(#glow)"')) +
    repeat(n, (i) => lit(`in${i}`, i, petal(9, 32, [13, 10, 7][t]!))) +
    repeat(n, (i) => lit(`out${i}`, i + 0.5, petal(22, 40.5, [13, 11, 7.5][t]!))) +
    `<clipPath id="win"><circle cx="48" cy="48" r="41"/></clipPath>` + group('clip-path="url(#win)"', hidden("ray", path("M-20 -10H10L116 106H86Z", "url(#ray)"))) ;
  /** Lit from this moment of the scene, in %, a little brighter at first, until the end fades them together. */
  const glow = (from: number, peak = 0.75) => ({ frames: `0%,${from}%{opacity:0}${from + 6}%{opacity:${peak}}${from + 14}%,72%{opacity:${peak * 0.55}}86%{opacity:${peak * 0.9}}100%{opacity:0}` });
  const scene: Scene = {
    heart: glow(2, 0.9),
    ...Object.fromEntries(times(n, (i) => [`in${i}`, glow(8 + (i * 26) / n)])),
    ...Object.fromEntries(times(n, (i) => [`out${i}`, glow(22 + (i * 30) / n, 0.65)])),
    ray: { frames: "0%,70%{opacity:0;transform:translateX(-40px)}74%{opacity:.9}92%,100%{opacity:0;transform:translateX(70px)}" },
  };
  return { still, scene };
}

// ---------------------------------------------------------------- The page
const ROWS: [string, string, (m: Ramp, t: Tier) => { still: string; scene: Scene; ms?: number }][] = [
  ["Sound wave · 1 · Barres", "Inspiré des vidéos NCS : de fines barres tout autour, les graves en haut, symétriques. Elles montent vite, redescendent en douceur, et chacune suit ses voisines ; tout l’anneau bat avec la grosse caisse.", bars],
  ["Sound wave · 2 · Onde", "Le son comme une forme pleine qui respire autour du disque, avec son écho juste derrière.", waves],
  ["Sound wave · 3 · Miroir", "Les barres partent d’un anneau, vers l’extérieur et un peu vers l’intérieur, comme une onde sur un écran. Disque plus petit.", mirror],
  ["The look · Galaxies", "Les yeux regardent autour d’eux et clignent comme ceux du logo ; les galaxies tournent en sens contraire, la lumière tourne autour des trous noirs.", galaxy],
  ["Rose window · lumière (idée)", "Au lieu de tourner : la lumière traverse le vitrail, ses verres s’allument un par un depuis le cœur, puis un rayon le traverse.", rose],
];
const tiles = ROWS.map(([, , make]) => METALS.map((m, t) => {
  const { still, scene, ms = MS } = make(m, t as Tier);
  return { still, scene: still + played(scene, ms), ms };
}));
writeFileSync(process.argv[2]!, `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Choosy · Sound wave, Galaxies, Rose window</title><style>
body{margin:0;padding:32px;background:${INK};color:#f4f2f7;font:15px/1.45 system-ui,sans-serif}h1{font-size:24px;margin:0 0 4px}h1+p{margin:0 0 24px;color:#b9b3c4}
section{padding:20px;border-radius:16px;background:#1a1720;margin-bottom:14px}h2{font-size:17px;margin:0}section p{margin:2px 0 14px;color:#b9b3c4;max-width:760px}
.row{display:flex;flex-wrap:wrap;align-items:flex-end;gap:26px}.t{width:150px;height:150px}.t img{width:100%;height:100%;display:block}.s{display:flex;gap:10px;align-items:center}.s img{display:block}</style>
<h1>Sound wave, Galaxies, Rose window</h1><p>Chaque trophée joue son animation, s’arrête un instant, puis recommence. Les petits à droite sont à la taille d’une pochette.</p>
${ROWS.map(([title, text], r) => `<section><h2>${title}</h2><p>${text}</p><div class="row">${[0, 1, 2].map((i) => `<div class="t"><img id="t${r}-${i}" alt=""></div>`).join("")}<div class="s">${[0, 1, 2].map((i) => `<img id="s${r}-${i}" width="36" height="36" alt="">`).join("")}</div></div></section>`).join("")}
<script>
const TILES = ${JSON.stringify(tiles)};
const url = (svg) => "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">' + svg + "<!--" + Math.random() + "--></svg>");
TILES.forEach((row, r) => row.forEach((t, i) => {
  const imgs = ["t", "s"].map((k) => document.getElementById(k + r + "-" + i));
  const rest = url(t.still);
  imgs.forEach((img) => (img.src = rest));
  const play = () => {
    const scene = url(t.scene);
    imgs.forEach((img) => (img.src = scene));
    setTimeout(() => imgs.forEach((img) => (img.src = rest)), t.ms + 60);
    setTimeout(play, t.ms + 1200);
  };
  setTimeout(play, 500 + i * 250);
}));
</script></html>`);
void stroke; void hidden;
