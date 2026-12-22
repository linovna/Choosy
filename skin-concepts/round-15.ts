/** Fifteenth round for Lino: the neutron star, whose beams no longer jump: looping, slowed down, or held at any moment. */
import { writeFileSync } from "node:fs";
import { tarot, tarotPack } from "@/lib/trophies/arcana";
import { RAMPS } from "@/lib/trophies/draw";
import { MOTIONS } from "@/lib/trophies/motions";
import { played } from "@/lib/trophies/scene";

const { ms: MS, frames } = MOTIONS.reveal;
const { drawn: _d, back: _b, ...alone } = tarotPack[5]!.scene;
const metals = (["gold", "platinum", "diamond"] as const).map((metal) => {
  const front = tarotPack[5]!.front(RAMPS[metal]);
  let r = 1;
  while (!front.includes(tarot(RAMPS[metal], 0, r))) r++;
  return { still: tarot(RAMPS[metal], 0, r), front };
});
const data = JSON.stringify({ metals, alone: played(alone, MS), turn: played(tarotPack[5]!.scene, MS), moon: tarot(RAMPS.gold, 0), frames, MS }).replaceAll("</", "<\\/");

writeFileSync(process.argv[2]!, `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>L’étoile à neutrons</title><style>
body{margin:0;background:#131018;color:#f4f0fa;font:16px/1.5 system-ui,sans-serif}main{max-width:900px;margin:auto;padding:32px 20px 80px}h1{font-size:30px;margin:0 0 4px}h2{font-size:21px;margin:48px 0 4px}p{margin:0 0 16px;color:#b5abc6;max-width:62ch}
button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}:focus-visible{outline:2px solid #a238ff;outline-offset:4px;border-radius:12px}
.bar{display:flex;flex-wrap:wrap;gap:10px 28px}.group{display:flex;gap:6px;flex-wrap:wrap}.pill{background:#2a2338;border-radius:99px;padding:8px 16px;font-size:15px}.pill[aria-pressed=true]{background:#a238ff}
#big{width:min(100%,560px);margin:8px auto 0}#big svg{display:block;width:100%}label{display:block;color:#b5abc6;font-size:15px}input{width:100%;height:32px;accent-color:#a238ff}
#app{display:flex;align-items:center;gap:36px;flex-wrap:wrap}#app img{display:block;width:100%}#app button:first-child{width:200px}#app button:last-child{width:64px}
</style></head><body><main><h1>L’étoile à neutrons</h1><p>Les faisceaux partent de la surface de l’étoile : ils passent derrière elle et ressortent sans saut.</p>
<div class="bar"><div class="group" id="speed"></div><div class="group" id="metals"></div></div><div id="big"></div><label>Fais glisser pour t’arrêter sur un moment<input type="range" id="at" min="0" max="1000" value="0"></label>
<h2>Dans l’app</h2><p>Survole ou touche : la carte de la lune se retourne et tire l’étoile à neutrons.</p><div id="app"><button aria-label="Grande carte"><img alt=""></button><button aria-label="Petite carte"><img alt=""></button></div></main><script>
const D=${data},$=(id)=>document.getElementById(id),wrap=(s)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">'+s+"</svg>";
let metal=0,speed=1,t=0,last=0,n=0,svg,motions;
/** One clock for the whole drawing: its styles and its lines never part. */
const show=()=>{svg.setCurrentTime(t/1000);motions.forEach(a=>a.currentTime=t);$("at").value=t/D.MS*1000};
const draw=()=>{$("big").innerHTML=wrap(D.alone+D.metals[metal].still);svg=$("big").firstChild;svg.pauseAnimations();motions=svg.getAnimations({subtree:true});motions.forEach(a=>a.pause());show()};
const pills=(id,labels,get,set)=>{const go=()=>$(id).replaceChildren(...labels.map(([l,v])=>{const b=document.createElement("button");b.className="pill";b.textContent=l;b.setAttribute("aria-pressed",v===get());b.onclick=()=>{set(v);go()};return b}));go();return go};
const speeds=pills("speed",[["Vitesse réelle",1],["Ralenti × 4",.25],["Pause",0]],()=>speed,v=>speed=v);pills("metals",[["Or",0],["Platine",1],["Diamant",2]],()=>metal,v=>{metal=v;draw()});
$("at").oninput=()=>{t=$("at").value/1000*D.MS;speed=0;speeds();show()};
draw();requestAnimationFrame(function tick(now){if(speed&&last){t=(t+Math.min(100,now-last)*speed)%D.MS;show()}last=now;requestAnimationFrame(tick)});
const src=(s)=>"data:image/svg+xml,"+encodeURIComponent(wrap(s)+"<!--"+(n++)+"-->");
document.querySelectorAll("#app button").forEach(b=>{const i=b.firstChild;i.src=src(D.moon);const play=()=>{if(b.busy)return;b.busy=true;i.src=src(D.turn+D.moon+D.metals[0].front);i.animate(D.frames,{duration:D.MS});setTimeout(()=>{i.src=src(D.moon);b.busy=false},D.MS+80)};b.onclick=play;b.onpointerenter=e=>{if(e.pointerType==="mouse")play()}});
</script></body></html>`);
