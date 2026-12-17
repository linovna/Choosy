/** The trophies that are a thing or a creature. Their parts have a name, by which a scene moves them one by one. */
import {
  blob, circle, defs, eye, grain, group, INK, LILAC, line, linear, NIGHT, note, path, PLUM, polar, polygon, PURPLE, radial, repeat, ring, shadow, sparkle, star, stroke as plain, times, TURN, type Draw, type Ramp,
} from "@/lib/trophies/draw";
import { blink, move, rise, type Scene } from "@/lib/trophies/scene";

/** With round ends. */
const stroke = (d: string, colour: string, width: number, more = "") => plain(d, colour, width, `stroke-linecap="round" stroke-linejoin="round" ${more}`);
const oval = (cx: number, cy: number, rx: number, ry: number, fill: string, more = "") => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
const rect = (x: number, y: number, w: number, h: number, r: number, fill: string, more = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${more}/>`;
const clip = (id: string, d: string) => `<clipPath id="${id}"><path d="${d}"/></clipPath>`;
const part = (name: string, content: string) => group(`class="${name}"`, content);
/** Only seen while the scene plays. */
const hidden = (name: string, content: string) => group(`class="${name}" opacity="0"`, content);
const mirrored = (side: string) => side + group('transform="matrix(-1 0 0 1 96 0)"', side);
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

/** The song that goes round all day. */
export const headphones: Draw = (m, t) => {
  const high = [[7, 12, 7], [10, 18, 10], [14, 25, 14]][t]!;
  const band = "M17 56V46A31 31 0 0 1 79 46V56";
  return (
    defs(linear("b", [m[4], m[2], m[1]]), linear("c", [m[3], m[2], m[1]], [1, 0.4]), linear("p", [LILAC, PURPLE, PLUM])) +
    stroke(band, m[0], 10) + stroke(band, "url(#b)", 7.6) + stroke("M26 28A28 28 0 0 1 70 28", "url(#p)", 5) + stroke("M21 36Q26 20 40 16", "#fff", 1.8, 'opacity=".75"') +
    mirrored(part("cup",
      rect(22, 50, 12, 36, 6, "url(#p)") + rect(6, 48, 20, 40, 10, "url(#c)", `stroke="${m[0]}" stroke-width="1.4"`) +
      circle(15.5, 68, 6, m[1]) + circle(15.5, 68, 3.4, m[4]) + stroke("M11 55Q12 52 15 51.5", "#fff", 1.8, 'opacity=".8"'))) +
    high.map((h, i) => part(`bar${i}`, stroke(`M${41 + i * 7} ${68 - h / 2}V${68 + h / 2}`, i === 1 ? m[3] : LILAC, 3.6))).join("") +
    (t === 2 ? sparkle(48, 40, 9) : "") +
    hidden("note0", group('transform="translate(26 34) scale(.3)"', note(LILAC))) + hidden("note1", group('transform="translate(44 36) scale(.26)"', note(m[3])))
  );
};
export const headphonesScene: Scene = {
  cup: move("16px 68px", "scale(1.1)", "none", "scale(1.1)", "none", "scale(1.1)", "none", "scale(1.1)"),
  bar0: move("41px 68px", "scaleY(2.4)", "scaleY(.5)", "scaleY(2)", "scaleY(.7)", "scaleY(2.5)", "scaleY(.6)"),
  bar1: move("48px 68px", "scaleY(.4)", "scaleY(1.7)", "scaleY(.5)", "scaleY(1.8)", "scaleY(.4)", "scaleY(1.5)"),
  bar2: move("55px 68px", "scaleY(1.8)", "scaleY(.6)", "scaleY(2.5)", "scaleY(.5)", "scaleY(1.9)", "scaleY(.8)"),
  note0: rise("-12px", "-26px", 0.05, 0.6),
  note1: rise("12px", "-30px", 0.35, 0.95),
};

/** A hundred duels in a day, and it still burns. */
export const flame: Draw = (m, t) => (
  defs(linear("o", [m[3], m[2], m[1]], [0.2, 1]), linear("i", [m[4], m[3]], [0, 1]), linear("p", [LILAC, PURPLE], [0, 1])) +
  (t > 0 ? part("left", path("M12 40C8 30 14 24 13 16C20 22 22 30 18 38Z", "url(#p)")) : "") +
  (t > 1 ? part("right", path("M82 34C80 24 88 20 86 10C95 18 96 28 89 36Z", "url(#p)")) : "") +
  repeat(6, (i) => hidden(`ember${i}`, circle(26 + i * 9, 40 + (i % 3) * 8, 2.6 - (i % 3) * 0.5, i % 2 ? LILAC : m[3]))) +
  part("fire",
    path("M50 3C54 20 78 30 81 56C83 78 67 93 48 93C29 93 13 78 15 57C17 43 26 38 26 25C33 28 38 34 39 41C46 31 52 18 50 3Z", "url(#o)", `stroke="${m[1]}" stroke-width="1.5" stroke-linejoin="round"`) +
    stroke("M22 60Q22 50 29 42", "#fff", 2.6, 'opacity=".7"')) +
  part("core", path("M50 30C53 42 68 48 69 65C70 80 60 89 48 89C36 89 26 80 27 67C28 58 34 54 35 46C40 50 42 54 43 58C47 50 51 42 50 30Z", "url(#i)")) +
  part("face", part("eyes", eye(38, 67, 8.5, { gaze: [0.2, -0.1] }) + eye(59, 67, 8.5, { gaze: [-0.1, -0.1], wink: t === 1 })) + stroke("M44 79Q48.5 84 53 79", INK, 2.4)) +
  (t === 2 ? sparkle(72, 22, 8) : "")
);
export const flameScene: Scene = {
  fire: move("48px 93px", "scale(.94,1.06) skewX(5deg)", "scale(1.06,.93) skewX(-6deg)", "scale(.92,1.08) skewX(-3deg)", "scale(1.05,.95) skewX(7deg)", "scale(.94,1.06) skewX(-5deg)", "scale(1.03,.97) skewX(3deg)"),
  core: move("48px 90px", "scale(1.06,.88) skewX(-7deg)", "scale(.92,1.14) skewX(6deg)", "scale(1.08,.9) skewX(5deg)", "scale(.9,1.16) skewX(-8deg)", "scale(1.06,.92) skewX(4deg)", "scale(.96,1.06)"),
  face: move("48px 70px", "translateY(-2px)", "translateY(2px)", "translateY(-3px)", "translateY(2px)", "translateY(-2px)", "translateY(1px)"),
  eyes: blink(67),
  left: move("15px 40px", "translateY(-7px) scale(.8,1.3)", "translateY(2px) scale(1.1,.8)", "translateY(-9px) scale(.7,1.3)", "none"),
  right: move("86px 36px", "translateY(3px) scale(1.1,.8)", "translateY(-8px) scale(.75,1.35)", "none", "translateY(-5px) scale(.8,1.2)"),
  ...Object.fromEntries(times(6, (i) => [`ember${i}`, rise(`${[-9, 6, -4, 9, 3, 10][i]}px`, `${-38 - (i % 3) * 6}px`, i * 0.1, i * 0.1 + 0.45)])),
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
    part("pair", part("first", stem("M28 48Q32 22 62 10") + disc(27, 67, 23, m, "spin0")) +
    part("second", stem("M62 10Q70 30 69 52") + disc(70, 70, 23, m, "spin1")) +
    part("leaf", path("M61 11C46 -2 26 2 18 16C34 24 52 22 61 11Z", "url(#p)") + stroke("M24 14.5Q42 14 58 11", "#f0dcff", 1.4, 'opacity=".7"') + (t > 0 ? path("M63 10C72 0 86 2 92 12C82 20 70 19 63 10Z", "url(#p)") : ""))) +
    (t === 2 ? sparkle(14, 46, 8) + sparkle(88, 50, 7) : "")
  );
};
export const cherriesScene: Scene = {
  // Smaller, to have room to swing. One pushes the other, which comes back.
  pair: { origin: "50px 30px", frames: "0%,100%{transform:none}12%,86%{transform:translateX(4px) scale(.74)}" },
  first: { origin: "62px 10px", frames: "0%,34%,52%,78%,100%{transform:none}16%{transform:rotate(24deg)}64%{transform:rotate(14deg)}90%{transform:rotate(3deg)}" },
  second: { origin: "62px 10px", frames: "0%,32%,54%,76%,100%{transform:none}43%{transform:rotate(-20deg)}88%{transform:rotate(-6deg)}" },
  leaf: move("62px 11px", "rotate(-9deg)", "rotate(7deg)", "rotate(-5deg)", "rotate(4deg)"),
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

/** It swims to the sound, and waves its arms. */
export const jellyfish: Draw = (m, t) => {
  const arms = 4 + t;
  return (
    defs(linear("b", [m[4], m[3], m[1]], [0.5, 1]), linear("p", [LILAC, PURPLE, PLUM], [0, 1])) +
    repeat(arms, (i) => {
      const long = 32 + 13 * grain(i, t + 2);
      const d = line(times(24, (k) => [24 + (48 / (arms - 1)) * i + 3.6 * Math.sin(k * 0.55 + i * 1.7) * Math.min(1, k / 5), 46 + (k / 23) * long]));
      return part(`arm${i % 2}`, stroke(d, i % 2 ? "url(#p)" : m[2], i % 2 ? 4.2 : 2.6));
    }) +
    repeat(4, (i) => hidden(`bubble${i}`, circle([12, 86, 20, 78][i]!, 78 - i * 3, 2.2 + (i % 2) * 1.2, "none", `stroke="${i % 2 ? LILAC : m[3]}" stroke-width="1.4"`))) +
    part("bell",
      path("M10 48C10 22 26 5 48 5S86 22 86 48Q80 56 73.3 49Q67 57 60.6 50Q54 58 48 50Q42 58 35.4 50Q29 57 22.7 49Q16 56 10 48Z", "url(#b)", `stroke="${m[1]}" stroke-width="1"`) +
      stroke("M19 35Q23 18 38 13", "#fff", 3.4, 'opacity=".85"') + oval(64, 18, 5, 3.4, m[4], 'opacity=".7" transform="rotate(30 64 18)"') + (t > 0 ? oval(71, 28, 3, 2.2, m[4], 'opacity=".7" transform="rotate(40 71 28)"') : "") +
      part("eyes", circle(36, 35, 4.4, INK) + circle(60, 35, 4.4, INK) + circle(34.6, 33.4, 1.6, "#fff") + circle(58.6, 33.4, 1.6, "#fff")) +
      cheeks(29, 67, 42, 4, 2.4, PURPLE) + stroke("M44 39Q48 43 52 39", INK, 2)) +
    (t === 2 ? sparkle(88, 66, 7) + sparkle(9, 70, 6, LILAC) : "")
  );
};
export const jellyfishScene: Scene = {
  bell: move("48px 50px", "scale(1.1,.82)", "scale(.86,1.08)", "scale(1.1,.84)", "scale(.88,1.06)", "scale(1.03,.97)"),
  arm0: move("48px 46px", "scale(1.15,.8) skewX(6deg)", "scale(.6,1.2)", "scale(1.15,.8) skewX(-6deg)", "scale(.65,1.18)", "scale(1.04,.96)"),
  arm1: move("48px 46px", "scale(1.2,.84) skewX(-8deg)", "scale(.55,1.14)", "scale(1.2,.84) skewX(8deg)", "scale(.6,1.12)", "scale(1.04,.96)"),
  eyes: blink(35),
  ...Object.fromEntries(times(4, (i) => [`bubble${i}`, rise(`${[3, -4, -3, 4][i]}px`, `${-46 - i * 5}px`, i * 0.14, i * 0.14 + 0.55)])),
};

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
  corner: move("77px 78px", "scale(1.5) rotate(-6deg)", "none", "scale(1.35) rotate(-4deg)"),
};
