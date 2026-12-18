/** Eighth round of drafts for Lino: Sound wave as a mirror around a large record, other cards for The arcana, and a page where each one plays when touched. */
import { writeFileSync } from "node:fs";
import { circle, defs, grain, group, hidden, INK, LILAC, line, linear, NIGHT, part, path, PLUM, polar, PURPLE, RAMPS, radial, repeat, ring, sparkle, stroke, times, TURN, type Ramp } from "@/lib/trophies/draw";
import { blinks, DOWN, LEFT, lids, living, type Mood, mooded, type Pair, RIGHT, UP } from "@/lib/trophies/eyes";
import { follow, morph, played, turns, type Scene } from "@/lib/trophies/scene";
import { skinNamed, trophyScene, trophyUrl } from "@/lib/trophies";
import { MOTIONS } from "@/lib/trophies/motions";
import { polygon, shadow, star } from "@/lib/trophies/draw";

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


// ---------------------------------------------------------------- Sound wave: the mirror, around a large record
type Bars = { n: number; ring: number; out: number; inward: number; width: number; disc: number; glow?: boolean; centred?: boolean };
/** Each bar starts on a ring, goes out, and a little in; the lowest at the top, the same on both sides. */
function mirrored(o: Bars) {
  return (m: Ramp, t: Tier) => {
    const half = o.n / 2;
    const rows = spectrum(half + 1, t);
    const bandOf = (i: number) => Math.abs(i > half ? o.n - i : i) / half;
    const colour = (i: number) => {
      const k = bandOf(i);
      if (t === 2) return hsl(195 + 110 * k, 92, 70);
      return o.glow ? [m[4], m[3], m[2], LILAC][Math.min(3, Math.floor(k * 4))]! : i % 7 === 0 ? PURPLE : m[3];
    };
    const angle = (i: number) => (i / o.n) * TURN - Math.PI / 2;
    const level = (i: number, k: number) => quiet(bandOf(i), Math.min(i, o.n - i)) * (1 - playing(k)) + rows[k]![Math.round(bandOf(i) * half)]! * playing(k);
    // Centred: one stroke across the ring, as long on both sides, through its dashes: nothing, a gap, then the bar.
    const across = (i: number) => line([polar(o.ring - o.out, angle(i)), polar(o.ring + o.out, angle(i))]);
    const centred = (l: number) => { const d = 0.4 + o.out * l; return `0 ${r1(o.out - d / 2)} ${r1(d)} 99`; };
    const outward = (i: number) => line([polar(o.ring, angle(i)), polar(o.ring + o.out, angle(i))]);
    const inward = (i: number) => line([polar(o.ring, angle(i)), polar(o.ring - o.inward, angle(i))]);
    const dash = (l: number, far: number) => `${r1(0.4 + far * l)} 99`;
    const rest = (i: number) => quiet(bandOf(i), Math.min(i, o.n - i));
    const glowing = o.glow ? 'filter="url(#glow)"' : "";
    const barsOf = (id: (i: number) => string, way: (i: number) => string, d: (i: number) => string, width: number, more = "") =>
      repeat(o.n, (i) => stroke(way(i), colour(i), width, `id="${id(i)}" stroke-linecap="round" stroke-dasharray="${d(i)}" ${more}`));
    const drawn = o.centred
      ? barsOf((i) => `c${i}`, across, (i) => centred(rest(i)), o.width)
      : barsOf((i) => `o${i}`, outward, (i) => dash(rest(i), o.out), o.width) + barsOf((i) => `i${i}`, inward, (i) => dash(rest(i), o.inward), o.width * 0.75, 'opacity=".7"');
    const still =
      defs('<filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>') +
      (o.glow ? part("halo", circle(48, 48, o.disc + 3, t === 2 ? "#6fe3ff" : m[3], 'opacity=".25"')) : "") +
      group(glowing, drawn) + ring(o.ring, m[2], o.centred ? 0.9 : 1.2) + record(m, o.disc);
    const k = (a: number) => Math.round(a * STEPS);
    const scene: Scene = o.centred
      ? Object.fromEntries(times(o.n, (i) => [`c${i}`, morph(STEPS, (a) => centred(level(i, k(a))), "stroke-dasharray")]))
      : {
          ...Object.fromEntries(times(o.n, (i) => [`o${i}`, morph(STEPS, (a) => dash(level(i, k(a)), o.out), "stroke-dasharray")])),
          ...Object.fromEntries(times(o.n, (i) => [`i${i}`, morph(STEPS, (a) => dash(level(i, k(a)), o.inward), "stroke-dasharray")])),
        };
    scene.core = follow(STEPS, (a) => `scale(${pulse(rows, k(a)).toFixed(3)})`, "48px 48px");
    scene.spin = turns("48px 48px", 2);
    if (o.glow) scene.halo = follow(STEPS, (a) => `scale(${(1 + 0.16 * bass(rows[k(a)]!) * playing(k(a))).toFixed(3)})`, "48px 48px");
    return { still, scene };
  };
}

