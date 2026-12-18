/** The trophies drawn with curves. Each one has its own technique: glass, neon, ink, liquid metal. */
import {
  blob, circle, defs, type Draw, eye, grain, group, hidden, INK, LILAC, line, linear, NIGHT, note, part, path, PLUM, polar, polygon, PURPLE, radial, type Ramp, repeat, ring, shadow, sparkle, star, stroke, times, TURN,
} from "@/lib/trophies/draw";
import { blinks, DOWN, LEFT, lids, living, type Mood, mooded, type Pair, RIGHT, roll, unwinks, UP } from "@/lib/trophies/eyes";
import { MOTIONS } from "@/lib/trophies/motions";
import { follow, morph, move, rise, turns, type Scene } from "@/lib/trophies/scene";

/** A stone seen from above. The higher the record, the more sides it has. */
const gemFacets = (n: number) => {
  const at = (r: number, i: number) => polar(r, ((i + 0.5) / n) * TURN - Math.PI / 2);
  return {
    at,
    of: (i: number) => [
      [at(45, i), at(45, i + 1), at(35, i + 0.5)],
      [at(45, i), at(35, i + 0.5), at(24, i), at(35, i - 0.5)],
      [at(24, i), at(24, i + 1), at(35, i + 0.5)],
    ],
  };
};
export const gem: Draw = (m, t) => {
  const n = [6, 8, 12][t]!;
  const { at, of } = gemFacets(n);
  const tone = (i: number, k: number) => {
    const lit = (Math.cos(((i + 0.5) / n) * TURN - Math.PI / 2 + Math.PI * 0.75) + 1) * 1.7 + (grain(i + 1, k) - 0.5) * 2.2;
    return t === 2 && grain(i + 3, k + 5) > 0.84 ? (k % 2 ? LILAC : PURPLE) : m[Math.max(0, Math.min(4, Math.round(lit)))]!;
  };
  return (
    repeat(n, (i) => of(i).map((facet, k) => polygon(facet, tone(k === 1 ? i : i + 0.5, k + 1))).join("")) +
    polygon(times(n, (i) => at(24, i)), m[3]) +
    polygon([...times(Math.ceil(n / 2) + 1, (i) => at(24, i + n * 0.6))], m[4], 'opacity=".75"') +
    (t === 2 ? sparkle(74, 20, 13) : sparkle(70, 23, 8))
  );
};

/** Those of the diamond one, each in white: they catch the light in turn. */
export const gemLights = () => times(12, gemFacets(12).of).flat().map((facet) => polygon(facet, "#fff"));

/** A rose window, held by its lead. */
export const glass: Draw = (m, t) => {
  const n = [6, 8, 12][t]!;
  const panes = [m[2], PURPLE, m[3], PLUM];
  const lead = `stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"`;
  const petal = (r1: number, r2: number, wide: number) => `M48 ${48 - r1}C${48 - wide} ${48 - r1 - 5} ${48 - wide} ${48 - r2 + 4} 48 ${48 - r2}C${48 + wide} ${48 - r2 + 4} ${48 + wide} ${48 - r1 - 5} 48 ${48 - r1}Z`;
  const turned = (i: number, d: string, fill: string) => path(d, fill, `${lead} transform="rotate(${(i * 360) / n} 48 48)"`);
  return (
    defs(radial("l", [["#fff", 0], ["#ffffff00", 1]], [0.36, 0.3], 0.6)) +
    circle(48, 48, 45, m[1], `stroke="${m[0]}" stroke-width="2"`) +
    circle(48, 48, 41, NIGHT) +
    part("outer", repeat(n, (i) => turned(i + 0.5, petal(22, 40.5, [13, 11, 7.5][t]!), panes[(i % 2) + (t === 1 ? 1 : 0)]!))) +
    part("inner", repeat(n, (i) => turned(i, petal(9, 32, [13, 10, 7][t]!), i % 2 ? m[4] : m[2]))) +
    circle(48, 48, 9, PURPLE, lead) + circle(48, 48, 4, m[4]) +
    circle(48, 48, 41, "url(#l)", 'opacity=".38"')
  );
};
export const glassScene: Scene = {
  outer: turns("48px 48px", 1),
  inner: turns("48px 48px", -1),
};

/** Tubes lit in the dark: one more around the note for each record. */
export const neon: Draw = (m, t) => {
  const tube = (shape: (colour: string, width: number) => string, colour: string) =>
    group('filter="url(#g)"', shape(colour, 5)) + shape(colour, 3.2) + shape("#fff", 1.1);
  const tune = (colour: string, width: number) =>
    stroke("M40 62V36L60 31V57", colour, width, 'stroke-linejoin="round" stroke-linecap="round"') +
    `<g fill="none" stroke="${colour}" stroke-width="${width}"><ellipse cx="35" cy="62" rx="5" ry="4"/><ellipse cx="55" cy="57" rx="5" ry="4"/></g>`;
  return (
    defs('<filter id="g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.2"/></filter>') +
    circle(48, 48, 46, "#15101f") +
    repeat(t + 1, (i) => tube((c, w) => ring(40 - i * 5.5, c, w, `stroke-linecap="round" stroke-dasharray="${92 - i * 9} 8" pathLength="100" transform="rotate(${-60 + i * 130} 48 48)"`), m[i === 1 ? 3 : 2])) +
    group(`transform="translate(${48 * 0.1} ${48 * 0.1}) scale(.9)"`, tube(tune, LILAC))
  );
};

/** A paper crane, folded from one sheet. */
export const origami: Draw = (m, t) => {
  const face = (points: [number, number][], colour: string) => polygon(points, colour, `stroke="${colour}" stroke-width=".6" stroke-linejoin="round"`);
  const back = t === 0 ? m[1] : PURPLE;
  return (
    part("far", face([[44, 54], [16, 8], [58, 46]], back) + face([[44, 54], [16, 8], [34, 52]], t === 0 ? m[0] : PLUM)) +
    face([[36, 60], [3, 46], [44, 70]], m[1]) +
    face([[36, 60], [3, 46], [40, 54]], m[2]) +
    face([[56, 66], [80, 32], [62, 54]], m[2]) +
    face([[56, 66], [80, 32], [68, 58]], m[1]) +
    face([[80, 32], [94, 42], [77, 41]], t === 2 ? PURPLE : m[3]) +
    face([[34, 54], [66, 54], [50, 86]], m[2]) +
    face([[34, 54], [50, 86], [47, 54]], m[3]) +
    part("near", face([[38, 56], [70, 2], [52, 62]], m[4]) + face([[52, 62], [70, 2], [66, 54]], m[3])) +
    (t === 2 ? sparkle(84, 14, 9) + sparkle(14, 74, 6, LILAC) : t === 1 ? sparkle(84, 16, 6) : "")
  );
};
export const origamiScene: Scene = {
  near: move("52px 58px", "scaleY(.2) skewX(-8deg)", "scaleY(1.06)", "scaleY(.2) skewX(-8deg)", "scaleY(1.06)", "scaleY(.2) skewX(-8deg)", "scaleY(1.06)", "scaleY(.5)"),
  far: move("46px 52px", "scaleY(.2) skewX(-8deg)", "scaleY(1.06)", "scaleY(.2) skewX(-8deg)", "scaleY(1.06)", "scaleY(.2) skewX(-8deg)", "scaleY(1.06)", "scaleY(.5)"),
};

