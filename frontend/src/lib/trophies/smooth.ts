/** The trophies drawn with curves. Each one has its own technique: glass, neon, ink, liquid metal. */
import {
  blob, circle, defs, type Draw, eye, grain, group, hidden, INK, LILAC, line, linear, NIGHT, note, part, path, PLUM, polar, polygon, PURPLE, radial, type Ramp, repeat, ring, shadow, sparkle, star, stroke, times, TURN,
} from "@/lib/trophies/draw";
import { blinks, DOWN, LEFT, lids, living, type Mood, mooded, type Pair, RIGHT, roll, unwinks, UP } from "@/lib/trophies/eyes";
import { MOTIONS } from "@/lib/trophies/motions";
import { move, rise, turns, type Scene } from "@/lib/trophies/scene";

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
/** A holographic sticker, one corner already lifted. */
export const holo: Draw = (m, t) => {
  const shape = [() => 42, (a: number) => 40 + 3 * Math.cos(8 * a), (a: number) => 39 + 4.5 * Math.cos(5 * a + Math.PI / 2)][t]!;
  const [from, span, light, sat] = [[18, 62, 68, 96], [190, 120, 84, 46], [0, 360, 76, 92]][t]!;
  const wedge = TURN / 60;
  const hue = (i: number) => from! + span! * (0.5 + 0.5 * Math.sin((i / 60) * TURN * 2 + 0.6));
  const outer = blob(shape);
  const open = (side: "left" | "right") => {
    const [x, y] = [HOLO[side] + HOLO.pupil[0], HOLO.y + HOLO.pupil[1]];
    return living(side, circle(HOLO[side], HOLO.y, HOLO.r, PURPLE), circle(x, y, 4.2, INK) + circle(x - 1.3, y - 1.4, 1.5, "#fff"));
  };
  return (
    defs(lids(HOLO), `<clipPath id="c"><path d="${blob((a) => shape(a) - 4.5)}"/></clipPath>`, `<clipPath id="o"><path d="M0 0H96V58L58 96H0Z"/></clipPath>`, linear("f", ["#fff", m[2], m[1]]), shadow("s", 1.5, 1.5, 0.5)) +
    group('filter="url(#s)"',
      group('clip-path="url(#o)"',
        path(outer, "#fff") +
        group('clip-path="url(#c)"',
          repeat(60, (i) => polygon([[48, 48], polar(60, i * wedge - 0.02), polar(60, (i + 1) * wedge + 0.02)], `hsl(${Math.round(t === 2 ? (i * 12) % 360 : hue(i))} ${sat}% ${light! + Math.round(9 * Math.sin(i * 0.8))}%)`)) +
          repeat(7, (i) => ring(6 + i * 6, "#fff", 0.7, 'opacity=".45"'))) +
        open("left") + (t === 1 ? part("shut", eye(59, 47, 10.5, { wink: true })) + hidden("opened", open("right")) : open("right"))) +
      path("M83 71Q66 66 70 84Q71 85 83 71Z", "url(#f)"))
  );
};

/** Dazzled by its own colours: it `judge`s, winks, or squints at its nose before it jumps for joy. */
const DAZZLED: [Mood, Mood, Mood] = [
  { gaze: [[120, LEFT], [900, RIGHT], [1750, UP], [2250, "home"]], lids: [[60, 0.45], [1700, 0], ...blinks(2180)] },
  { gaze: [[380, LEFT], [950, RIGHT], [1500, "home"]], lids: blinks(900), hops: [1960], right: { lids: [[0, 1], [140, 0], ...blinks(900), [1820, 1]] } },
  { gaze: [[100, RIGHT], [1000, UP], [1500, "home"]], lids: blinks(920), pupil: [[100, 0.8], [1000, 1.35], [2200, 1]], hops: [1250, 1680], right: { gaze: [[100, LEFT], [1000, UP], [1500, "home"]] } },
];
export const holoScene = (tier: 0 | 1 | 2): Scene => ({ ...mooded(HOLO, DAZZLED[tier], MOTIONS.rainbow.ms), ...unwinks(1820, MOTIONS.rainbow.ms, 140) });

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