// ---------------------------------------------------------------- The arcana: other cards
const SUN = (m: Ramp) => repeat(16, (i) => polygon([polar(14, (i / 16) * TURN - 0.13, 48, 46), polar(i % 2 ? 20 : 25, (i / 16) * TURN, 48, 46), polar(14, (i / 16) * TURN + 0.13, 48, 46)], i % 2 ? LILAC : m[2])) + circle(48, 46, 12.5, "url(#b)");
const MOON = (m: Ramp) => path("M56 24A23 23 0 1 0 69 57A19 19 0 0 1 56 24Z", "url(#b)") + star(64, 41, 5.5, LILAC, 4, 0.35) + circle(60, 28, 1.3, m[4]);
const STAR = () => star(48, 46, 25, "url(#b)", 8, 0.42) + star(48, 46, 13, PURPLE, 8, 0.42) + circle(48, 46, 3, "#fff") + sparkle(29, 26, 5, LILAC) + sparkle(67, 26, 5, LILAC);
const PICTURES = [SUN, MOON, STAR];
/** The number of the arcanum, in strokes: the sun is XIX, the moon XVIII, the star XVII. */
const NUMERALS = ["XIX", "XVIII", "XVII"];
const numeral = (text: string, cx: number, y: number, h: number, colour: string, width = 1.1) => {
  const w = { X: h * 0.62, V: h * 0.62, I: h * 0.12 } as Record<string, number>;
  const gap = h * 0.22;
  const total = [...text].reduce((sum, c) => sum + w[c]! + gap, -gap);
  let x = cx - total / 2;
  let d = "";
  for (const c of text) {
    const cw = w[c]!;
    d += c === "X" ? `M${x} ${y}L${x + cw} ${y + h}M${x + cw} ${y}L${x} ${y + h}` : c === "V" ? `M${x} ${y}L${x + cw / 2} ${y + h}L${x + cw} ${y}` : `M${x + cw / 2} ${y}V${y + h}`;
    x += cw + gap;
  }
  return stroke(d, colour, width, 'stroke-linecap="round" stroke-linejoin="round"');
};
const CARD_DEFS = (m: Ramp) => defs(linear("b", [m[4], m[2], m[1]]), linear("n", [PLUM, NIGHT, INK], [0.2, 1]), shadow("s", 1.5, 1.5, 0.5));
/** A: engraved, as the old packs: a paper card, a black line around, its number at the top and a band for its name. */
const engraved = (m: Ramp, t: Tier) => {
  const paper = "#f4e7cb";
  return CARD_DEFS(m) +
    `<rect x="17" y="3" width="62" height="90" rx="5" fill="url(#b)" filter="url(#s)"/><rect x="20" y="6" width="56" height="84" rx="3" fill="${paper}"/><rect x="22.5" y="8.5" width="51" height="79" rx="1.5" fill="none" stroke="${INK}" stroke-width="1.4"/>` +
    `<path d="M22.5 20H73.5M22.5 74H73.5" stroke="${INK}" stroke-width="1.2"/>` + numeral(NUMERALS[t]!, 48, 11.5, 5.5, INK) +
    group('transform="translate(0 1)"', PICTURES[t]!(m)) +
    `<rect x="28" y="77.5" width="40" height="6.5" rx="1" fill="${m[2]}" stroke="${INK}" stroke-width=".9"/>` + repeat(5, (i) => circle(36 + i * 6, 80.75, 0.9, INK));
};
/** B: art deco: an arched window in a frame of steps, the rays of a sunrise under the picture. */
const deco = (m: Ramp, t: Tier) =>
  CARD_DEFS(m) +
  `<rect x="17" y="3" width="62" height="90" rx="4" fill="url(#b)" filter="url(#s)"/><rect x="20" y="6" width="56" height="84" rx="2" fill="${INK}"/>` +
  `<path d="M20 14H24V10H28V6M76 14H72V10H68V6M20 82H24V86H28V90M76 82H72V86H68V90" fill="none" stroke="${m[2]}" stroke-width="1.2"/>` +
  `<clipPath id="arch"><path d="M28 80V34A20 20 0 0 1 68 34V80Z"/></clipPath>` +
  group('clip-path="url(#arch)"', path("M28 80V34A20 20 0 0 1 68 34V80Z", "url(#n)") + repeat(13, (i) => stroke(line([[48, 84], polar(70, Math.PI + (i + 0.5) * (Math.PI / 13), 48, 84)]), m[1], 0.7, 'opacity=".55"'))) +
  path("M28 80V34A20 20 0 0 1 68 34V80Z", "none", `stroke="${m[2]}" stroke-width="1.6"`) + path("M31.5 80V34.5A16.5 16.5 0 0 1 64.5 34.5V80", "none", `stroke="${m[3]}" stroke-width=".6"`) +
  group("transform=\"translate(48 49) scale(.78) translate(-48 -46)\"", PICTURES[t]!(m)) +
  path("M40 84L48 80L56 84Z", m[2]) + numeral(NUMERALS[t]!, 48, 8.5, 3.6, m[3], 0.8);