const HOLO: Pair = { left: 37, right: 59, y: 47, r: 10.5, pupil: [3.8, -1.3] };
/** The colours of the film at each part of its turn. The whole rainbow is for the diamond. */
const film = (t: 0 | 1 | 2, at: number, lit: number) => {
  const wave = Math.sin(at * 2 * TURN + 0.6);
  return [`hsl(${Math.round(49 + 31 * wave)} 96% ${68 + lit}%)`, `hsl(${Math.round(250 + 60 * wave)} 50% ${84 + Math.round(lit * 0.7)}%)`, `hsl(${Math.round((at * 720) % 360)} 94% ${74 + lit}%)`][t]!;
};
/** A holographic sticker, one corner already lifted, and a smaller one over it, whose colours go the other way. */
export const holo: Draw = (m, t) => {
  const large = blob([() => 42, (a: number) => 40 + 3 * Math.cos(8 * a), (a: number) => 40 + 4.6 * Math.cos(10 * a)][t]!, 180);
  const inside = blob([() => 38.2, (a: number) => 36.2 + 3 * Math.cos(8 * a), (a: number) => 36.2 + 4.6 * Math.cos(10 * a)][t]!, 180);
  const small = [() => 28, (a: number) => 29 + 2 * Math.cos(8 * a + Math.PI), (a: number) => 29 + 5 * Math.cos(5 * a + Math.PI / 2)][t]!;
  const colours = (n: number, from: number, way: 1 | -1) =>
    repeat(n, (i) => polygon([[48, 48], polar(62, (i / n) * TURN * way - 0.02 + from), polar(62, ((i + 1) / n) * TURN * way + 0.02 + from)], film(t, i / n, Math.round(9 * Math.sin(i * 0.8)))));
  const grooves = (n: number) => repeat(n, (i) => ring(6 + i * 3.8, "#fff", 0.7, 'opacity=".45"'));
  const open = (side: "left" | "right") => {
    const [x, y] = [HOLO[side] + HOLO.pupil[0], HOLO.y + HOLO.pupil[1]];
    return living(side, circle(HOLO[side], HOLO.y, HOLO.r, PURPLE), circle(x, y, 4.2, INK) + circle(x - 1.3, y - 1.4, 1.5, "#fff"));
  };
  return (
    defs(
      lids(HOLO), `<clipPath id="c"><path d="${inside}"/></clipPath>`, `<clipPath id="d"><path d="${blob((a) => small(a) - 2.2, 180)}"/></clipPath>`, '<clipPath id="o"><path d="M0 0H96V58L58 96H0Z"/></clipPath>',
      linear("f", ["#fff", m[2], m[1]]), radial("v", ["#fff", "#ffffff00"], [0.34, 0.28], 0.5), shadow("s", 1.5, 1.5, 0.5), shadow("t", 0.8, 1.4, 0.35),
    ) +
    group('filter="url(#s)"',
      group('clip-path="url(#o)"',
        path(large, "#fff") +
        group('clip-path="url(#c)"',
          part("under", colours(72, 0, 1)) + grooves(10) +
          // The shadow stays under it as it turns.
          group('filter="url(#t)"', part("over", path(blob(small, 180), "#fff") + group('clip-path="url(#d)"', part("colours", colours(60, 1.3, -1)) + grooves(8)))) +
          circle(48, 48, 42, "url(#v)", 'opacity=".4"')) +
        open("left") + (t === 1 ? part("shut", eye(59, 47, 10.5, { wink: true })) + hidden("opened", open("right")) : open("right"))) +
      path("M83 71Q66 66 70 84Q71 85 83 71Z", "url(#f)")) +
    (t === 2 ? sparkle(80, 15, 11) + sparkle(14, 78, 7) + sparkle(15, 17, 5, LILAC) : t === 1 ? sparkle(81, 15, 7) : "")
  );
};

/** Dazzled by its own colours: it `judge`s, winks, or squints at its nose before it jumps for joy. */
const DAZZLED: [Mood, Mood, Mood] = [
  { gaze: [[120, LEFT], [900, RIGHT], [1750, UP], [2250, "home"]], lids: [[60, 0.45], [1700, 0], ...blinks(2180)] },
  { gaze: [[380, LEFT], [950, RIGHT], [1500, "home"]], lids: blinks(900), hops: [1960], right: { lids: [[0, 1], [140, 0], ...blinks(900), [1820, 1]] } },
  { gaze: [[100, RIGHT], [1000, UP], [1500, "home"]], lids: blinks(920), pupil: [[100, 0.8], [1000, 1.35], [2200, 1]], hops: [1250, 1680], right: { gaze: [[100, LEFT], [1000, UP], [1500, "home"]] } },
];
export const holoScene = (tier: 0 | 1 | 2): Scene => ({
  ...mooded(HOLO, DAZZLED[tier], MOTIONS.rainbow.ms),
  ...unwinks(1820, MOTIONS.rainbow.ms, 140),
  // The colours run in one film, then in the other, and the small one turns by a whole number of its points.
  under: turns("48px 48px", 1),
  over: turns("48px 48px", [0, -0.25, -0.4][tier]!),
  colours: turns("48px 48px", -1),
});

/** The stub of a concert, kept in a drawer. */
export const ticket: Draw = (m, t) => {
  const paper = path("M7 24H62a4 4 0 0 0 8 0H89V43a5 5 0 0 0 0 10V72H70a4 4 0 0 0-8 0H7V53a5 5 0 0 0 0-10Z", "url(#p)");
  return (
    defs(linear("p", [m[3], m[2], m[1]]), linear("q", [m[4], m[2]]), shadow("s", 1.5, 1.5, 0.5), '<clipPath id="l"><path d="M0 0H66.1V96H0Z"/></clipPath><clipPath id="r"><path d="M66 0H96V96H66Z"/></clipPath>') +
    part("whole", group('transform="rotate(-18 48 48)" filter="url(#s)"',
      part("stub", group('clip-path="url(#r)"', paper) + repeat(t + 1, (i) => star(78, 48 + (i - t / 2) * 11.5, 5, m[0]))) +
      part("rest", group('clip-path="url(#l)"', paper) + path("M14 30H58V66H14Z", PLUM) +
        part("record", circle(36, 48, 14, "url(#q)") + repeat(3, (i) => `<circle cx="36" cy="48" r="${7 + i * 2.4}" fill="none" stroke="${m[1]}" stroke-width=".7"/>`) + circle(36, 48, 4.5, PURPLE) + circle(36, 48, 1.5, INK))) +
      stroke("M66 30V66", m[0], 1.6, 'stroke-dasharray="2.5 3"')))
  );
};
export const ticketScene: Scene = {
  // Torn at the door, then whole again. Smaller meanwhile, to have room.
  whole: { origin: "40px 50px", frames: "0%,12%,88%,100%{transform:none}32%,66%{transform:scale(.8)}" },
  stub: { origin: "68px 72px", frames: "0%,16%,100%{transform:none}12%{transform:rotate(-3deg)}34%,64%{transform:translate(7px,3px) rotate(20deg)}84%{transform:translate(-1px,0)}" },
  rest: { origin: "40px 48px", frames: "0%,16%,100%{transform:none}34%,64%{transform:translate(-3px,0) rotate(-4deg)}84%{transform:translate(1px,0)}" },
  record: turns("36px 48px", 2),
};

