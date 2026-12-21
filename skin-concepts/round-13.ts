/** Thirteenth round for Lino: The arcana as the app now draws them. The three of the preview, the nine cards, the four backs, a card for each album. */
import { writeFileSync } from "node:fs";
import { tarot, tarotPack } from "@/lib/trophies/arcana";
import { RAMPS } from "@/lib/trophies/draw";
import { MOTIONS } from "@/lib/trophies/motions";
import { played, type Scene } from "@/lib/trophies/scene";

const METALS = ["gold", "platinum", "diamond"] as const;
const LABELS = ["Or", "Platine", "Diamant"];
const NAMES = ["I · Lune", "II · Saturne", "III · Jupiter", "IV · Soleil", "V · Étoile", "VI · Étoile à neutrons", "VII · Quasar", "VIII · Amoureux", "IX · Fou"];
const MS = MOTIONS.reveal.ms;
const svg = (content: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${content}</svg>`;
type T = 0 | 1 | 2;
/** Which card a ranking has: the one whose front holds its drawing. */
const numberOf = (ranking: number, t: T = 0) => { const own = tarot(RAMPS[METALS[t]], t, ranking); return tarotPack.findIndex((c) => c.front(RAMPS[METALS[t]]).includes(own)); };
const ofCard = tarotPack.map((_, n) => { let r = 1; while (numberOf(r) !== n) r++; return r; });
const alone = ({ drawn: _d, back: _b, ...scene }: Scene) => scene;
const cards = tarotPack.map((c, n) => METALS.map((metal, t) => { const still = tarot(RAMPS[metal], t as T, ofCard[n]!); return { still: svg(still), scene: svg(played(alone(c.scene), MS) + still) }; }));
const backs = [0, 1, 2, 3].map((n) => METALS.map((metal) => svg(tarotPack[n]!.front(RAMPS[metal]).split('<g class="back" opacity="0">')[1]!.slice(0, -4))));
const flips = tarotPack.map((c) => METALS.map((metal) => svg(played(c.scene, MS) + "<!--base-->" + c.front(RAMPS[metal]))));
const albums = Array.from({ length: 24 }, (_, i) => numberOf(i + 101));
const count = Array.from({ length: 4000 }, (_, i) => numberOf(i + 1)).reduce((all, n) => { all[n]!++; return all; }, Array(9).fill(0) as number[]);
const data = JSON.stringify({ NAMES, LABELS, cards, backs, flips, albums, count: count.map((n) => n / 40), models: [0, 3, 5], frames: MOTIONS.reveal.frames, MS }).replaceAll("</", "<\\/");

writeFileSync(process.argv[2]!, `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>The arcana</title><style>
body{margin:0;background:#131018;color:#f4f0fa;font:16px/1.5 system-ui,sans-serif}main{max-width:1080px;margin:auto;padding:32px 20px 80px}h1{font-size:30px;margin:0 0 4px}h2{font-size:21px;margin:48px 0 4px}p{margin:0 0 16px;color:#b5abc6;max-width:68ch}
.row{display:flex;flex-wrap:wrap;gap:16px}button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}button:focus-visible{outline:2px solid #a238ff;outline-offset:4px;border-radius:12px}figure{margin:0;text-align:center}figcaption{font-size:14px;color:#b5abc6;margin-top:4px}
img{display:block;width:100%}.big img{width:min(28vw,190px)}.nine{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:20px 12px}.few{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px}
.albums{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:10px}.pill{background:#2a2338;border-radius:99px;padding:8px 16px;font-size:15px}.pill[aria-pressed=true]{background:#a238ff}.bar{margin:0 0 18px}
</style></head><body><main><h1>The arcana</h1><p>Touche une carte pour la voir bouger.</p>
<div class="row bar" id="metals"></div>
<h2>L’aperçu en haut de la page Skins</h2><p>Lune, soleil, étoile à neutrons. Un clic relance le mouvement, comme dans l’app : la carte se retourne, montre son dos, puis une autre carte.</p><button class="row big" id="trio" aria-label="Lancer"></button>
<h2>Les neuf cartes</h2><p>Chacune avec son animation seule, sans retournement.</p><div class="row bar"><button class="pill" id="all">Toutes à la fois</button></div><div class="nine" id="nine"></div>
<h2>Les quatre dos</h2><p>Ils remplacent les cercles concentriques. Chaque carte tirée a le sien.</p><div class="few" id="backs"></div>
<h2>Une carte par album</h2><p>Elle vient du numéro du classement et de rien d’autre : retirer le skin puis le remettre redonne la même.</p><div class="row bar"><button class="pill" id="skin" aria-pressed="true">Retirer le skin</button></div><div class="albums" id="albums"></div>
<p id="odds" style="margin-top:16px"></p></main><script>
const D=${data};let metal=0;const $=(id)=>document.getElementById(id);let n=0;
const src=(s)=>"data:image/svg+xml,"+encodeURIComponent(s+"<!--"+(n++)+"-->");
const img=(s,alt)=>{const i=new Image();i.src=src(s);i.alt=alt||"";i.draggable=false;return i};
const playOne=(b)=>{if(b.busy)return;b.busy=true;const i=b.querySelector("img");i.src=src(b.scene());setTimeout(()=>{i.src=src(b.still());b.busy=false},D.MS+80)};
function reveal(i,own,m,drawn,wait){setTimeout(()=>{const base=D.cards[own][m].still;i.src=src(D.flips[drawn][m].replace("<!--base-->",base.replace(/^<svg[^>]*>|<\\/svg>$/g,"")));i.animate(D.frames,{duration:D.MS});setTimeout(()=>{i.src=src(base)},D.MS+100)},wait)}
let turn=0,busy=false;
$("trio").onclick=()=>{if(busy)return;busy=true;[...$("trio").children].forEach((f,k)=>{let d=(turn+k*2)%9;if(d===D.models[k])d=(d+1)%9;reveal(f,D.models[k],k,d,k*80)});turn++;setTimeout(()=>busy=false,D.MS+400)};
function draw(){$("metals").replaceChildren(...D.LABELS.map((l,k)=>{const b=document.createElement("button");b.className="pill";b.textContent=l;b.setAttribute("aria-pressed",k===metal);b.onclick=()=>{metal=k;draw()};return b}));
$("nine").replaceChildren(...D.NAMES.map((name,k)=>{const m=metal,b=document.createElement("button");b.still=()=>D.cards[k][m].still;b.scene=()=>D.cards[k][m].scene;const f=document.createElement("figure"),c=document.createElement("figcaption");c.textContent=name;f.append(img(b.still()),c);b.append(f);b.onclick=()=>playOne(b);b.onpointerenter=(e)=>{if(e.pointerType==="mouse")playOne(b)};return b}));
$("backs").replaceChildren(...["Les yeux fermés","Le disque","Les vagues","Les phases de la lune"].map((name,k)=>{const f=document.createElement("figure"),c=document.createElement("figcaption");c.textContent=name;f.append(img(D.backs[k][metal]),c);return f}));albums()}
let worn=true;function albums(){$("albums").replaceChildren(...D.albums.map((k,i)=>{if(worn)return img(D.cards[k][i%3].still,D.NAMES[k]);const e=img('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><circle cx="48" cy="48" r="38" fill="'+["#f2b93b","#a3b0c2","#4fc9f5"][i%3]+'"/><circle cx="48" cy="48" r="6" fill="#131018"/></svg>');return e}))}
$("skin").onclick=()=>{worn=!worn;$("skin").textContent=worn?"Retirer le skin":"Remettre le skin";albums()};
$("all").onclick=()=>$("nine").querySelectorAll("button").forEach(playOne);
$("trio").append(...D.models.map((k,m)=>img(D.cards[k][m].still,D.NAMES[k])));
$("odds").textContent="Sur 4000 albums : "+D.NAMES.map((x,k)=>x.split(" · ")[1]+" "+D.count[k].toFixed(1).replace(".",",")+" %").join(", ")+".";draw();
</script></body></html>`);