/** C: the night sky: no frame but a fine double line, stars all over, and the picture as a constellation that lights up. */
const sky = (m: Ramp, t: Tier) => {
  const stars = times(26, (i) => circle(24 + 48 * grain(i, 11), 10 + 76 * grain(i, 12), 0.35 + 0.6 * grain(i, 13), "#fff", `opacity="${(0.35 + 0.6 * grain(i, 14)).toFixed(2)}"`)).join("");
  const corner = (x: number, y: number) => polygon([[x, y - 2.6], [x + 2.6, y], [x, y + 2.6], [x - 2.6, y]], m[3]);
  return CARD_DEFS(m) +
    `<rect x="17" y="3" width="62" height="90" rx="9" fill="url(#n)" filter="url(#s)" stroke="url(#b)" stroke-width="2.4"/><rect x="22" y="8" width="52" height="80" rx="5" fill="none" stroke="${m[2]}" stroke-width=".7" opacity=".8"/>` +
    part("twinkle", stars) + corner(22, 8) + corner(74, 8) + corner(22, 88) + corner(74, 88) +
    group('transform="translate(48 46) scale(.9) translate(-48 -46)"', PICTURES[t]!(m)) +
    stroke("M34 80H62", m[2], 0.7) + circle(48, 80, 1.6, m[3]) + numeral(NUMERALS[t]!, 48, 13, 3.6, m[3], 0.8);
};
const CARDS: [string, string, (m: Ramp, t: Tier) => string][] = [
  ["The arcana · A · Gravure", "Comme les vieux jeux : une carte de papier, un trait noir, son numéro en haut et un bandeau pour son nom. Les dessins restent les mêmes.", engraved],
  ["The arcana · B · Art déco", "Une fenêtre en arche dans un cadre à gradins, les rayons d’un lever de soleil derrière le dessin.", deco],
  ["The arcana · C · Ciel", "Plus de cadre épais : un fin double trait, la carte semée d’étoiles, des losanges aux coins.", sky],
];

// ---------------------------------------------------------------- The page
const MS_OF = (motion: keyof typeof MOTIONS) => MOTIONS[motion].ms;
const svgOf = (url: string) => decodeURIComponent(url.split(",").slice(1).join(","));
type Tile = { still: string; scene: string; ms: number; frames?: unknown; easing?: string };
const drafted = (make: (m: Ramp, t: Tier) => { still: string; scene: Scene; ms?: number }): Tile[] =>
  METALS.map((m, t) => { const { still, scene, ms = MS } = make(m, t as Tier); return { still, scene: still + played(scene, ms), ms }; });
const lookTiles: Tile[] = (["gold", "platinum", "diamond"] as const).map((record) => {
  const act = skinNamed("look");
  const strip = (svg: string) => svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
  const motion = MOTIONS[act.motion];
  return { still: strip(svgOf(trophyUrl("look", record, 3)!)), scene: strip(svgOf(trophyScene("look", record, 3, act)!)), ms: motion.ms, frames: motion.frames, easing: "easing" in motion ? motion.easing : "ease-in-out" };
});
/** A card turns to show its other face. */
const cardTiles = (draw: (m: Ramp, t: Tier) => string): Tile[] => METALS.map((m, t) => { const still = draw(m, t as Tier); return { still, scene: still, ms: 1400, frames: [{ transform: "perspective(400px) rotateY(0)" }, { transform: "perspective(400px) rotateY(180deg)", offset: 0.5 }, { transform: "perspective(400px) rotateY(360deg)" }] }; });