/** The rosette of a banknote: one line that never stops. */
export const rosette: Draw = (m, t) => {
  const k = [9, 13, 18][t]!;
  const turn = (r: number, depth: number, lobes: number, loops: number, phase = 0) =>
    `${line(times(60 * loops + 1, (i) => { const a = (i / 60) * TURN; return polar(r + depth * Math.sin((lobes + 0.5) * a + phase), a); }))}`;
  return (
    // Metal under the lines: from afar, they vanish, and it is what tells the three apart.
    defs(radial("b", [m[4], m[3], m[2], m[1]], [0.34, 0.26], 0.85), radial("p", [LILAC, PURPLE, PLUM], [0.4, 0.35], 0.7)) +
    circle(48, 48, 46, "url(#b)") + ring(45, m[1], 2) +
    part("outer", stroke(turn(36.5, 7, k, 2), m[0], 1) + stroke(turn(36.5, 7, k, 2, 1.1), m[4], 1)) +
    circle(48, 48, 27, "url(#p)") + ring(27, m[0], 1) +
    part("middle", stroke(turn(20.5, 5.5, k - 3, 2, 0.4), "#fff", 0.8, 'opacity=".75"') + stroke(turn(20.5, 5.5, k - 3, 2, 1.6), m[3], 0.8)) +
    circle(48, 48, 13.5, "url(#b)") +
    part("inner", stroke(turn(8.5, 4, 6, 2), m[0], 0.8)) +
    circle(48, 48, 3.5, PURPLE)
  );
};
export const rosetteScene: Scene = {
  outer: turns("48px 48px", 1),
  middle: turns("48px 48px", -1),
  inner: turns("48px 48px", 2),
};

/** A song around a record, as the analyser of a player shows it: one bar for each pitch, the lowest at the bottom, the same on both sides. */
const VOICES = [32, 40, 48] as const;
/** How far the longest one goes. Each bar is drawn whole, and its dash shows as much of it as it is loud. */
const LOUDEST = 20.5;
const bar = (length: number) => `${Math.max(0.5, Math.round(length * 10) / 10)} 99`;
const atRest = (i: number, t: 0 | 1 | 2) => {
  const a = (i / VOICES[t]) * TURN - Math.PI / 2;
  return Math.min(LOUDEST, 5 + 15 * Math.abs(Math.sin(a * 2.5 + t) * Math.cos(a * 1.5 + 0.6) * 0.75 + (grain(i, t) - 0.5) * 0.7));
};
export const wave: Draw = (m, t) => {
  const n = VOICES[t];
  const way = (i: number, far = LOUDEST) => { const a = (i / n) * TURN - Math.PI / 2; return line([polar(25, a), polar(25 + far, a)]); };
  return (
    repeat(n, (i) => {
      const a = (i / n) * TURN - Math.PI / 2;
      return stroke(way(i), t > 0 && i % (t === 1 ? 5 : 4) === 0 ? PURPLE : m[1 + Math.round(1.2 + 1.3 * Math.cos(a + 2.2))]!, 2.9, `id="bar${i}" stroke-linecap="round" stroke-dasharray="${bar(atRest(i, t))}"`);
    }) +
    // The highest each one went, which falls more slowly: only while it plays.
    hidden("peaks", repeat(n, (i) => stroke(way(i, LOUDEST + 3), m[4], 1.8, `id="peak${i}" stroke-linecap="round" stroke-dasharray="0 99"`))) +
    part("core",
      circle(48, 48, 20, m[2]) + part("spin", path("M48 48L34 34A20 20 0 0 1 62 34ZM48 48L62 62A20 20 0 0 1 34 62Z", m[3])) +
      ring(16, m[1], 0.8) + ring(12.5, m[1], 0.8) +
      circle(48, 48, 8, PURPLE) + circle(48, 48, 2.5, INK))
  );
};
/** In ms, the length of a beat. */
const BEAT = 470;
/** Where each note of the tune is, from the lowest pitch, 0, to the highest, 1: one for each half beat. */
const TUNES = [
  [0.42, 0.5, 0.46, 0.6, 0.55, 0.66, 0.5, 0.58],
  [0.62, 0.5, 0.56, 0.44, 0.5, 0.38, 0.58, 0.48],
  [0.36, 0.44, 0.52, 0.6, 0.68, 0.6, 0.52, 0.44],
] as const;
const near = (distance: number, wide: number) => Math.exp(-((distance / wide) ** 2));
/** What is left of a sound struck every `every` ms, `from` that moment on. */
const struck = (ms: number, every: number, lasts: number, from = 0) => (ms < from ? 0 : Math.exp(-((ms - from) % every) / lasts));
/** Changes slowly, both along the pitches and in time, as the sound of a song does. */
const texture = (pitch: number, ms: number, t: number) =>
  times(4, (k) => Math.sin(pitch * (4 + k * 2.3) + (ms / 1000) * (1.1 + k * 0.9) + grain(k, t) * TURN)).reduce((sum, wave) => sum + wave, 0) / 4;
