/** The trophies that are a thing or a creature. Their parts have a name, by which a scene moves them one by one. */
import {
  bent, blob, circle, defs, eye, grain, group, hidden, INK, LILAC, line, linear, NIGHT, note, part, path, PLUM, polar, polygon, PURPLE, radial, repeat, ring, shadow, sparkle, star, stroke as plain, times, TURN, type Draw, type Ramp,
} from "@/lib/trophies/draw";
import { blink, follow, glance, morph, move, rise, turns, type Scene } from "@/lib/trophies/scene";

/** With round ends. */
const stroke = (d: string, colour: string, width: number, more = "") => plain(d, colour, width, `stroke-linecap="round" stroke-linejoin="round" ${more}`);
const oval = (cx: number, cy: number, rx: number, ry: number, fill: string, more = "") => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
const rect = (x: number, y: number, w: number, h: number, r: number, fill: string, more = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${more}/>`;
const clip = (id: string, d: string) => `<clipPath id="${id}"><path d="${d}"/></clipPath>`;
const metalBody = (m: Ramp) => radial("b", [m[4], m[3], m[2], m[1]], [0.34, 0.24], 0.85);
const cheeks = (x1: number, x2: number, y: number, rx: number, ry: number, colour = "#ff7fc8") => oval(x1, y, rx, ry, colour, 'opacity=".55"') + oval(x2, y, rx, ry, colour, 'opacity=".55"');

/** A small record. `spin`: the name of the light on it, which turns. */
const disc = (cx: number, cy: number, r: number, m: Ramp, spin: string) => {
  const beam = (way: 1 | -1) => `M${cx} ${cy}L${cx - way * r * 0.5} ${cy - way * r * 0.8}A${r * 0.94} ${r * 0.94} 0 0 1 ${cx - way * r * 0.05} ${cy - way * r * 0.94}Z`;
  return (
    circle(cx, cy, r, "url(#b)") +
    repeat(4, (i) => circle(cx, cy, r * (0.9 - i * 0.13), "none", `stroke="${m[0]}" stroke-width=".8" opacity=".4"`)) +
    part(spin, path(beam(1) + beam(-1), "#fff", 'opacity=".4"')) +
    circle(cx, cy, r * 0.36, PURPLE) + circle(cx, cy, r * 0.1, INK)
  );
};

/** Always the same songs, and it runs. */
export const hamster: Draw = (m, t) => {
  const spokes = [12, 16, 20][t]!;
  const leg = (x: number, y: number, name: string) => part(name, stroke(`M${x} ${y}L${x - 3} ${y + 7}H${x + 1}`, m[1], 4.2));
  return (
    defs(metalBody(m), linear("p", [LILAC, PURPLE, PLUM]), radial("k", ["#3a2460", NIGHT, INK], [0.5, 0.4], 0.7)) +
    path("M30 92L44 54H52L66 92H58L48 64L38 92Z", "url(#p)") +
    circle(48, 44, 42, "url(#b)") + circle(48, 44, 35, "url(#k)") + repeat(3, (i) => circle(48, 44, 36.8 + i * 1.9, "none", `stroke="${m[0]}" stroke-width=".6" opacity=".5"`)) +
    part("wheel",
      repeat(spokes, (i) => stroke(line([polar(34.5, (i / spokes) * TURN, 48, 44), polar(30, (i / spokes) * TURN, 48, 44)]), i % 4 ? m[3] : LILAC, 2.2)) +
      stroke(line([polar(38.5, -2.5, 48, 44), polar(38.5, -2.3, 48, 44), polar(38.5, -2.1, 48, 44)]), "#fff", 3, 'opacity=".8"')) +
    part("rider", part("bob",
      leg(37, 67, "leg1") + leg(59, 67, "leg0") +
      path("M27 60C25 44 34 35 47 35C62 35 70 44 70 56C70 67 60 72 48 72C36 72 28 69 27 60Z", "url(#b)", `stroke="${m[1]}" stroke-width="1"`) +
      part("ears", circle(37, 36, 6, m[2]) + circle(37, 36, 3.2, "#ff9ed6") + circle(58, 36, 6, m[2]) + circle(58, 36, 3.2, "#ff9ed6")) +
      part("eyes", eye(46, 50, 6.6) + eye(61, 50, 6.6, { wink: t === 1 })) +
      oval(55, 57.5, 2.2, 1.6, PLUM) + stroke("M52 60Q55 63 58 60", PLUM, 1.6) + oval(41, 59, 3.5, 2, "#ff7fc8", 'opacity=".6"') +
      leg(43, 69, "leg2") + leg(65, 67, "leg3"))) +
    (t === 2 ? sparkle(86, 10, 8) + sparkle(9, 80, 6) : "")
  );
};
const strides = (x: number, y: number, way: 1 | -1) => ({
  origin: `${x}px ${y}px`,
  frames: `0%,64%,100%{transform:none}${times(14, (i) => `${4 + i * 4}%{transform:rotate(${way * (i % 2 ? -34 : 34)}deg)}`).join("")}`,
});
export const hamsterScene: Scene = {
  // It runs faster and faster, stops, and the wheel takes it all the way round.
  wheel: { origin: "48px 44px", frames: "0%{transform:none;animation-timing-function:cubic-bezier(.5,0,.8,.7)}60%{transform:rotate(700deg);animation-timing-function:cubic-bezier(.2,.5,.4,1)}100%{transform:rotate(1080deg)}" },
  rider: { origin: "48px 44px", frames: "0%,61%{transform:none;animation-timing-function:cubic-bezier(.4,0,.5,1)}90%{transform:rotate(372deg)}96%{transform:rotate(356deg)}100%{transform:rotate(360deg)}" },
  bob: { frames: `0%,64%,100%{transform:none}${times(14, (i) => `${4 + i * 4}%{transform:translateY(${i % 2 ? 1 : -2.5}px)}`).join("")}` },
  leg0: strides(59, 67, 1), leg1: strides(37, 67, -1), leg2: strides(43, 69, 1), leg3: strides(65, 67, -1),
  ears: move("48px 42px", "translateY(1.5px)", "none", "translateY(1.5px)", "none", "translateY(1.5px)", "none"),
  eyes: { origin: "48px 50px", frames: "0%,62%,92%,97%,100%{transform:none}66%,86%{transform:scale(1.14)}95%{transform:scaleY(.08)}" },
};

/** It bites its tail around a record: it ends where it starts. */
const [TAIL, HEAD] = [-1.05, TURN - 1.05 - 0.56];
export const snake: Draw = (m, t) => {
  const at = (a: number) => polar(33, a);
  const scales = [14, 18, 24][t]!;
  const spine = times(80, (i) => ({ at: at(TAIL + ((HEAD - TAIL) * i) / 79), r: 2.2 + 6 * Math.min(1, (i + 1) / 34) }));
  const placed = (a: number, content: string, more = 0) => group(`transform="translate(${at(a).map((c) => c.toFixed(1)).join(" ")}) rotate(${Math.round((a * 360) / TURN + more)})"`, content);
  return (
    defs(metalBody(m), linear("h", [m[4], m[2], m[1]])) +
    disc(48, 48, 20.5, m, "record") +
    part("body",
      spine.map(({ at: [x, y], r }) => circle(x, y, r + 1.3, m[0])).join("") +
      spine.map(({ at: [x, y], r }, i) => circle(x, y, r, i < 8 ? m[1] : m[2])).join("") +
      spine.slice(6).map(({ at: [x, y], r }) => { const inner = polar(31 - r * 0.1, Math.atan2(y - 48, x - 48)); return circle(inner[0], inner[1], r * 0.45, m[3], 'opacity=".5"'); }).join("") +
      repeat(scales, (i) => placed(TAIL + 0.95 + ((HEAD - TAIL - 1.28) * i) / (scales - 1), path("M-5.6 0L0 -3.2L5.6 0L0 3.2Z", i % 2 ? PURPLE : m[4]))) +
      part("head", placed(HEAD + 0.06,
        hidden("tongue", stroke("M18 0H25M25 0L29 -3M25 0L29 3", "#ff5fb0", 1.8)) +
        path("M-10 -11C2 -15 17 -10 19 0C17 10 2 15 -10 11Z", "url(#h)", `stroke="${m[0]}" stroke-width="1.3"`) +
        part("eyes", eye(2, -6.4, 5.4, { gaze: [0.3, 0.1] }) + eye(2, 6.4, 5.4, { gaze: [0.3, -0.1] })) + circle(14, -2.4, 0.9, m[0]) + circle(14, 2.4, 0.9, m[0]), 90))) +
    (t === 2 ? sparkle(86, 12, 8) + sparkle(9, 84, 6, LILAC) : "")
  );
};
export const snakeScene: Scene = {
  // It runs after its tail, and nearly has it each time.
  body: { origin: "48px 48px", frames: "0%{transform:none}8%{transform:rotate(-14deg)}40%{transform:rotate(330deg)}48%{transform:rotate(345deg)}86%{transform:rotate(728deg)}100%{transform:rotate(720deg)}" },
  head: { origin: "48px 48px", frames: "0%,10%,52%,100%{transform:none}24%{transform:rotate(-7deg)}38%,44%{transform:rotate(9deg)}68%{transform:rotate(-7deg)}82%,88%{transform:rotate(10deg)}" },
  record: turns("48px 48px", -2),
  tongue: { frames: "0%,42%,52%,90%,100%{opacity:0}44%,47%,50%{opacity:1}45.5%,48.5%{opacity:.2}92%,95%,98%{opacity:1}93.5%,96.5%{opacity:.2}" },
  eyes: { origin: "2px 0px", frames: "0%,44%,50%,100%{transform:none}47%{transform:scaleX(.1)}" },
};

/** A record whose groove has no end. */
const LOOP = 90;
const onLoop = (a: number): [number, number] => { const s = 1 + Math.sin(a) ** 2; return [48 + (37 * Math.cos(a)) / s, 48 + (40 * Math.sin(a) * Math.cos(a)) / s]; };
/** The same, `off` to one side. */
const beside = (a: number, off: number): [number, number] => {
  const [[x, y], [u, v]] = [onLoop(a), onLoop(a + 0.01)];
  const far = Math.hypot(u - x, v - y);
  return [x - ((v - y) / far) * off, y + ((u - x) / far) * off];
};
/** The strand that passes over the other. */
const OVER = [14, 32] as const;
export const endless: Draw = (m, t) => {
  const along = (off: number, from: number, to: number) => line(times(to - from + 1, (i) => beside(((from + i) / LOOP) * TURN, off)));
  const strand = (from: number, to: number) =>
    repeat(to - from, (i) => {
      const [a, b] = [((from + i) / LOOP) * TURN, ((from + i + 1) / LOOP) * TURN];
      const tone = m[1 + Math.round(1.5 + 1.5 * Math.cos(a * 2 + 0.8))]!;
      return polygon([beside(a, 8.6), beside(b, 8.6), beside(b, -8.6), beside(a, -8.6)], tone, `stroke="${tone}" stroke-width=".8"`);
    }) +
    [-5.8, -3.1, 3.1, 5.8].map((off) => stroke(along(off, from, to), m[0], 0.7, 'opacity=".75"')).join("") +
    stroke(along(0, from, to), PURPLE, [2.2, 2.8, 3.4][t]!) + [8.6, -8.6].map((off) => stroke(along(off, from, to), m[0], 1.2)).join("");
  const riders = (where: string) => repeat(5, (i) => hidden(`${where}${i}`, i === 0 ? circle(48, 48, 5.4, "#fff") + circle(48, 48, 2.4, PURPLE) : circle(48, 48, 4.4 - i * 0.7, i % 2 ? LILAC : "#fff", 'opacity=".8"')));
  return (
    defs(shadow("s", 1, 1.5, 0.6)) +
    strand(0, LOOP) + riders("under") + group('filter="url(#s)"', strand(...OVER)) + riders("over") +
    (t > 0 ? sparkle(78, 20, 9) : "") + (t === 2 ? sparkle(18, 78, 8, LILAC) + sparkle(48, 16, 6) : "")
  );
};
/** A light that follows the groove twice, with its trail, over the crossing then under it. */
const rides = (isOver: boolean, late: number) => {
  const steps = 72;
  return {
    frames: times(steps + 1, (i) => {
      const gone = Math.max(0, i / steps - late * 0.014);
      const turn = (2 * gone * gone * (3 - 2 * gone) + 0.25) % 1;
      const [x, y] = onLoop(turn * TURN);
      const isOnTop = turn * LOOP > OVER[0] + 1 && turn * LOOP < OVER[1] - 1;
      const isSeen = i > 2 && i < steps - 2 && isOnTop === isOver;
      return `${((i / steps) * 100).toFixed(1)}%{opacity:${isSeen ? 1 : 0};transform:translate(${(x - 48).toFixed(1)}px,${(y - 48).toFixed(1)}px);animation-timing-function:linear}`;
    }).join(""),
  };
};
export const endlessScene: Scene = Object.fromEntries(times(5, (i) => [[`under${i}`, rides(false, i)], [`over${i}`, rides(true, i)]]).flat());

/** A hundred duels in a day, and it still burns. */
const FIRE = "M50 3C51 7.2 53.3 10.9 56.4 14.4C59.5 17.9 63.3 21.2 67 24.7C73.9 31.2 80 38.4 81 56C82 67 78.5 76.6 72.5 83.2C66.5 89.8 57.5 93 48 93C38.5 93 29.5 89.8 23.3 83.2C17.2 76.6 14 67 15 57C16 50 18.8 45.2 21.2 40.8C23.8 36.2 26 31.5 26 25C29.5 26.5 32.5 28.8 34.8 31.6C37 34.5 38.5 37.5 39 41C42.5 36 45.8 30.2 47.6 24C49.5 17.5 51 10.5 50 3Z";
const CORE = "M50 30C51.5 36 56 40.5 60.2 45.5C65 51 68.5 56.5 69 65C69.5 72.5 67.2 78.6 63.2 82.7C59.2 87 53.5 89 48 89C42 89 36.5 86.7 32.6 82.7C28.7 78.6 26.5 73 27 67C27.5 62.5 29.2 59.2 31 56C32.8 52.7 34.5 50 35 46C39 49.2 42 52.7 43 58C47 50 51 42 50 30Z";
const LICKS = [[25, 27], [66, 30], [46, 22]] as const;
export const flame: Draw = (m, t) => (
  defs(linear("o", [m[3], m[2], m[1]], [0.2, 1]), linear("i", [m[4], m[3]], [0, 1]), linear("p", [LILAC, PURPLE], [0, 1]), '<clipPath id="inside"><use href="#fire"/></clipPath>') +
  (t > 0 ? part("left", path("M12 40C8 30 14 24 13 16C20 22 22 30 18 38Z", "url(#p)")) : "") +
  (t > 1 ? part("right", path("M82 34C80 24 88 20 86 10C95 18 96 28 89 36Z", "url(#p)")) : "") +
  LICKS.map(([x, y], i) => hidden(`lick${i}`, path(`M${x} ${y + 8}C${x - 7} ${y + 3} ${x - 1} ${y - 3} ${x} ${y - 9}C${x + 5} ${y - 2} ${x + 6} ${y + 4} ${x} ${y + 8}Z`, i === 1 ? LILAC : m[2]))).join("") +
  path(FIRE, "url(#o)", `id="fire" stroke="${m[1]}" stroke-width="1.5" stroke-linejoin="round"`) +
  stroke("M22 60Q22 50 29 42", "#fff", 2.6, 'class="shine" opacity=".7"') +
  group('clip-path="url(#inside)"', path(CORE, "url(#i)", 'id="core"')) +
  repeat(5, (i) => hidden(`ember${i}`, circle(28 + i * 10, 48 + (i % 3) * 6, 2.2 - (i % 3) * 0.4, i % 2 ? LILAC : m[4]))) +
  part("face", part("eyes", eye(38.5, 67, 8, { gaze: [0.2, -0.1] }) + eye(58, 67, 8, { gaze: [-0.1, -0.1], wink: t === 1 })) + stroke("M44 79Q48.5 84 53 79", INK, 2.4)) +
  (t === 2 ? sparkle(72, 22, 8) : "")
);
/**
 * Fire goes up: waves leave the belly, grow on their way and end in the tongues, which stretch and shrink each in its own
 * time. Below `foot` nothing moves, so that the face stays in the heart of the flame.
 */
const burning = (d: string, foot: number, top: number, size: number, shift: number) => (t: number) => {
  const started = Math.min(1, t * 7, (1 - t) * 5);
  const w = t * TURN;
  return bent(d, (x, y) => {
    const h = Math.max(0, (foot - y) / (foot - top));
    const side = Math.max(-1, Math.min(1, (x - 48) / 20));
    const swell = side * 4 * Math.min(1, h * 2) * Math.sin(11 * h - 6 * w + shift);
    const curl = 5 * h ** 1.7 * Math.sin(5 * h - 4 * w + shift);
    const fall = h * h * (7 + 6 * Math.sin(5 * w + x * 0.16 + shift) + 4 * Math.sin(8 * w + x * 0.33));
    return [x + started * size * (swell + curl), y + started * size * fall];
  });
};
const breaksOff = (from: number, x: number) => {
  const at = (more: number) => Math.round((from + more) * 100);
  return { frames: `0%,${at(0)}%{opacity:0;transform:translateY(10px) scale(.5)}${at(0.07)}%{opacity:1;transform:none}${at(0.2)}%,100%{opacity:0;transform:translate(${x}px,-20px) scale(.25,.6)}` };
};
/** It burns out upwards, and another one takes its place. */
const relit = (x: number, y: number, from: number) => ({
  origin: `${x}px ${y}px`,
  frames: `0%,${from}%,100%{opacity:1;transform:none}${[0, 40].map((more) => `${from + more + 14}%{opacity:0;transform:translateY(-12px) scale(.3,.8)}${from + more + 15}%{opacity:0;transform:scale(.4,.1)}${from + more + 28}%{opacity:1;transform:scale(1.1,1.15)}${from + more + 36}%{opacity:1;transform:none}`).join("")}`,
});
export const flameScene: Scene = {
  fire: morph(44, burning(FIRE, 74, 3, 1, 0)),
  core: morph(44, burning(CORE, 58, 30, 0.8, 1.5)),
  shine: { frames: "0%,100%{opacity:.7}12%,88%{opacity:.25}" },
  face: move("48px 70px", "translateY(-1px)", "translateY(.6px)", "translateY(-1px)", "translateY(.6px)"),
  eyes: blink(67),
  pupil: glance(1.6),
  left: relit(15, 40, 4),
  right: relit(86, 36, 16),
  ...Object.fromEntries(LICKS.map((_, i) => [`lick${i}`, breaksOff([0.12, 0.42, 0.68][i]!, [-5, 6, 4][i]!)])),
  ...Object.fromEntries(times(5, (i) => [`ember${i}`, rise(`${[-8, 5, -3, 7, 4][i]}px`, `${-40 - (i % 3) * 5}px`, i * 0.12, i * 0.12 + 0.42)])),
};

/** A record good enough to eat. */
const BITES = [[84, 26], [91, 50], [70, 12]] as const;
export const doughnut: Draw = (m, t) => {
  const ringed = (outer: (a: number) => number, inner: (a: number) => number) => blob(outer) + blob(inner);
  return (
    defs(
      metalBody(m), radial("d", ["#f6c98a", "#d18b45", "#8f4d1e"], [0.4, 0.3], 0.75), shadow("s", 1.6, 1.2, 0.5),
      `<mask id="k"><path d="M0 0H96V96H0Z" fill="#fff"/>${BITES.map(([x, y], i) => hidden(`bite${i}`, circle(x, y, 13, "#000") + circle(x - 10, y + 7, 7, "#000") + circle(x + 2, y + 12, 7, "#000"))).join("")}</mask>`,
    ) +
    part("whole", group('mask="url(#k)"',
      path(ringed(() => 44, () => 11), "url(#d)", 'fill-rule="evenodd"') + ring(42, "#ffe2b0", 1.4, 'opacity=".5"') +
      path(ringed((a) => 38.5 + 2 * Math.sin(8 * a + 0.5) + 1.2 * Math.sin(5 * a + 2), (a) => 16 + 0.9 * Math.sin(6 * a)), "url(#b)", 'fill-rule="evenodd" filter="url(#s)"') +
      stroke("M20 38Q26 22 43 17", "#fff", 3.6, 'opacity=".85"') + circle(51, 16.5, 1.9, "#fff", 'opacity=".85"') +
      repeat(20, (i) => {
        const [x, y] = polar(i % 2 ? 23 : 31.5, (i / 20) * TURN + 0.3 * grain(i, 2));
        const turned = grain(i, 6) * TURN;
        if (t > 0 && i % 5 === 0) return star(x, y, t === 2 ? 4.4 : 3.4, t === 2 ? "#fff" : PURPLE);
        return stroke(line([polar(2.2, turned, x, y), polar(-2.2, turned, x, y)]), [PURPLE, "#fff", PLUM, LILAC][i % 4]!, 2.6);
      }))) +
    repeat(5, (i) => hidden(`crumb${i}`, circle(80 - i * 3, 26 + i * 6, 2.2, i % 2 ? "#d18b45" : m[3]))) +
    (t === 2 ? sparkle(14, 80, 8) : "")
  );
};
const bitten = (at: number) => ({ frames: `0%,${at}%{opacity:0}${at + 1}%,84%{opacity:1}92%,100%{opacity:0}` });
export const doughnutScene: Scene = {
  // Three bites, then it is whole again: there is always one more.
  bite0: bitten(14), bite1: bitten(34), bite2: bitten(54),
  whole: { origin: "48px 48px", frames: "0%,10%,24%,30%,44%,50%,64%,82%,100%{transform:none}14%,34%,54%{transform:translate(-3px,3px) rotate(-5deg) scale(.95)}90%{transform:scale(1.12) rotate(8deg)}" },
  ...Object.fromEntries(times(5, (i) => [`crumb${i}`, rise(`${[12, 14, 8, 15, 6][i]}px`, `${18 + i * 5}px`, 0.14 + (i % 3) * 0.2, 0.42 + (i % 3) * 0.2)])),
};

/** Two records on one stem. */
export const cherries: Draw = (m, t) => {
  const stem = (d: string) => stroke(d, PLUM, 5) + stroke(d, PURPLE, 2.6);
  return (
    defs(metalBody(m), linear("p", [LILAC, PURPLE, PLUM])) +
    group('transform="translate(4 3) scale(.92)"', part("first", stem("M28 48Q32 22 62 10") + disc(27, 67, 23, m, "spin0")) +
    part("second", stem("M62 10Q70 30 69 52") + disc(70, 70, 23, m, "spin1")) +
    part("leaf", path("M61 11C46 -2 26 2 18 16C34 24 52 22 61 11Z", "url(#p)") + stroke("M24 14.5Q42 14 58 11", "#f0dcff", 1.4, 'opacity=".7"') + (t > 0 ? path("M63 10C72 0 86 2 92 12C82 20 70 19 63 10Z", "url(#p)") : ""))) +
    (t === 2 ? sparkle(14, 46, 8) + sparkle(88, 50, 7) : "")
  );
};
export const cherriesScene: Scene = {
  // The whole bunch swings (`MOTIONS.dangle`). At each end, the one behind catches up with the other, and they knock.
  first: move("62px 10px", "rotate(4deg)", "rotate(-9deg)", "rotate(4deg)", "rotate(-6deg)", "rotate(2deg)"),
  second: move("62px 10px", "rotate(9deg)", "rotate(-4deg)", "rotate(6deg)", "rotate(-3deg)", "rotate(2deg)"),
  leaf: move("62px 11px", "rotate(-10deg)", "rotate(9deg)", "rotate(-7deg)", "rotate(5deg)"),
  spin0: { origin: "27px 67px", frames: "to{transform:rotate(-360deg)}" },
  spin1: { origin: "70px 70px", frames: "to{transform:rotate(360deg)}" },
};

/** A record kept under the snow. */
export const globe: Draw = (m, t) => {
  const flakes = [9, 13, 18][t]!;
  return (
    defs(metalBody(m), linear("f", [m[1], m[4], m[2], m[0]], [1, 0]), linear("n", [NIGHT, "#6b2bc0"], [0, 1]), `<clipPath id="c"><circle cx="48" cy="41" r="35"/></clipPath>`) +
    circle(48, 41, 37, m[3]) + circle(48, 41, 35, "url(#n)") +
    group('clip-path="url(#c)"',
      part("sky", repeat(flakes, (i) => {
        const [x, y] = [15 + 66 * grain(i, 1), 8 + 50 * grain(i, 9)];
        return t === 2 && i % 4 === 0 ? sparkle(x, y, 4) : circle(x, y, 1 + grain(i, 3), "#fff", 'opacity=".9"');
      })) +
      part("guest",
        disc(48, 45, 21, m, "spin") + circle(48, 45, 10, m[2]) +
        part("eyes", eye(39.5, 40, 7.5, { fill: "#fff", gaze: [0.2, 0.1] }) + eye(56.5, 40, 7.5, { fill: t === 1 ? INK : "#fff", gaze: [-0.2, 0.1], wink: t === 1 }))) +
      path("M8 58Q24 48 42 56T88 54V90H8Z", "#fff") + path("M8 66Q30 56 52 64T88 62V90H8Z", "#e3d2fb") +
      repeat(3, (layer) => hidden(`fall${layer}`, repeat(9, (i) => circle(14 + 8.4 * i + 5 * grain(i, layer), 4 + 34 * grain(i + 2, layer + 4), 1.3 + 1.3 * grain(i, layer + 1), "#fff"))))) +
    stroke("M19 32Q23 18 36 12", "#fff", 3.4, 'opacity=".75"') +
    path("M24 70H72L78 92H18Z", "url(#f)", `stroke="${m[0]}" stroke-width="1.2" stroke-linejoin="round"`) + rect(36, 78, 24, 7, 3.5, PURPLE)
  );
};
export const globeScene: Scene = {
  sky: { origin: "48px 41px", frames: "to{transform:rotate(360deg)}" },
  guest: { origin: "48px 60px", frames: "0%,40%,100%{transform:none}8%{transform:translateY(-9px) rotate(-12deg)}17%{transform:translateY(2px) rotate(10deg)}26%{transform:translateY(-6px) rotate(-7deg)}" },
  eyes: blink(40),
  ...Object.fromEntries(times(3, (i) => [`fall${i}`, { frames: `0%,${12 + i * 12}%{opacity:0;transform:translate(0,-34px)}${22 + i * 12}%,${62 + i * 11}%{opacity:1}${76 + i * 12}%,100%{opacity:0;transform:translate(${[8, -8, 5][i]}px,48px)}` }])),
};

/** It swims to the sound, its arms behind it. */
const BELL = "M10 48C10 22 26 5 48 5C70 5 86 22 86 48C82 53.3 77.7 53.7 73.3 49C69.1 54.3 64.8 54.8 60.6 50C56.2 55.3 52 55.3 48 50C44 55.3 39.8 55.3 35.4 50C31.1 54.7 26.9 54.3 22.7 49C18.2 53.7 14 53.3 10 48Z";
/** The outline of an arm. `reach`: how tight the bell is at each place along the arm, from 0 to 1. */
const arm = (i: number, t: number, way: number, reach: (along: number) => number) => {
  const long = 32 + 13 * grain(i, t + 2);
  const from = 24 + (48 / (3 + t)) * i;
  return line(times(22, (k) => {
    const along = k / 21;
    const tight = reach(along);
    const wave = 3.8 * Math.min(1, k / 5) * (1 - 0.4 * tight) * Math.sin(along * 12.6 + i * 1.7 - way * TURN);
    return [48 + (from - 48) * (1 - 0.36 * tight) + wave, 46 + along * long * (1 + 0.1 * tight)];
  }));
};
export const jellyfish: Draw = (m, t) => (
  defs(linear("b", [m[4], m[3], m[1]], [0.5, 1]), linear("p", [LILAC, PURPLE, PLUM], [0, 1])) +
  repeat(4 + t, (i) => stroke(arm(i, t, 0, () => 0), i % 2 ? "url(#p)" : m[2], i % 2 ? 4.2 : 2.6, `id="arm${i}"`)) +
  repeat(4, (i) => hidden(`bubble${i}`, circle([12, 86, 20, 78][i]!, 60 + i * 5, 2.2 + (i % 2) * 1.2, "none", `stroke="${i % 2 ? LILAC : m[3]}" stroke-width="1.4"`))) +
  path(BELL, "url(#b)", `id="bell" stroke="${m[1]}" stroke-width="1"`) +
  part("face",
    stroke("M19 35Q23 18 38 13", "#fff", 3.4, 'opacity=".85"') + oval(64, 18, 5, 3.4, m[4], 'opacity=".7" transform="rotate(30 64 18)"') + (t > 0 ? oval(71, 28, 3, 2.2, m[4], 'opacity=".7" transform="rotate(40 71 28)"') : "") +
    part("eyes", circle(36, 35, 4.4, INK) + circle(60, 35, 4.4, INK) + circle(34.6, 33.4, 1.6, "#fff") + circle(58.6, 33.4, 1.6, "#fff")) +
    cheeks(29, 67, 42, 4, 2.4, PURPLE) + stroke("M44 39Q48 43 52 39", INK, 2)) +
  (t === 2 ? sparkle(88, 66, 7) + sparkle(9, 70, 6, LILAC) : "")
);
/** Two strokes: the bell closes fast, which pushes the water, and opens slowly. The body follows in `MOTIONS.swim`. */
const tightness = (t: number) =>
  [0.04, 0.48].reduce((sum, from) => {
    const since = t - from;
    if (since <= 0 || since >= 0.42) return sum;
    return sum + (since < 0.1 ? Math.sin((since / 0.1) * (Math.PI / 2)) ** 2 : Math.cos(((since - 0.1) / 0.32) * (Math.PI / 2)) ** 2);
  }, 0);
export const jellyfishScene = (tier: number): Scene => ({
  bell: morph(48, (t) => {
    const tight = tightness(t);
    return bent(BELL, (x, y) => {
      const low = Math.max(0, (y - 5) / 45) ** 1.6;
      return [48 + (x - 48) * (1 - 0.32 * tight * low), y + tight * (5 * low - 2.5)];
    });
  }),
  face: follow(48, (t) => `scaleX(${(1 - 0.13 * tightness(t)).toFixed(3)})`, "48px 35px"),
  // What the bell does reaches the end of the arms later, while a wave runs down along them.
  ...Object.fromEntries(times(4 + tier, (i) => [`arm${i}`, morph(48, (t) => arm(i, tier, 4 * t, (along) => tightness(t - 0.12 * along)))])),
  eyes: blink(35),
  ...Object.fromEntries(times(4, (i) => [`bubble${i}`, rise(`${[3, -4, -3, 4][i]}px`, `${14 + i * 2}px`, i * 0.2 + 0.06, i * 0.2 + 0.4)])),
});

/** Marbled celluloid, between two fingers. */
export const pick: Draw = (m, t) => {
  const shape = "M48 92C38 92 8 46 6 26C5 11 24 5 48 5S91 11 90 26C88 46 58 92 48 92Z";
  const mark = (colour: string, y: number) => [group(`transform="translate(5 ${y - 2}) scale(.88)"`, note(colour)), star(48, 40 + y, 21, colour), sparkle(48, 40 + y, 25, colour)][t]!;
  return (
    defs(linear("b", [m[3], m[2], m[1]]), clip("c", shape), shadow("s", 1, 0.8, 0.5)) +
    repeat(3, (i) => hidden(`string${i}`, stroke(`M0 ${30 + i * 20}H96`, [m[3], LILAC, m[3]][i]!, 2.4 - i * 0.4))) +
    part("plectrum",
      path(shape, "url(#b)") +
      group('clip-path="url(#c)"', repeat(9, (i) =>
        stroke(line(times(30, (k) => [k * 3.6 - 4, i * 12 - 14 + k * 1.1 + 5 * Math.sin(k * 0.32 + i * 1.3) + 3 * Math.sin(k * 0.7 + i)])), [m[4], m[1], PURPLE, m[3]][i % 4]!, [4, 5.5, t === 0 ? 2.5 : 5, 6][i % 4]!, 'opacity=".75"'))) +
      stroke(shape, m[0], 1.6) + stroke("M12 26Q13 12 44 10.5", "#fff", 3, 'opacity=".75"') +
      group('filter="url(#s)"', mark(INK, 0)) + mark(t === 2 ? "#fff" : m[4], -1.5))
  );
};
const struck = (at: number) => ({ frames: `0%,${at - 8}%{opacity:0}${at - 2}%{opacity:1;transform:none}${repeat(8, (i) => `${at + 2 + i * 4}%{transform:translateY(${(i % 2 ? -1 : 1) * (3.4 - i * 0.4)}px)}`)}${at + 36}%{opacity:1;transform:none}${at + 46}%,100%{opacity:0}` });
export const pickScene: Scene = {
  // Down across three strings, which ring.
  plectrum: { origin: "48px 10px", frames: "0%,100%{transform:none}12%{transform:translateY(-4px) scale(.6) rotate(-14deg)}44%{transform:translateY(32px) scale(.6) rotate(12deg)}60%{transform:translateY(32px) scale(.6) rotate(12deg)}" },
  string0: struck(20), string1: struck(28), string2: struck(36),
};

type Look = "open" | "happy" | "star";
/** Wide open and wet, as a kitten's. */
const bigEye = (cx: number, cy: number, r: number, look: Look) =>
  look === "happy"
    ? stroke(`M${cx - r * 0.85} ${cy + r * 0.3}Q${cx} ${cy - r * 1.05} ${cx + r * 0.85} ${cy + r * 0.3}`, INK, r * 0.32)
    : circle(cx, cy, r, INK) + circle(cx, cy, r * 0.88, "url(#iris)") + oval(cx, cy, r * 0.5, r * 0.62, INK) +
      (look === "star" ? sparkle(cx - r * 0.2, cy - r * 0.26, r * 0.62) : circle(cx - r * 0.3, cy - r * 0.36, r * 0.29, "#fff")) + circle(cx + r * 0.34, cy + r * 0.38, r * 0.15, "#fff");
/** A kitten climbed on the record, and watches. */
export const cat: Draw = (m, t) => {
  const paw = (x: number) => oval(x, 65, 9, 7, "url(#b)", `stroke="${m[1]}" stroke-width="1"`) + stroke(`M${x - 3} 66v4M${x + 3} 66v4`, m[1], 1.6);
  const ear = path("M20 34C17 20 18 10 20 5C21 2 24 1 27 4L46 16Z", "url(#e)") + path("M24.5 24C24 16 24 12 25 9L37 17Z", "#d79bff");
  return (
    defs(radial("b", [m[4], m[3], m[2], m[1]], [0.42, 0.2], 0.95), linear("e", [m[3], m[1]], [0.3, 1]), linear("iris", [PLUM, PURPLE, "#eccfff"], [0, 1]), radial("r", ["#3a2460", NIGHT, INK], [0.35, 0.3], 0.8)) +
    part("tail", stroke("M74 62Q93 60 87 44Q83 33 92 27", m[1], 6)) +
    circle(48, 61, 34, "url(#r)", `stroke="${m[1]}" stroke-width="1.6"`) + repeat(4, (i) => circle(48, 61, 30 - i * 4, "none", `stroke="${LILAC}" stroke-width=".8" opacity=".35"`)) +
    part("spin", path("M48 61L64 91A34 34 0 0 0 76 80ZM48 61L32 91A34 34 0 0 1 20 80ZM48 61L36 30A34 34 0 0 1 60 30Z", "#fff", 'opacity=".12"')) + circle(48, 61, 15, m[2]) +
    part("head",
      part("ear0", ear) + group('transform="matrix(-1 0 0 1 96 0)"', part("ear1", ear)) +
      path("M48 10C66 10 79 22 79 38C79 54 65 62 48 62S17 54 17 38C17 22 30 10 48 10Z", "url(#b)") +
      stroke("M48 11v7.6M41.2 12.7l1.7 6M54.8 12.7l-1.7 6", m[1], 2.9) +
      part("eyes", bigEye(34, 39, 11, t === 2 ? "star" : "open") + bigEye(62, 39, 11, (["open", "happy", "star"] as const)[t])) +
      cheeks(24.5, 71.5, 51, 4, 2.4) + oval(48, 47.5, 2.7, 2, PLUM) + stroke("M48 49.5Q48 54 43.5 53.5M48 49.5Q48 54 52.5 53.5", PLUM, 1.8)) +
    part("paw0", paw(30)) + part("paw1", paw(66)) +
    (t === 2 ? sparkle(12, 70, 7) : "") +
    hidden("love", path("M84 20C78 15 78 10 81.5 9.5C83.2 9.3 84 11 84 11S84.8 9.3 86.5 9.5C90 10 90 15 84 20Z", "#ff7fc8"))
  );
};
export const catScene: Scene = {
  head: move("48px 58px", "rotate(-7deg)", "rotate(-7deg)", "rotate(6deg)", "rotate(6deg)", "rotate(-2deg)"),
  eyes: blink(39),
  ear0: { origin: "32px 22px", frames: "0%,20%,28%,36%,100%{transform:none}24%,32%{transform:rotate(-13deg)}" },
  ear1: { origin: "32px 22px", frames: "0%,56%,64%,72%,100%{transform:none}60%,68%{transform:rotate(-13deg)}" },
  tail: move("76px 62px", "rotate(16deg)", "rotate(-12deg)", "rotate(18deg)", "rotate(-10deg)", "rotate(10deg)"),
  // It kneads the record, which turns.
  paw0: move("30px 65px", "translateY(-5px)", "none", "translateY(-5px)", "none", "translateY(-5px)", "none"),
  paw1: move("66px 65px", "none", "translateY(-5px)", "none", "translateY(-5px)", "none", "translateY(-5px)"),
  spin: { origin: "48px 61px", frames: "to{transform:rotate(360deg)}" },
  love: rise("5px", "-10px", 0.35, 0.95),
};

/** A sticker of foil: gold stays gold, platinum stays silver, the rainbow is for the diamond alone. */
const FOILS = [
  ["#b96a08", "#f2b93b", "#ffe07a", "#fffbe0", "#ffd05a", "#f59a3a"],
  ["#8e9bb0", "#dde5ee", "#ffffff", "#cfd9e6", "#e6dcf5", "#b4c0d0"],
  ["#ff8ad8", "#b78cff", "#6fc8ff", "#7dfbe0", "#f6ff9c", "#ffb27a"],
] as const;
export const foil: Draw = (m, t) => {
  const edge = [() => 42, (a: number) => 40 + 2.6 * Math.cos(10 * a), (a: number) => 39.5 + 4 * Math.cos(12 * a)][t]!;
  const rays = 48;
  return (
    defs(clip("o", "M0 0H96V58L58 96H0Z"), clip("c", blob((a) => edge(a) - 4.5, 180)), linear("f", ["#fff", m[2], m[1]]), shadow("s", 1.5, 1.5), radial("v", [["#fff", 0], ["#ffffff00", 1]], [0.34, 0.28], 0.5)) +
    group('filter="url(#s)"',
      group('clip-path="url(#o)"',
        path(blob(edge, 180), t === 0 ? m[4] : "#fff") +
        group('clip-path="url(#c)"',
          part("rays", repeat(rays, (i) => polygon([[48, 48], polar(60, (i / rays) * TURN - 0.02), polar(60, ((i + 1) / rays) * TURN + 0.02)], FOILS[t]![(t === 2 ? i : Math.round(i * 1.5)) % 6]!))) +
          (t === 2 ? repeat(6, (i) => ring(8 + i * 6, "#fff", 0.8, 'opacity=".5"')) : repeat(9, (i) => ring(5 + i * 4.4, m[1], 0.9, 'opacity=".4"'))) +
          circle(48, 48, 40, "url(#v)", 'opacity=".5"') +
          hidden("gleam", path("M-30 0H-12L-34 96H-52ZM-6 0H0L-22 96H-28Z", "#fff"))) +
        part("eyes", eye(37, 47, 10.5) + eye(59, 47, 10.5, { wink: t === 1 }))) +
      part("corner", path("M83 71Q66 66 70 84Q71 85 83 71Z", "url(#f)"))) +
    (t === 2 ? sparkle(76, 20, 10) + sparkle(18, 78, 6) : "")
  );
};
export const foilScene: Scene = {
  // As when one tilts it in the light.
  rays: { origin: "48px 48px", frames: "to{transform:rotate(360deg)}" },
  gleam: { frames: "0%{opacity:.8;transform:none}45%{opacity:.8;transform:translateX(150px)}46%{opacity:.8;transform:none}92%{opacity:.8;transform:translateX(150px)}93%,100%{opacity:0}" },
  eyes: blink(47),
  pupil: glance(3),
  corner: move("77px 78px", "scale(1.5) rotate(-6deg)", "none", "scale(1.35) rotate(-4deg)"),
};