const SECTIONS: [string, string, Tile[]][] = [
  ["The look · Poli", "La version que tu avais choisie, maintenant dans l’app : le logo en métal poli, avec de fins sillons de disque. Le platine a les deux yeux ouverts, comme le logo, et fait un clin d’œil en bougeant.", lookTiles],
  ["The look · Galaxies", "Le brouillon approfondi : les yeux regardent autour d’eux, les galaxies tournent en sens contraire.", drafted(galaxy)],
  ["Sound wave · Miroir, grand disque", "Le Miroir, autour d’un disque presque aussi grand qu’aujourd’hui : les barres partent d’un anneau, vers l’extérieur, et un peu vers l’intérieur.", drafted(mirrored({ n: 56, ring: 31, out: 15, inward: 5.5, width: 2, disc: 24 }))],
  ["Sound wave · Miroir centré", "Chaque barre grandit autant des deux côtés de l’anneau, comme une onde sonore enroulée.", drafted(mirrored({ n: 60, ring: 36, out: 10.5, inward: 0, width: 1.8, disc: 23, centred: true }))],
  ["Sound wave · Miroir lumineux", "Moins de barres, plus épaisses, qui luisent ; un halo bat derrière le disque avec la grosse caisse.", drafted(mirrored({ n: 40, ring: 31, out: 15, inward: 5, width: 2.8, disc: 24, glow: true }))],
  ...CARDS.map(([title, text, draw]): [string, string, Tile[]] => [title, text, cardTiles(draw)]),
];

writeFileSync(process.argv[2]!, `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Choosy · à lancer soi-même</title><style>
body{margin:0;padding:24px 16px 60px;background:${INK};color:#f4f2f7;font:15px/1.45 system-ui,sans-serif}main{max-width:900px;margin:auto}h1{font-size:24px;margin:0 0 4px}h1+p{margin:0 0 20px;color:#b9b3c4}
section{padding:18px;border-radius:16px;background:#1a1720;margin-bottom:12px}h2{font-size:17px;margin:0}section p{margin:2px 0 12px;color:#b9b3c4}
.row{display:flex;flex-wrap:wrap;align-items:flex-end;gap:14px}button{all:unset;cursor:pointer;-webkit-tap-highlight-color:transparent;border-radius:14px;padding:6px;transition:background .2s}button:hover{background:#ffffff0d}
.t{width:min(140px,27vw);aspect-ratio:1}.t img,.s img{width:100%;height:100%;display:block}.s{width:36px;height:36px}
.all{all:unset;cursor:pointer;margin-left:auto;padding:8px 14px;border-radius:999px;background:#2a2533;font-weight:600;font-size:13px}.head{display:flex;align-items:baseline;gap:12px}</style>
<main><h1>À lancer soi-même</h1><p>Touche ou survole un trophée pour jouer son animation, comme dans l’app. « Tout » les lance ensemble.</p>
${SECTIONS.map(([title, text, tiles], r) => `<section><div class="head"><h2>${title}</h2><button class="all" data-row="${r}">Tout</button></div><p>${text}</p><div class="row">${tiles.map((_, i) => `<button class="t" data-row="${r}" data-i="${i}" aria-label="Jouer"><img alt=""></button>`).join("")}${tiles.map((_, i) => `<button class="s" data-row="${r}" data-i="${i}" aria-label="Jouer"><img alt=""></button>`).join("")}</div></section>`).join("")}</main>
<script>
const ROWS = ${JSON.stringify(SECTIONS.map(([, , tiles]) => tiles))};
const url = (svg) => "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">' + svg + "<!--" + Math.random() + "--></svg>");
const busy = new Set();
const imgsOf = (r, i) => [...document.querySelectorAll('[data-row="' + r + '"][data-i="' + i + '"] img')];
ROWS.forEach((tiles, r) => tiles.forEach((t, i) => imgsOf(r, i).forEach((img) => (img.src = url(t.still)))));
const play = (r, i) => {
  const key = r + "-" + i;
  if (busy.has(key)) return;
  busy.add(key);
  const t = ROWS[r][i];
  const imgs = imgsOf(r, i);
  const scene = url(t.scene);
  imgs.forEach((img) => { img.src = scene; if (t.frames) img.animate(t.frames, { duration: t.ms, easing: t.easing || "ease-in-out" }); });
  setTimeout(() => { const rest = url(t.still); imgs.forEach((img) => (img.src = rest)); busy.delete(key); }, t.ms + 60);
};
document.querySelectorAll("button[data-i]").forEach((b) => { const go = () => play(+b.dataset.row, +b.dataset.i); b.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && go()); b.addEventListener("click", go); });
document.querySelectorAll("button.all").forEach((b) => b.addEventListener("click", () => ROWS[+b.dataset.row].forEach((_, i) => play(+b.dataset.row, i))));
</script></html>`);