/** How loud each pitch is, from 0 to 1: louder in the low ones, a drum, a snare every other beat, a cymbal on each half beat, and a tune. */
const loudness = (ms: number, pitch: number, t: 0 | 1 | 2) => {
  const half = Math.floor(ms / (BEAT / 2));
  const note = TUNES[t][half % TUNES[t].length]!;
  const snare = Math.floor(ms / BEAT) % 2 ? struck(ms, BEAT, 110) : 0;
  return Math.max(0, Math.min(1,
    (0.5 - 0.36 * pitch) * (0.5 + 0.5 * texture(pitch, ms, t)) ** 1.6 +
    struck(ms, BEAT, 150) * near(pitch, 0.26) * 0.75 +
    snare * near(pitch - 0.45, 0.26) * 0.45 +
    struck(ms, BEAT / 2, 60) * near(pitch - 0.92, 0.14) * 0.4 +
    struck(ms, BEAT / 2, 380) * near(pitch - note, 0.06) * 0.6));
};
const eased = (t: number) => { const part = Math.max(0, Math.min(1, t)); return part * part * (3 - 2 * part); };
/** How fast a bar and the highest point fall, in the part of their length each second, and how long that point stays. */
const [FALL, PEAK_FALL, PEAK_STAYS] = [1.5, 0.9, 260];
/** What the analyser shows of one pitch, every `step` ms: the bar jumps up at once and falls back slowly, as on a player. */
function analysed(pitch: number, ms: number, step: number, t: 0 | 1 | 2) {
  const [bars, peaks] = [[] as number[], [] as number[]];
  let [level, peak, since] = [0, 0, 0];
  for (let now = 0; now <= ms; now += step) {
    level = Math.max(loudness(now, pitch, t), level - (FALL * step) / 1000);
    if (level >= peak) [peak, since] = [level, now];
    else if (now - since > PEAK_STAYS) peak = Math.max(level, peak - (PEAK_FALL * step) / 1000);
    bars.push(level);
    peaks.push(peak);
  }
  return { bars, peaks };
}
const HEARD = 90;
export const waveScene = (tier: 0 | 1 | 2): Scene => {
  const { ms } = MOTIONS.listen;
  const n = VOICES[tier];
  const step = ms / HEARD;
  /** From what it is at rest to the analyser, and back at the end. */
  const playing = (at: number) => eased((at * ms) / 320) * (1 - eased((at * ms - (ms - 480)) / 480));
  const scene: Scene = {};
  for (let i = 0; i < n; i++) {
    const { bars, peaks } = analysed(Math.abs(1 - (2 * i) / n), ms, step, tier);
    const length = (level: number) => 1.5 + (LOUDEST - 2) * level;
    scene[`bar${i}`] = morph(HEARD, (at) => bar(atRest(i, tier) + (length(bars[Math.round(at * HEARD)]!) - atRest(i, tier)) * playing(at)), "stroke-dasharray");
    scene[`peak${i}`] = morph(HEARD, (at) => `0 ${(length(peaks[Math.round(at * HEARD)]!) + 2.2).toFixed(1)} 0 99`, "stroke-dasharray");
  }
  return {
    ...scene,
    peaks: { frames: "0%{opacity:0}9%,86%{opacity:.9}97%,100%{opacity:0}" },
    core: follow(HEARD, (at) => `scale(${(1 + 0.045 * struck(at * ms, BEAT, 120) * playing(at)).toFixed(3)})`, "48px 48px"),
    spin: turns("48px 48px", 2),
  };
};

/** A world whose rings are grooves. */
export const saturn: Draw = (m, t) => {
  const half = (sweep: 0 | 1) =>
    repeat(5, (i) => stroke(`M${5 + i * 3.6} 48A${43 - i * 3.6} ${12 - i} 0 0 ${sweep} ${91 - i * 3.6} 48`, [PLUM, PURPLE, LILAC, PURPLE, PLUM][i]!, i === 1 || i === 3 ? 3 : 1.7));
  /** Drawn twice, in front of the world and behind it: only one of the two is seen at a time. */
  const moons = (where: string, as: typeof part) =>
    (t > 0 ? as(`first${where}`, circle(80, 18, 5, m[2]) + circle(78.5, 16.5, 2, m[4])) : "") + (t === 2 ? as(`second${where}`, circle(16, 78, 3.5, LILAC)) : "");
  const rider = circle(48, 48, 5, m[3], `stroke="${INK}" stroke-width="1"`) + circle(46.5, 46.5, 1.8, "#fff");
  return (
    defs(radial("b", [m[4], m[3], m[2], m[1], m[0]], [0.32, 0.28], 0.8), '<clipPath id="c"><circle cx="48" cy="48" r="25"/></clipPath>') +
    moons("Behind", hidden) +
    group('transform="rotate(-20 48 48)"',
      half(1) + hidden("behind", rider) + circle(48, 48, 25, "url(#b)") +
      group('clip-path="url(#c)"', repeat(4, (i) => `<ellipse cx="48" cy="${32 + i * 10}" rx="30" ry="${[3, 2, 4, 3][i]}" fill="${i % 2 ? m[4] : m[0]}" opacity=".22"/>`)) +
      half(0) + hidden("before", rider)) +
    moons("Before", part) + (t === 2 ? sparkle(17, 18, 9) : "")
  );
};
/**
 * Around the world, `n` times, from a moment of the turn on. `at` gives the place for an angle, from where the moon was drawn.
 * It passes in front during the first half of each turn.
 */
const orbit = (isBefore: boolean, n: number, at: (angle: number) => readonly [number, number], isThere = true) => {
  const steps = 60;
  const frames = times(steps + 1, (i) => {
    const angle = (i / steps) * n * TURN;
    const [x, y] = at(angle);
    const isEnd = i === 0 || i === steps;
    const isSeen = isEnd ? isThere && isBefore : Math.sin(angle) >= -0.001 === isBefore;
    return `${Math.round((i / steps) * 1000) / 10}%{opacity:${isSeen ? 1 : 0};transform:translate(${Math.round(x * 10) / 10}px,${Math.round(y * 10) / 10}px);animation-timing-function:linear}`;
  });
  return { frames: frames.join("") };
};
const onTheRings = (a: number) => polar(1, a, 0, 0).map((c, i) => c * [36, 10][i]!) as [number, number];
/** The two moons share a tilted orbit, one opposite the other. */
const far = (way: 1 | -1) => (a: number) => [way * (32 * (Math.cos(a) - 1) + 10 * Math.sin(a)), way * (-30 * (Math.cos(a) - 1) + 11 * Math.sin(a))] as const;
export const saturnScene: Scene = {
  before: orbit(true, 2, onTheRings, false),
  behind: orbit(false, 2, onTheRings, false),
  firstBefore: orbit(true, 1, far(1)),
  firstBehind: orbit(false, 1, far(1)),
  secondBefore: orbit(true, 1, far(-1)),
  secondBehind: orbit(false, 1, far(-1)),
};

