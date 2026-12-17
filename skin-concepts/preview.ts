/** A page that plays, over and over, what each special skin does, as the app plays it under the pointer. Argv: the drafts of round 6, then where to write. */
import { readFileSync, writeFileSync } from "node:fs";
import { skinNamed, trophyScene, trophyUrl, type SkinName } from "@/lib/trophies";
import { INK } from "@/lib/trophies/draw";
import { MOTIONS } from "@/lib/trophies/motions";
import * as smooth from "@/lib/trophies/smooth";

const RECORDS = ["gold", "platinum", "diamond"] as const;
type Act = ReturnType<typeof skinNamed>;
const svgOf = (url: string) => decodeURIComponent(url.split(",").slice(1).join(","));
/** One trophy: its drawing at rest, what it plays, and how. */
const tile = (name: SkinName, record: (typeof RECORDS)[number], act: Act, tint?: number, ranking = 3) => {
  const motion = MOTIONS[act.motion];
  return {
    rest: svgOf(trophyUrl(name, record, ranking, tint)!),
    scene: act.scene ? svgOf(trophyScene(name, record, ranking, act, tint)!) : null,
    room: act.room ?? 0,
    ms: motion.ms,
    easing: "easing" in motion ? motion.easing : "ease-in-out",
    frames: motion.frames,
  };
};
const trio = (name: SkinName, act: Act = skinNamed(name), tint?: number) => RECORDS.map((record) => tile(name, record, act, tint));
const acts = (name: SkinName) => skinNamed(name).acts!;
const drafts = JSON.parse(readFileSync(process.argv[2]!, "utf8")) as { galaxy: string[] };

const ROWS: [string, string, ReturnType<typeof trio> | { still: string; loop: true }[]][] = [
  ["Little ghost · flotte", "Il dérive de gauche à droite et revient ; une fois sur trois, il fait peur à la fin.", [tile("ghost", "gold", acts("ghost")(0.9, 1)), tile("ghost", "platinum", acts("ghost")(0.3, 1)), tile("ghost", "diamond", acts("ghost")(0.9, 1))]],
  ["Little ghost · disparaît", "Une fois sur quatre ; il revient en faisant peur deux fois sur trois, sinon simplement.", [tile("ghost", "gold", acts("ghost")(0.01, 1)), tile("ghost", "platinum", acts("ghost")(0.1, 1)), tile("ghost", "diamond", acts("ghost")(0.24, 1))]],
  ["Sound wave", "Nouveau : un analyseur de fréquences. Les graves en bas, les aigus en haut ; chaque barre monte d’un coup et retombe lentement, le point au-dessus garde le plus haut.", trio("wave")],
  ["The arcana", "Chaque survol tire une autre carte ; le fou, une fois sur quarante.", [...smooth.tarotPack.map((card, i) => tile("tarot", RECORDS[i % 3]!, { motion: "reveal", ...card } as Act)), tile("tarot", "gold", { motion: "reveal", ...smooth.tarotFool } as Act)]],
  ["Purring record · s’endort", "À la quatrième caresse d’affilée.", trio("cat", acts("cat")(0, 4))],
  ["Pair programmer · plante", "Une fois sur vingt.", trio("coder", acts("coder")(0.01, 1))],
  ["Snow globe", "La neige prend la couleur de la pochette ; ici, cinq pochettes différentes, puis une en noir et blanc.", [...[350, 30, 130, 210, 280].map((hue, i) => tile("globe", RECORDS[i % 3]!, skinNamed("globe"), hue)), tile("globe", "gold", skinNamed("globe"))]],
  ["Night owl", "Il ouvre ses ailes, ou une fois sur trois tourne la tête.", [tile("owl", "gold", acts("owl")(0.9, 1)), tile("owl", "platinum", acts("owl")(0.1, 1)), tile("owl", "diamond", acts("owl")(0.9, 1))]],
  ["Holographic", "Les deux films tournent en sens contraire.", trio("holo")],
  ["One of a kind", "Chaque classement a sa pièce : ici six classements.", [1, 2, 3, 4, 5, 6].map((ranking) => tile("coin", RECORDS[(ranking - 1) % 3]!, skinNamed("coin"), undefined, ranking))],
  ["The look · Galaxies (brouillon)", "Les galaxies tournent en sens contraire.", drafts.galaxy.map((svg) => ({ still: svg, loop: true as const }))],
];

writeFileSync(process.argv[3]!, `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Choosy · skins spéciaux</title><style>
body{margin:0;padding:32px;background:${INK};color:#f4f2f7;font:15px/1.45 system-ui,sans-serif}h1{font-size:24px;margin:0 0 4px}h1+p{margin:0 0 24px;color:#b9b3c4}
section{padding:20px;border-radius:16px;background:#1a1720;margin-bottom:14px}h2{font-size:17px;margin:0}section p{margin:2px 0 14px;color:#b9b3c4}
.row{display:flex;flex-wrap:wrap;gap:22px}.t{width:120px;height:120px;position:relative}.t img{width:100%;height:100%;display:block}</style>
<h1>Skins spéciaux</h1><p>Chaque trophée joue ce qu’il fait dans l’app, puis recommence. Ce qui se tire au hasard est montré ici sous toutes ses formes.</p>
${ROWS.map(([title, text, tiles], r) => `<section><h2>${title}</h2><p>${text}</p><div class="row">${tiles.map((_, i) => `<div class="t" id="t${r}-${i}"><img alt=""></div>`).join("")}</div></section>`).join("")}
<script>
const ROWS = ${JSON.stringify(ROWS.map(([, , tiles]) => tiles))};
const url = (svg, room = 0) => "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + [-room, -room, 1 + 2 * room, 1 + 2 * room].map((p) => p * 96).join(" ") + '">' + svg + "<!--" + Math.random() + "-->" + "</svg>");
ROWS.forEach((tiles, r) => tiles.forEach((t, i) => {
  const img = document.querySelector("#t" + r + "-" + i + " img");
  if (t.loop) { img.src = url(t.still); return; }
  const rest = url(t.rest);
  img.src = rest;
  const play = () => {
    img.animate(t.frames.map((f) => ({ easing: t.easing, ...f })), { duration: t.ms });
    if (t.scene) { img.src = url(t.scene, t.room); img.style.transform = t.room ? "scale(" + (1 + 2 * t.room) + ")" : ""; }
    setTimeout(() => { img.src = rest; img.style.transform = ""; }, t.ms + 60);
    setTimeout(play, t.ms + 1400 + i * 90);
  };
  setTimeout(play, 600 + i * 160);
}));
</script></html>`);