/** A song around a record. */
export const wave: Draw = (m, t) => {
  const n = [32, 40, 48][t]!;
  return (
    repeat(n, (i) => {
      const a = (i / n) * TURN - Math.PI / 2;
      const high = 5 + 15 * Math.abs(Math.sin(a * 2.5 + t) * Math.cos(a * 1.5 + 0.6) * 0.75 + (grain(i, t) - 0.5) * 0.7);
      return part(`bar${i % 4}`, stroke(line([polar(25, a), polar(25 + high, a)]), t > 0 && i % (t === 1 ? 5 : 4) === 0 ? PURPLE : m[1 + Math.round(1.2 + 1.3 * Math.cos(a + 2.2))]!, 2.9, 'stroke-linecap="round"'));
    }) +
    circle(48, 48, 20, m[2]) + part("spin", path("M48 48L34 34A20 20 0 0 1 62 34ZM48 48L62 62A20 20 0 0 1 34 62Z", m[3])) +
    ring(16, m[1], 0.8) + ring(12.5, m[1], 0.8) +
    circle(48, 48, 8, PURPLE) + circle(48, 48, 2.5, INK)
  );
};
export const waveScene: Scene = {
  // Four voices, out of step with each other.
  bar0: move("48px 48px", "scale(1.1)", "scale(.84)", "scale(1.08)", "scale(.88)", "scale(1.1)", "scale(.9)"),
  bar1: move("48px 48px", "scale(.82)", "scale(1.1)", "scale(.86)", "scale(1.1)", "scale(.84)", "scale(1.06)"),
  bar2: move("48px 48px", "scale(1.04)", "scale(1.1)", "scale(.82)", "scale(1)", "scale(.82)", "scale(1.1)"),
  bar3: move("48px 48px", "scale(.9)", "scale(.82)", "scale(1.1)", "scale(.82)", "scale(1.08)", "scale(.86)"),
  spin: turns("48px 48px", 2),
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

/** The eyes of Choosy, in metal. */
const LOOK: Pair = { left: 24.5, right: 71.5, y: 48, r: 22, pupil: [7, -3] };
export const look: Draw = (m, t) => {
  const open = (side: "left" | "right") => {
    const cx = LOOK[side];
    return living(
      side,
      circle(cx, 48, 22, "url(#b)") + repeat(3, (i) => `<circle cx="${cx}" cy="48" r="${12 + i * 3.2}" fill="none" stroke="${m[0]}" stroke-width=".8" opacity=".35"/>`),
      circle(cx + 7, 45, 9, INK) + (t === 2 ? sparkle(cx + 6, 44, 7) : circle(cx + 4, 42, 3, "#fff")),
    );
  };
  return (
    defs(radial("b", [m[4], m[3], m[2], m[1]], [0.3, 0.26], 0.85), lids(LOOK)) +
    open("left") +
    (t === 1 ? part("shut", eye(71.5, 50, 21, { fill: m[2], wink: true })) + hidden("opened", open("right")) : open("right")) +
    (t === 2 ? part("stars", sparkle(48, 14, 10, LILAC) + sparkle(14, 82, 7, LILAC) + sparkle(84, 80, 5)) : "")
  );
};
/** After the moods of the mascot: `around`, `wink`, then `roll` and `delight`. */
const LOOKS: [Mood, Mood, Mood] = [
  { gaze: [[80, LEFT], [780, RIGHT], [1450, UP], [2000, DOWN], [2500, "home"]], lids: blinks(740, 1960) },
  { gaze: [[420, LEFT], [1080, RIGHT], [1700, "home"]], lids: blinks(1040), hops: [2200], right: { lids: [[0, 1], [160, 0], ...blinks(1040), [2060, 1]] } },
  { gaze: [[80, LEFT], ...roll(350, 1000), [1450, "home"]], pupil: [[1500, 1.3], [2500, 1]], hops: [1750, 2180] },
];
export const lookScene = (tier: 0 | 1 | 2): Scene => ({
  ...mooded(LOOK, LOOKS[tier], MOTIONS.stare.ms),
  ...unwinks(2060, MOTIONS.stare.ms),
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

/** Liquid metal: the drawing becomes a height, the light on it a grey, and each grey what a mirror would show there. */
const liquid = (id: string, m: Ramp, tint: readonly [string, string]) => {
  const mirror = [m[0], m[1], m[3], m[4], m[4], m[2], INK, m[0], tint[0], m[2], m[3], m[4], tint[1], m[4], "#ffffff", "#ffffff"];
  const channel = (name: string, at: number) =>
    `<feFunc${name} type="table" tableValues="${mirror.map((colour) => (parseInt(colour.slice(at, at + 2), 16) / 255).toFixed(2)).join(" ")}"/>`;
  return (
    `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">` +
    '<feGaussianBlur in="SourceAlpha" stdDeviation="7" result="wide"/><feGaussianBlur in="SourceAlpha" stdDeviation="2.7" result="near"/>' +
    '<feComposite in="wide" in2="near" operator="arithmetic" k2=".72" k3=".28" result="height"/>' +
    '<feDiffuseLighting in="height" surfaceScale="26" diffuseConstant="1.05" lighting-color="#fff"><feDistantLight azimuth="238" elevation="42"/></feDiffuseLighting>' +
    `<feGaussianBlur stdDeviation="1"/><feComponentTransfer>${channel("R", 1)}${channel("G", 3)}${channel("B", 5)}</feComponentTransfer><feComposite in2="SourceAlpha" operator="in" result="metal"/>` +
    '<feSpecularLighting in="height" surfaceScale="26" specularConstant="1.1" specularExponent="38" lighting-color="#fff"><feDistantLight azimuth="235" elevation="55"/></feSpecularLighting><feComposite in2="SourceAlpha" operator="in" result="shine"/>' +
    '<feMerge><feMergeNode in="metal"/><feMergeNode in="shine"/></feMerge></filter>'
  );
};
/** The eyes of Choosy, which had to look at too many duels. */
const MELTING: Pair = { left: 27, right: 69, y: 36, r: 21, pupil: [6, 0] };
const DRIPS: [x: number, y: number, long: number, wide: number][][] = [
  [[20, 54, 10, 3.6], [34, 56, 20, 4.6], [75, 54, 13, 3.8]],
  [[20, 54, 16, 3.6], [34, 56, 26, 4.6], [75, 54, 12, 3.8], [62, 56, 18, 4]],
  [[20, 54, 18, 3.6], [34, 56, 28, 4.6], [75, 54, 24, 3.8], [62, 56, 14, 4]],
];
export const melting: Draw = (m, t) => {
  const drip = ([x, y, long, w]: (typeof DRIPS)[number][number], i: number) =>
    part(`drip${i}`, path(`M${x - w * 1.9} ${y}Q${x - w} ${y + 4} ${x - w} ${y + long * 0.5}V${y + long}A${w} ${w} 0 0 0 ${x + w} ${y + long}V${y + long * 0.5}Q${x + w} ${y + 4} ${x + w * 1.9} ${y}Z`, "#fff"));
  const pupil = (side: "left" | "right") => {
    const x = MELTING[side] + 6;
    return part(`${side}Pupil`, circle(x, 36, 8.5, INK) + (t === 2 ? sparkle(x - 1, 35, 7) : circle(x - 3, 33, 2.8, "#fff")));
  };
  return (
    defs(liquid("f", m, t === 2 ? [PURPLE, "#ffb8ec"] : t === 1 ? [PLUM, "#dcd3f5"] : [m[1], m[3]])) +
    group('filter="url(#f)"',
      part("balls", circle(27, 38, 22, "#fff") + circle(69, 38, 22, "#fff") + path("M30 44H66V56Q48 50 30 56Z", "#fff")) +
      DRIPS[t]!.map(drip).join("") +
      DRIPS[t]!.slice(0, 3).map(([x, y, long, w], i) => hidden(`drop${i}`, circle(x, y + long, w * 0.95, "#fff"))).join("") +
      (t === 2 ? circle(48, 78, 4, "#fff") + circle(62, 89, 3, "#fff") : "")) +
    part("pupils", pupil("left") + (t === 1 ? part("shut", stroke("M60 40Q70 27 80 40", INK, 5, 'stroke-linecap="round"')) + hidden("opened", pupil("right")) : pupil("right")))
  );
};
/** It grows, lets a drop go, and draws back. */
const drips = (x: number, y: number, at: number) => ({
  origin: `${x}px ${y}px`,
  frames: `0%,${at - 20}%,100%{transform:none}${at}%{transform:scale(.92,1.14)}${at + 5}%{transform:scale(1.06,.7)}${at + 14}%{transform:scale(1,1.08)}${at + 22}%{transform:none}`,
});
const drops = (at: number) => ({ frames: `0%,${at - 2}%{opacity:0;transform:translateY(6px)}${at - 1}%{opacity:1;transform:translateY(7px);animation-timing-function:cubic-bezier(.5,0,1,.6)}${at + 16}%{opacity:1;transform:translateY(60px) scaleY(1.3)}${at + 17}%,100%{opacity:0;transform:translateY(60px)}` });
const WEARY: [Mood, Mood, Mood] = [
  { gaze: [[150, LEFT], [1000, DOWN], [1900, RIGHT], [2600, "home"]] },
  { gaze: [[450, LEFT], [1200, RIGHT], [1900, "home"]] },
  { gaze: [[100, LEFT], ...roll(500, 1500), [2100, "home"]], pupil: [[2100, 1.25], [2900, 1]] },
];
export const meltingScene = (tier: 0 | 1 | 2): Scene => {
  const { leftPupil, rightPupil } = mooded(MELTING, WEARY[tier], MOTIONS.melt.ms);
  return {
    leftPupil: leftPupil!,
    rightPupil: rightPupil!,
    ...unwinks(2500, MOTIONS.melt.ms),
    pupils: { origin: "48px 36px", frames: "0%,30%,36%,100%{transform:none}33%{transform:scaleY(.08)}" },
    balls: move("48px 60px", "scale(1.03,.95)", "scale(.98,1.03)", "scale(1.03,.95)", "scale(.99,1.02)"),
    ...Object.fromEntries(DRIPS[tier]!.map(([x, y], i) => [`drip${i}`, drips(x, y, [34, 52, 70, 44][i]!)])),
    ...Object.fromEntries(times(3, (i) => [`drop${i}`, drops([34, 52, 70][i]!)])),
  };
};

/** Three cards: the sun, the moon and the star. */
export const tarot: Draw = (m, t) => {
  const thin = `fill="none" stroke="${m[2]}"`;
  const emblem = [
    part("sun", repeat(16, (i) => polygon([polar(14, (i / 16) * TURN - 0.13, 48, 46), polar(i % 2 ? 20 : 25, (i / 16) * TURN, 48, 46), polar(14, (i / 16) * TURN + 0.13, 48, 46)], i % 2 ? LILAC : m[2]))) + circle(48, 46, 12.5, "url(#b)"),
    part("moon", path("M56 24A23 23 0 1 0 69 57A19 19 0 0 1 56 24Z", "url(#b)")) + part("twinkle", star(64, 41, 5.5, LILAC, 4, 0.35)) + circle(60, 28, 1.3, m[4]),
    part("star", star(48, 46, 25, "url(#b)", 8, 0.42)) + part("heart", star(48, 46, 13, PURPLE, 8, 0.42)) + circle(48, 46, 3, "#fff") + sparkle(29, 26, 5, LILAC) + sparkle(67, 26, 5, LILAC),
  ][t]!;
  return (
    defs(linear("b", [m[4], m[2], m[1]]), linear("n", [PLUM, NIGHT, INK], [0.2, 1]), shadow("s", 1.5, 1.5, 0.5)) +
    `<rect x="17" y="3" width="62" height="90" rx="7" fill="url(#b)" filter="url(#s)"/><rect x="20" y="6" width="56" height="84" rx="4.5" fill="url(#n)"/><rect x="23" y="9" width="50" height="78" rx="2.5" ${thin} stroke-width="1"/>` +
    emblem +
    `<path d="M27 79Q34 73 41 79T55 79T69 79" ${thin} stroke-width="1.8"/>` + repeat(t + 1, (i) => circle(48 + (i - t / 2) * 6, 15, 1.6, m[3]))
  );
};
export const tarotScene: Scene = {
  // Once the card is turned, what it shows wakes up.
  sun: { origin: "48px 46px", frames: "0%,35%{transform:none}60%{transform:rotate(60deg) scale(1.12)}100%{transform:rotate(135deg)}" },
  moon: { origin: "48px 46px", frames: "0%,35%,100%{transform:none}52%{transform:rotate(-24deg)}74%{transform:rotate(16deg)}" },
  twinkle: { origin: "64px 41px", frames: "0%,35%,100%{transform:none}55%{transform:scale(1.7) rotate(45deg)}70%{transform:scale(.6) rotate(45deg)}85%{transform:scale(1.5) rotate(90deg)}" },
  star: { origin: "48px 46px", frames: "0%,35%{transform:none}65%{transform:rotate(100deg) scale(.86)}100%{transform:rotate(180deg)}" },
  heart: { origin: "48px 46px", frames: "0%,35%{transform:none}65%{transform:rotate(-100deg) scale(1.3)}100%{transform:rotate(-180deg)}" },
};