/** The moon passes in front of the sun: a crescent, a ring, then the crown of light. */
export const eclipse: Draw = (m, t) => {
  const rays = [0, 24, 36][t]!;
  return (
    defs(radial("h", [[m[2], 0.55], [`${m[1]}66`, 0.72], [`${m[1]}00`, 1]], [0.5, 0.5], 0.5), linear("l", [m[4], m[2], m[1]]), radial("n", [NIGHT, INK], [0.6, 0.65], 0.7), radial("s", [m[4], m[3], m[2], m[1]], [0.4, 0.36], 0.75), linear("p", [LILAC, PURPLE, PLUM]), '<clipPath id="c"><circle cx="48" cy="48" r="46"/></clipPath>') +
    circle(48, 48, 48, "url(#h)", `opacity="${[0.45, 0.8, 0.9][t]}"`) +
    part("crown", repeat(rays, (i) => {
      const a = (i / rays) * TURN;
      const far = (t === 2 ? 37 : 33) + 10 * grain(i, 7);
      return polygon([polar(27, a - 0.07), polar(far, a), polar(27, a + 0.07)], i % 3 ? m[3] : t === 2 ? LILAC : m[4], 'opacity=".9"');
    })) +
    // The sun is a record, which only shows while the moon is away.
    circle(48, 48, 29, "url(#l)") + circle(48, 48, 27.5, "url(#s)") +
    repeat(7, (i) => ring(11.5 + i * 2.4, m[0], 0.7, 'opacity=".4"')) +
    part("beams", path("M48 48L35 23.5A27.7 27.7 0 0 1 53 20.7ZM48 48L61 72.5A27.7 27.7 0 0 1 43 75.3Z", "#fff", 'opacity=".5"')) +
    circle(48, 48, 9, "url(#p)") + circle(48, 48, 2.4, INK) +
    // Never seen outside the light of the sun: the sky has no edge.
    group('clip-path="url(#c)"', part("moon", t === 0 ? circle(57, 42, 25.5, "url(#n)") : circle(48, 48, 26, "url(#n)"))) +
    (t === 0 ? circle(79, 24, 1.4, m[4]) + circle(70, 78, 1.1, LILAC) + circle(86, 60, 1, m[3]) : "") +
    (t === 2 ? part("flash", circle(67, 29, 5, "#fff") + sparkle(67, 29, 19)) : "")
  );
};
export const eclipseScene: Scene = {
  // It leaves on one side, the day comes back, then it returns from the other and covers the sun again.
  moon: { frames: "0%,4%,90%,100%{transform:none}40%{transform:translate(-80px,26px);animation-timing-function:step-end}41%{transform:translate(80px,-26px)}" },
  crown: { origin: "48px 48px", frames: "0%,100%{opacity:1;transform:none}22%,66%{opacity:.15;transform:scale(.8)}90%{opacity:1;transform:scale(1.14) rotate(8deg)}" },
  beams: turns("48px 48px", 2),
  flash: { origin: "67px 29px", frames: "0%,100%{opacity:1;transform:none}10%,84%{opacity:0;transform:scale(0)}91%{opacity:1;transform:scale(1.5) rotate(30deg)}" },
};

/** Someone lives in the trophy. */
export const cup: Draw = (m, t) => {
  const y = [31, 25, 20][t]!;
  return (
    defs(linear("b", [m[1], m[3], m[4], m[2], m[1]], [1, 0]), linear("h", [m[3], m[1]]), linear("p", [LILAC, PURPLE, PLUM], [1, 0]), '<clipPath id="c"><path d="M0-30H96V36H75Q48 46 21 36H0Z"/></clipPath>') +
    stroke("M24 40H11Q10 61 34 62M72 40H85Q86 61 62 62", "url(#h)", 5, 'stroke-linecap="round"') +
    `<ellipse cx="48" cy="36" rx="27" ry="5" fill="${m[0]}"/>` +
    group('clip-path="url(#c)"', part(`tenant${t}`, eye(35, y, 12.5, { gaze: t === 0 ? [0.2, 0.15] : [0.36, -0.12] }) + eye(61, y, 12.5, { gaze: t === 0 ? [0.2, 0.15] : [0.36, -0.12], wink: t === 1 }))) +
    path("M21 36Q48 46 75 36Q75 66 53 69V77H43V69Q21 66 21 36Z", "url(#b)") + stroke("M21 36Q48 46 75 36", m[4], 1.6) +
    path("M36 76H60L63 82H33Z", m[2]) + path("M29 82H67V92H29Z", "url(#p)") +
    (t === 2 ? sparkle(84, 18, 9) + sparkle(12, 24, 6, LILAC) : "")
  );
};
/** Down into the cup, a look over the edge, then out at once. */
const hides = (deep: number) => ({
  frames: `0%,8%,100%{transform:none}4%{transform:translateY(-3px)}20%,30%{transform:translateY(${deep}px)}40%,70%{transform:translateY(${deep - 21}px)}78%{transform:translateY(${deep - 16}px)}88%{transform:translateY(-7px)}`,
});
export const cupScene: Scene = {
  tenant0: hides(27),
  tenant1: hides(33),
  tenant2: hides(38),
  pupil: { frames: "0%,28%,86%,100%{transform:none}40%,50%{transform:translate(-8px,1px)}58%,68%{transform:translate(1px,1px)}" },
};

/** The eyes of the logo, polished in metal: its reflections and its white comma, and fine grooves as on a record. As in
 * `docs/brand/mascot.md`, everything is a part of the radius. */
const LOOK: Pair = { left: 24.5, right: 71.5, y: 48, r: 22, pupil: [7.9, -2.6] };
export const look: Draw = (m, t) => {
  const r = LOOK.r;
  const reflections = (cx: number) =>
    group(`transform="translate(${cx} ${LOOK.y}) rotate(-7.52) scale(${r})" opacity=".75"`, path("M-1 0A1 1 0 0 0 1 0A1 .739 0 0 1-1 0Z", m[1]) + path("M-1 0A1 1 0 0 0 1 0A1 .901 0 0 1-1 0Z", m[0]));
  const comma = (cx: number) =>
    group(`transform="translate(${cx} ${LOOK.y}) scale(${r})"`, '<path d="M-.81-.2175A.8375.8375 0 0 1-.3-.7825" fill="none" stroke="#fff" stroke-width=".085" stroke-linecap="round"/>' + circle(-0.115, -0.83, 0.0425, "#fff"));
  const open = (side: "left" | "right") => {
    const cx = LOOK[side];
    const [x, y] = [cx + LOOK.pupil[0], LOOK.y + LOOK.pupil[1]];
    return (
      living(
        side,
        circle(cx, LOOK.y, r, "url(#b)") + repeat(5, (i) => circle(cx, LOOK.y, 9.5 + i * 2.4, "none", `stroke="${m[0]}" stroke-width=".35" opacity=".28"`)) + reflections(cx) + comma(cx),
        circle(x, y, 0.33 * r, INK) + (t === 2 ? sparkle(x - 0.08 * r, y - 0.09 * r, 0.2 * r) : circle(x - 0.1 * r, y - 0.1 * r, 0.1 * r, "#fff")) + circle(x + 0.12 * r, y + 0.12 * r, 0.04 * r, "#fff", 'opacity=".75"'),
      )
    );
  };
  return (
    defs(radial("b", [m[4], m[3], m[2], m[2], m[1]], [0.34, 0.28], 0.9), lids(LOOK)) +
    open("left") +
    open("right") +
    (t === 2 ? part("stars", sparkle(48, 14, 10, LILAC) + sparkle(14, 82, 7, LILAC) + sparkle(84, 80, 5)) : "")
  );
};
/** After the moods of the mascot: `around`, `wink`, then `roll` and `delight`. */
const LOOKS: [Mood, Mood, Mood] = [
  { gaze: [[80, LEFT], [780, RIGHT], [1450, UP], [2000, DOWN], [2500, "home"]], lids: blinks(740, 1960) },
  { gaze: [[420, LEFT], [1080, RIGHT], [1700, "home"]], lids: blinks(500), hops: [2200], right: { lids: [...blinks(500), [1500, 1], [1950, 0]] } },
  { gaze: [[80, LEFT], ...roll(350, 1000), [1450, "home"]], pupil: [[1500, 1.3], [2500, 1]], hops: [1750, 2180] },
];
export const lookScene = (tier: 0 | 1 | 2): Scene => ({
  ...mooded(LOOK, LOOKS[tier], MOTIONS.stare.ms),
  stars: { origin: "48px 48px", frames: "0%,100%{opacity:1;transform:none}6%,56%{opacity:0;transform:scale(.4)}68%{opacity:1;transform:scale(1.1) rotate(7deg)}80%{opacity:1;transform:scale(.98)}" },
});

