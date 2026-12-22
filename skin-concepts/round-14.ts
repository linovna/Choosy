/** Fourteenth round for Lino: the four backs of the arcana, turning as in the app, to choose one; and the new motions of V, VI, VIII and of the owl. */
import { writeFileSync } from "node:fs";
import { SKINS, trophyScene, trophyUrl } from "@/lib/trophies";
import { tarot, tarotPack } from "@/lib/trophies/arcana";
import { RAMPS } from "@/lib/trophies/draw";
import { MOTIONS } from "@/lib/trophies/motions";
import { played, type Scene } from "@/lib/trophies/scene";

const METALS = ["gold", "platinum", "diamond"] as const;
type T = 0 | 1 | 2;
const { ms: MS, frames } = MOTIONS.reveal;
const BACK = '<g class="back" opacity="0">';
const svg = (content: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${content}</svg>`;
const numberOf = (ranking: number) => { const own = tarot(RAMPS.gold, 0, ranking); return tarotPack.findIndex((c) => c.front(RAMPS.gold).includes(own)); };
const ofCard = tarotPack.map((_, n) => { let r = 1; while (numberOf(r) !== n) r++; return r; });
const alone = ({ drawn: _d, back: _b, ...scene }: Scene) => scene;
/** By card then metal: at rest; what it does, alone; what it lays over another as this one turns, its back left out. */
const cards = tarotPack.map((c, n) => METALS.map((metal, t) => ({ still: tarot(RAMPS[metal], t as T, ofCard[n]!), motion: played(alone(c.scene), MS), turn: played(c.scene, MS), front: c.front(RAMPS[metal]).split(BACK)[0]! })));
const backs = [0, 1, 2, 3].map((n) => METALS.map((metal) => tarotPack[n]!.front(RAMPS[metal]).split(BACK)[1]!.slice(0, -4)));
const inside = (url: string) => decodeURIComponent(url.split(",").slice(1).join(","));
const owl = METALS.map((metal) => ({ still: inside(trophyUrl("owl", metal)!), scene: inside(trophyScene("owl", metal, 0, SKINS.owl)!) }));
const OWL = MOTIONS.spread;
const data = JSON.stringify({ cards, backs, owl, owlFrames: OWL.frames, owlMs: OWL.ms, frames, MS, models: [0, 1, 6] }).replaceAll("</", "<\\/");

writeFileSync(process.argv[2]!, `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Les quatre dos</title><style>
body{margin:0;background:#131018;color:#f4f0fa;font:16px/1.5 system-ui,sans-serif}main{max-width:1100px;margin:auto;padding:32px 20px 90px}h1{font-size:30px;margin:0 0 4px}h2{font-size:21px;margin:56px 0 4px}p{margin:0 0 16px;color:#b5abc6;max-width:68ch}
button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}:focus-visible{outline:2px solid #a238ff;outline-offset:4px;border-radius:12px}img{display:block;width:100%}
.bar{display:flex;flex-wrap:wrap;gap:10px 28px;margin:0 0 18px}.group{display:flex;gap:6px;flex-wrap:wrap}.pill{background:#2a2338;border-radius:99px;padding:8px 16px;font-size:15px}.pill[aria-pressed=true]{background:#a238ff}
.four{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}figure{margin:0;text-align:center}figcaption{font-size:15px;margin-top:6px}@media(max-width:640px){.four{grid-template-columns:repeat(2,1fr)}}
.hand{position:relative;aspect-ratio:1;transform-style:preserve-3d}.hand img{position:absolute;inset:0;backface-visibility:hidden}.hand img+img{transform:rotateY(180deg)}.space{perspective:900px}
input[type=range]{width:100%;accent-color:#a238ff;margin:18px 0 0;height:28px}
.head{display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap;background:#0e0b13;border-radius:20px;padding:22px 26px}.head b{font-size:26px}.trio{display:flex;gap:12px}.trio img{width:min(26vw,128px)}
.covers{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:18px;margin-top:18px}.cover{position:relative;aspect-ratio:1;border-radius:14px;display:block;width:100%}.disc{position:absolute;right:8px;bottom:8px;width:44px;height:44px;border-radius:50%;background:#0e0b13;display:grid;place-items:center;box-shadow:0 6px 14px #0008}.disc img{width:88%}
</style></head><body><main><h1>Les quatre dos en mouvement</h1><p>La carte se retourne exactement comme dans l’app, en boucle. Le dos se voit deux fois : à l’aller et au retour.</p>
<div class="bar"><div class="group" id="speed"></div><div class="group" id="metals"></div></div><div class="four" id="four"></div>
<h2>Retourne-les à la main</h2><p>Fais glisser le curseur pour t’arrêter où tu veux.</p><div class="four space" id="hands"></div><input type="range" id="angle" min="0" max="360" value="150" aria-label="Angle des cartes">
<h2>Dans l’app</h2><p>Choisis un dos, puis survole ou touche les cartes.</p><div class="bar"><div class="group" id="pick"></div></div>
<div class="head"><b>Collection</b><button class="trio" id="trio" aria-label="Lancer les trois"></button></div><div class="covers" id="covers"></div>
<h2>Les nouvelles animations</h2><p>Survole ou touche pour rejouer. Le hibou a retrouvé son cou.</p><div class="four" id="motions"></div></main><script>
const D=${data},$=(id)=>document.getElementById(id),NAMES=["Les yeux fermés","Le disque","Les vagues","Les phases de la lune","Au hasard"];
let metal=0,slow=1,chosen=0,n=0;const wrap=(s)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">'+s+"</svg>";
const src=(s)=>"data:image/svg+xml,"+encodeURIComponent(s+"<!--"+(n++)+"-->");
const img=(s)=>{const i=new Image();i.src=src(s);i.alt="";i.draggable=false;return i};
const still=(c,m)=>wrap(D.cards[c][m].still);
/** The turn of the app: card \`own\` turns, its back shows, then card \`drawn\`, and back. */
function reveal(i,own,m,drawn,back,k=1,wait=0){if(i.busy)return;i.busy=true;setTimeout(()=>{const c=D.cards[drawn][m];i.src=src(wrap(c.turn.replaceAll(D.MS+"ms",D.MS*k+"ms")+D.cards[own][m].still+c.front+'<g class="back" opacity="0">'+D.backs[back][m]+"</g>"));i.turning=i.animate(D.frames,{duration:D.MS*k});i.timer=setTimeout(()=>{i.src=src(still(own,m));i.busy=false},D.MS*k+80)},wait)}
const pills=(id,labels,get,set)=>{const draw=()=>$(id).replaceChildren(...labels.map((l,k)=>{const b=document.createElement("button");b.className="pill";b.textContent=l;b.setAttribute("aria-pressed",k===get());b.onclick=()=>{set(k);draw()};return b}));draw()};
const figure=(node,name)=>{const f=document.createElement("figure"),c=document.createElement("figcaption");c.textContent=name;f.append(node,c);return f};
let loop,round=0;const SHOW=[[0,4],[1,5],[6,7],[3,2]];
function four(){clearTimeout(loop);$("four").querySelectorAll("img").forEach(i=>{i.turning?.cancel();clearTimeout(i.timer)});const list=D.backs.map(()=>img(still(0,metal)));$("four").replaceChildren(...list.map((i,k)=>figure(i,NAMES[k])));const go=()=>{const [own,drawn]=SHOW[round++%SHOW.length];list.forEach((i,k)=>reveal(i,own,metal,drawn,k,slow));loop=setTimeout(go,D.MS*slow+700)};list.forEach(i=>i.src=src(still(SHOW[round%4][0],metal)));loop=setTimeout(go,500);
$("hands").replaceChildren(...D.backs.map((b,k)=>{const h=document.createElement("div");h.className="hand";h.append(img(still(D.models[k%3],metal)),img(wrap(b[metal])));return figure(h,NAMES[k])}));turn();
$("motions").replaceChildren(...[[7,"VIII · Amoureux"],[4,"V · Étoile"],[5,"VI · Étoile à neutrons"],[-1,"Night owl"]].map(([c,name])=>{const b=document.createElement("button"),o=D.owl[metal],i=img(c<0?o.still:still(c,metal));b.append(i);b.style.overflow="visible";if(c<0)b.style.padding="0 20%",b.style.boxSizing="border-box";b.style.width="100%";
const play=()=>{if(b.busy)return;b.busy=true;const ms=c<0?D.owlMs:D.MS;i.src=src(c<0?o.scene:wrap(D.cards[c][metal].motion+D.cards[c][metal].still));if(c<0){i.style.scale=1+2*(8/24);i.animate(D.owlFrames,{duration:ms})}setTimeout(()=>{i.src=src(c<0?o.still:still(c,metal));i.style.scale="";b.busy=false},ms+80)};b.onclick=play;b.onpointerenter=(e)=>{if(e.pointerType==="mouse")play()};return figure(b,name)}))}
function turn(){document.querySelectorAll(".hand").forEach(h=>h.style.transform="rotateY("+$("angle").value+"deg)")}$("angle").oninput=turn;
let step=0;const backOf=(k)=>chosen===4?Math.floor(Math.random()*4):chosen;const drawnFor=(own)=>{let d=step++%7;if(d===own)d=step++%7;return d};
const trio=D.models.map((c,m)=>img(still(c,m)));$("trio").append(...trio);const playTrio=()=>trio.forEach((i,m)=>reveal(i,D.models[m],m,drawnFor(D.models[m]),backOf(),1,m*80));$("trio").onclick=playTrio;$("trio").onpointerenter=(e)=>{if(e.pointerType==="mouse")playTrio()};
["#ff5f6d,#ffc371","#1f4037,#99f2c8","#654ea3,#eaafc8","#0f2027,#2c7da0","#c94b4b,#4b134f","#f7971e,#ffd200"].forEach((g,k)=>{const b=document.createElement("button"),d=document.createElement("span"),own=[3,4,2,8,5,7][k],i=img(still(own,k%3));b.className="cover";b.style.background="linear-gradient(135deg,"+g+")";b.setAttribute("aria-label","Album "+(k+1));d.className="disc";d.append(i);b.append(d);const play=()=>reveal(i,own,k%3,drawnFor(own),backOf());b.onclick=play;b.onpointerenter=(e)=>{if(e.pointerType==="mouse")play()};$("covers").append(b)});
pills("speed",["Vitesse réelle","Ralenti × 3"],()=>slow===1?0:1,k=>{slow=k?3:1;four()});pills("metals",["Or","Platine","Diamant"],()=>metal,k=>{metal=k;four()});pills("pick",NAMES,()=>chosen,k=>{chosen=k;setTimeout(playTrio,50)});four();
</script></body></html>`);