/** Circles, quarters and squares, as in Dessau. */
export const bauhaus: Draw = (m, t) => {
  const cream = "#fff4e2";
  const tile = (x: number, y: number, turn: number, ground: string, shape: string) =>
    group(`transform="translate(${x} ${y}) rotate(${turn * 90} 20 20)" clip-path="url(#t)"`, path("M0 0H40V40H0Z", ground) + part(`tile${x > 8 ? 1 : 0}${y > 8 ? 1 : 0}`, shape));
  const quarter = (c: string, d: string) => path("M0 0H40A40 40 0 0 1 0 40Z", c) + path("M0 0H22A22 22 0 0 1 0 22Z", d);
  const discs = (c: string, d: string) => circle(20, 20, 16, c) + circle(20, 20, 6, d);
  const halves = (c: string) => path("M0 0H40A20 20 0 0 1 0 0ZM0 20H40A20 20 0 0 1 0 20Z", c);
  const bars = (c: string, d: string) => path("M0 0L40 40H0Z", c) + path("M20 0H40V20Z", d);
  const tiles = [
    [tile(8, 8, 0, NIGHT, quarter(m[2], PURPLE)), tile(48, 8, 0, m[3], discs(NIGHT, m[2])), tile(8, 48, 0, PURPLE, halves(cream)), tile(48, 48, 2, cream, quarter(m[1], NIGHT))],
    [tile(8, 8, 0, m[2], discs(PURPLE, cream)), tile(48, 8, 1, NIGHT, quarter(m[3], m[1])), tile(8, 48, 3, cream, quarter(PURPLE, NIGHT)), tile(48, 48, 0, m[1], bars(m[4], PURPLE))],
    [tile(8, 8, 2, PURPLE, quarter(m[3], NIGHT)), tile(48, 8, 3, NIGHT, quarter(m[2], cream)), tile(8, 48, 1, m[1], quarter(cream, PURPLE)), tile(48, 48, 0, m[3], quarter(PLUM, m[2]))],
  ][t]!;
  return defs('<clipPath id="c"><rect x="8" y="8" width="80" height="80" rx="9"/></clipPath><clipPath id="t"><path d="M0 0H40V40H0Z"/></clipPath>') + group('clip-path="url(#c)"', tiles.join(""));
};
const quarters = (after: number) => ({
  origin: "20px 20px",
  frames: `0%,${after * 5}%{transform:none}${times(4, (i) => `${10 + after * 5 + i * 20}%,${(i < 3 ? 20 : 25) + after * 5 + i * 20 - (i < 3 ? 0 : after * 5)}%{transform:rotate(${(i + 1) * 90}deg)}`).join("")}`,
});
export const bauhausScene: Scene = {
  // Each square turns when its time comes, by quarters.
  tile00: quarters(0),
  tile10: quarters(1),
  tile11: quarters(2),
  tile01: quarters(3),
};

/** It starts with gold, and goes on until the morning. */
const BALL = { cy: 53, r: 38, rows: 11 };
const discoTiles = (tile: (corners: Parameters<typeof polygon>[0], i: number, j: number, x: number, y: number) => string) =>
  times(BALL.rows, (j) => {
    const { cy, r, rows } = BALL;
    const [a, b] = [(j / rows) * Math.PI, ((j + 1) / rows) * Math.PI];
    const [y1, y2, w1, w2] = [cy - r * Math.cos(a), cy - r * Math.cos(b), r * Math.sin(a), r * Math.sin(b)];
    const n = Math.max(3, Math.round(12 * Math.sin((a + b) / 2)));
    return times(n, (i) => {
      const [u, v] = [-Math.cos((i / n) * Math.PI), -Math.cos(((i + 1) / n) * Math.PI)];
      return tile([[48 + u * w1, y1], [48 + v * w1, y1], [48 + v * w2, y2], [48 + u * w2, y2]], i, j, (u + v) / 2, ((y1 + y2) / 2 - cy) / r);
    });
  }).flat();
export const discoLights = () => discoTiles((corners) => polygon(corners, "#fff"));
export const disco: Draw = (m, t) => {
  const { cy, r } = BALL;
  const tiles = discoTiles((corners, i, j, x, y) => {
    const lit = 3.9 - 2.3 * Math.hypot(x + 0.4, y + 0.4) + (grain(i + 1, j + 1) - 0.5) * 2.4;
    const pink = grain(i + 5, j + 9) > [0.94, 0.88, 0.8][t]!;
    return polygon(corners, pink ? (lit > 2 ? LILAC : PURPLE) : m[Math.max(0, Math.min(4, Math.round(lit)))]!, `stroke="${m[0]}" stroke-width=".9"`);
  });
  return stroke("M48 0V14", LILAC, 2.5) + path("M43 11H53V17H43Z", PURPLE) + circle(48, cy, r + 0.5, m[0]) + tiles.join("") + sparkle(32, 37, 13) + (t > 0 ? sparkle(80, 22, 9, LILAC) : "") + (t === 2 ? sparkle(14, 80, 8) + sparkle(86, 78, 6) : "");
};

/** Ready to play. */
export const turntable: Draw = (m, t) => (
  defs(linear("b", ["#b06a3a", "#7d4322", "#4e2712"]), linear("a", [m[4], m[1]]), linear("d", [m[4], m[2], m[3], m[1]])) +
  '<rect x="4" y="10" width="88" height="76" rx="12" fill="url(#b)" stroke="#c98350"/>' +
  // The grain of the walnut.
  repeat(7, (i) => stroke(`M5 ${19 + i * 9.4}Q30 ${15 + i * 9.4 + 3 * grain(i, 1)} 52 ${20 + i * 9.4}T91 ${18 + i * 9.4}`, "#3d1d0c", 1, 'opacity=".45"')) +
  '<rect x="4" y="80" width="88" height="6" rx="3" fill="#0004"/>' +
  circle(40, 48, 32, INK) + circle(40, 48, 29.5, "url(#d)") +
  part("spin", path("M40 48L30 20.3A29.5 29.5 0 0 1 50 20.3ZM40 48L50 75.7A29.5 29.5 0 0 1 30 75.7Z", m[4], 'opacity=".6"')) +
  repeat(5, (i) => `<circle cx="40" cy="48" r="${26 - i * 3}" fill="none" stroke="${m[0]}" stroke-width=".8" opacity=".45"/>`) +
  circle(40, 48, 10, PURPLE) + part("label", path("M40 40.5A7.5 7.5 0 0 1 47.5 48", "none", `stroke="${LILAC}" stroke-width="2" stroke-linecap="round"`)) + circle(40, 48, 2.5, INK) +
  hidden("tune0", group('transform="translate(14 22) scale(.36)"', note("#fff"))) + hidden("tune1", group('transform="translate(34 26) scale(.3)"', note(m[4]))) +
  circle(81, 23, 7, INK) + part("arm", stroke("M81 23V50L62 63", "url(#a)", 3.6, 'stroke-linecap="round" stroke-linejoin="round"') + path("M66 56L70 62L60 69L56 63Z", m[4])) + circle(81, 23, 3.5, m[3]) +
  repeat(t + 1, (i) => circle(82 - i * 8, 76, 2.6, m[3]))
);
export const turntableScene: Scene = {
  // The needle leaves, comes back down on the record, which turns.
  arm: { origin: "81px 23px", frames: "0%,100%{transform:none}10%,16%{transform:rotate(-24deg)}26%{transform:rotate(2deg)}30%{transform:none}50%{transform:rotate(1.5deg)}70%{transform:rotate(-.5deg)}" },
  spin: turns("40px 48px", 4, 0.24),
  label: turns("40px 48px", 4, 0.24),
  tune0: rise("-6px", "-16px", 0.34, 0.74),
  tune1: rise("8px", "-18px", 0.52, 0.94),
};

/** Petal after petal. */
export const dahlia: Draw = (m, t) => {
  const n = [10, 12, 16][t]!;
  const petal = (r: number, wide: number) => `M48 48C${48 - wide} ${48 - r * 0.45} ${48 - wide} ${48 - r * 0.85} 48 ${48 - r}C${48 + wide} ${48 - r * 0.85} ${48 + wide} ${48 - r * 0.45} 48 48Z`;
  const row = (id: string, r: number, wide: number, shift: number) =>
    part(`row${id}`, repeat(n, (i) => path(petal(r, wide), `url(#${id})`, `stroke="${m[0]}" stroke-width=".7" stroke-opacity=".5" transform="rotate(${((i + shift) * 360) / n} 48 48)"`)));
  const w = 130 / n;
  return (
    defs(linear("x", [m[2], m[1], m[0]], [0, 1]), linear("y", [m[3], m[2], m[1]], [0, 1]), linear("z", [m[4], m[3], m[1]], [0, 1]), linear("v", [LILAC, PURPLE, PLUM], [0, 1])) +
    row("x", 46, w, 0) + row("y", 38, w * 0.9, 0.5) + row("z", 29, w * 0.8, 0) + row("v", 19, w * 0.65, 0.5) + circle(48, 48, 4.5, m[4])
  );
};
const opens = (at: number, turned: number) => ({
  origin: "48px 48px",
  frames: `0%,100%{transform:none}22%,${at * 100 - 4}%{transform:scale(.66) rotate(${turned}deg)}${at * 100 + 18}%{transform:scale(1.07) rotate(${-turned / 10}deg)}`,
});
export const dahliaScene: Scene = {
  // It closes, then opens row after row, from the heart.
  rowv: opens(0.3, 40),
  rowz: opens(0.42, -40),
  rowy: opens(0.54, 40),
  rowx: opens(0.66, -40),
};

/** The middle of a card, where its picture is. */
const [CARD_X, CARD_Y] = [48, 46];
/** The same for each card: its paper, its frame, and under the picture. */
const card = (m: Ramp, picture: string, dots: number, ground = "url(#n)", more = "") => {
  const thin = `fill="none" stroke="${m[2]}"`;
  return (
    `<rect x="17" y="3" width="62" height="90" rx="7" fill="url(#b)" ${more}/><rect x="20" y="6" width="56" height="84" rx="4.5" fill="${ground}"/><rect x="23" y="9" width="50" height="78" rx="2.5" ${thin} stroke-width="1"/>` +
    picture +
    `<path d="M27 79Q34 73 41 79T55 79T69 79" ${thin} stroke-width="1.8"/>` + repeat(dots, (i) => circle(48 + (i - (dots - 1) / 2) * 6, 15, 1.6, m[3]))
  );
};
/** Three cards: the sun, the moon and the star. */
export const tarot: Draw = (m, t) =>
  defs(linear("b", [m[4], m[2], m[1]]), linear("n", [PLUM, NIGHT, INK], [0.2, 1]), shadow("s", 1.5, 1.5, 0.5)) +
  card(m, [
    repeat(16, (i) => polygon([polar(14, (i / 16) * TURN - 0.13, 48, 46), polar(i % 2 ? 20 : 25, (i / 16) * TURN, 48, 46), polar(14, (i / 16) * TURN + 0.13, 48, 46)], i % 2 ? LILAC : m[2])) + circle(48, 46, 12.5, "url(#b)"),
    path("M56 24A23 23 0 1 0 69 57A19 19 0 0 1 56 24Z", "url(#b)") + star(64, 41, 5.5, LILAC, 4, 0.35) + circle(60, 28, 1.3, m[4]),
    star(48, 46, 25, "url(#b)", 8, 0.42) + star(48, 46, 13, PURPLE, 8, 0.42) + circle(48, 46, 3, "#fff") + sparkle(29, 26, 5, LILAC) + sparkle(67, 26, 5, LILAC),
  ][t]!, t + 1, undefined, 'filter="url(#s)"');

const HEART = "M0 8C-9 1-9-6-4-7C-1.5-7.4 0-5 0-5S1.5-7.4 4-7C9-6 9 1 0 8Z";
/** The other cards of the pack, each with what moves in it while it is seen. */
const PACK: { picture: (m: Ramp) => string; scene: Scene; ground?: string }[] = [
  {
    // The wheel of fortune is a record.
    picture: (m) =>
      part("wheel", circle(48, 46, 21, INK, `stroke="${m[2]}" stroke-width="3"`) + repeat(3, (i) => `<circle cx="48" cy="46" r="${11.5 + i * 3}" fill="none" stroke="${m[1]}" stroke-width=".8"/>`) +
        repeat(8, (i) => stroke(line([polar(8, (i / 8) * TURN, CARD_X, CARD_Y), polar(21, (i / 8) * TURN, CARD_X, CARD_Y)]), m[2], 1.4) + circle(...polar(21, (i / 8) * TURN, CARD_X, CARD_Y), 3, i ? m[3] : PURPLE)) + circle(48, 46, 8, "url(#b)") + circle(48, 46, 2, INK)),
    scene: { wheel: { origin: "48px 46px", frames: "0%,12%{transform:none}84%,100%{transform:rotate(765deg)}" } },
  },
  {
    // The lovers only have eyes for each other.
    picture: () => part("one", eye(36.5, 52, 11, { gaze: [0.45, -0.1] })) + part("two", eye(59.5, 52, 11, { fill: LILAC, gaze: [-0.45, -0.1] })) + group('transform="translate(48 29)"', part("beats", path(HEART, "#ff7fc8"))),
    scene: { one: move("36px 63px", "none", "rotate(-6deg)", "translate(1.5px,0) rotate(7deg)", "translate(1.5px,0) rotate(7deg)"), two: move("60px 63px", "none", "rotate(6deg)", "translate(-1.5px,0) rotate(-7deg)", "translate(-1.5px,0) rotate(-7deg)"), beats: move("0px 0px", "none", "scale(1.35)", "none", "scale(1.35)", "none", "scale(1.35)", "none", "scale(1.35)") },
  },
  {
    // The tower loses its crown to the lightning.
    picture: (m) =>
      path("M38 40H58L61 73H35Z", "url(#b)") + path("M44 47h3v7h-3ZM51 56h3v7h-3Z", INK) + part("top", path("M35 40V30h5v4h5v-4h6v4h5v-4h5V40Z", m[3], `stroke="${INK}" stroke-width=".8"`)) +
      hidden("bolt", path("M66 12L50 30H57L46 46L68 27H60L70 12Z", LILAC, 'stroke="#fff" stroke-width="1"')),
    scene: { bolt: { frames: "0%,26%,31%,35%{opacity:0}27%,30%,32%,34%{opacity:1}100%{opacity:0}" }, top: { origin: "48px 40px", frames: "0%,31%{transform:none}46%{transform:translate(-9px,-9px) rotate(-38deg)}64%,100%{transform:translate(-17px,34px) rotate(-150deg)}" } },
  },
  {
    // Justice weighs two records.
    picture: (m) => {
      const pan = (x: number) => stroke(`M${x} 32L${x - 8} 50M${x} 32L${x + 8} 50`, m[2], 1) + circle(x, 47, 6, INK, `stroke="${m[3]}" stroke-width="1.4"`) + circle(x, 47, 2, PURPLE) + path(`M${x - 9.5} 50H${x + 9.5}Q${x} 59 ${x - 9.5} 50Z`, "url(#b)");
      return stroke("M48 24V68M39 69H57", m[2], 3, 'stroke-linecap="round"') + part("beam", stroke("M33 32H63", m[3], 2.6, 'stroke-linecap="round"') + part("pan0", pan(34)) + part("pan1", pan(62))) + circle(48, 27, 4.5, "url(#b)");
    },
    scene: { beam: move("48px 32px", "none", "rotate(15deg)", "rotate(-13deg)", "rotate(9deg)", "rotate(-5deg)", "rotate(2deg)"), pan0: move("34px 32px", "none", "rotate(-15deg)", "rotate(13deg)", "rotate(-9deg)", "rotate(5deg)", "rotate(-2deg)"), pan1: move("62px 32px", "none", "rotate(-15deg)", "rotate(13deg)", "rotate(-9deg)", "rotate(5deg)", "rotate(-2deg)") },
  },
  {
    // The hermit only left his lamp.
    picture: (m) =>
      part("glow", circle(48, 48, 24, LILAC, 'opacity=".22"') + circle(48, 48, 17, LILAC, 'opacity=".25"')) +
      part("lamp", stroke("M42 31A6 6 0 0 1 54 31", m[2], 2) + path("M38 37L48 29L58 37Z", "url(#b)") + path("M39 38H57L55 61H41Z", INK, `stroke="${m[2]}" stroke-width="2"`) + path("M37 61H59V66H37Z", "url(#b)") + part("light", star(48, 49.5, 8.5, "#fff", 6, 0.4))),
    scene: { glow: move("48px 48px", "scale(.7)", "scale(1.15)", "scale(.85)", "scale(1.2)", "scale(.9)", "scale(1.1)"), lamp: move("48px 25px", "none", "rotate(9deg)", "rotate(-8deg)", "rotate(6deg)", "rotate(-3deg)"), light: { origin: "48px 49.5px", frames: "to{transform:rotate(240deg)}" } },
  },
];
/** The fool, who almost never shows: the eyes of the app under his hat, on every colour. */
const FOOL: (typeof PACK)[number] = {
  ground: "#ff9ad5",
  picture: () =>
    group('clip-path="url(#k)"', part("rays", repeat(24, (i) => polygon([[48, 50], polar(70, (i / 24) * TURN, 48, 50), polar(70, ((i + 1) / 24) * TURN + 0.01, 48, 50)], `hsl(${i * 30} 95% ${i % 2 ? 72 : 80}%)`)))) +
    part("hat", path("M30 43C24 30 27 22 22 17C33 15 39 24 41 31C43 22 45 17 48 12C51 17 53 22 55 31C57 24 63 15 74 17C69 22 72 30 66 43Q48 36 30 43Z", PURPLE, `stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"`) + path("M41 31C43 22 45 17 48 12C51 17 53 22 55 31L53 39.4Q48 39 43 39.4Z", "#ffe07a") + [[22, 17], [48, 12], [74, 17]].map(([x, y]) => circle(x!, y!, 3.2, "#fffbe0", `stroke="${INK}" stroke-width="1"`)).join("")) +
    eye(37, 54, 11.5, { fill: INK }) + eye(37, 54, 10.5) + part("winks", stroke("M50.5 56Q59 46 67.5 56", INK, 5, 'stroke-linecap="round"')) + sparkle(29, 72, 5) + sparkle(68, 71, 6),
  scene: { rays: { origin: "48px 50px", frames: "to{transform:rotate(180deg)}" }, hat: move("48px 42px", "none", "rotate(-8deg)", "rotate(8deg)", "rotate(-8deg)", "rotate(8deg)", "rotate(-4deg)"), winks: move("59px 53px", "none", "scaleY(1.5)", "none", "scaleY(1.5)", "none") },
};
/** When the card is seen from the side, as `reveal` turns it: what it shows changes there. */
const EDGES = [4, 11, 86, 93] as const;
const seen = (...spans: (readonly [number, number])[]) => ({
  frames: `0%{opacity:0;animation-timing-function:step-end}${spans.map(([from, to]) => `${from}%{opacity:1;animation-timing-function:step-end}${to}%{opacity:0;animation-timing-function:step-end}`).join("")}100%{opacity:0}`,
});
const drawnCard = ({ picture, scene, ground }: (typeof PACK)[number]) => ({
  front: (m: Ramp) =>
    defs('<clipPath id="k"><rect x="23.5" y="9.5" width="49" height="77" rx="2"/></clipPath>') +
    hidden("drawn", card(m, picture(m), 0, ground)) +
    hidden("back", card(m, "", 0, PLUM) + group('clip-path="url(#k)"', path("M23 9H73V87H23Z", NIGHT) + repeat(7, (i) => `<circle cx="48" cy="48" r="${8 + i * 7}" fill="none" stroke="${m[2]}" stroke-width="1.1" opacity=".6"/>`)) + circle(48, 48, 8, "url(#b)") + circle(48, 48, 2.5, INK)),
  scene: { ...scene, drawn: seen([EDGES[1], EDGES[3]]), back: seen([EDGES[0], EDGES[1]], [EDGES[2], EDGES[3]]) } as Scene,
});
export const tarotPack = PACK.map(drawnCard);
export const tarotFool = drawnCard(FOOL);
