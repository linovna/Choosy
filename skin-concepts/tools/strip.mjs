// strip.mjs <json list of {ms,svg}> <png> <t0,t1,...> <width> : each drawing frozen at these parts of its scene
import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs'; const { chromium } = createRequire('/home/linov/choosy/.claude/navigateur/')('playwright');
const [json,png,ts,w='200',per='6']=process.argv.slice(2); let list=JSON.parse(readFileSync(json)); if(!Array.isArray(list)) list=[list];
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:w*per,height:2600}});
await p.setContent('<body style="margin:0;background:#3a3644;font-size:0">'+list.flatMap(({svg,ms})=>ts.split(',').map(t=>`<iframe data-t="${t*ms}" style="border:0;width:${w}px;height:${w}px" srcdoc="${('<body style=margin:0>'+svg).replaceAll('&','&amp;').replaceAll('"','&quot;')}"></iframe>`)).join(''));
await p.waitForTimeout(700); await p.evaluate(()=>document.querySelectorAll('iframe').forEach(f=>{f.contentDocument.getAnimations().forEach(a=>{a.pause();a.currentTime=+f.dataset.t});const v=f.contentDocument.querySelector('svg');v.pauseAnimations();v.setCurrentTime(f.dataset.t/1000)}));
await p.waitForTimeout(200); await p.screenshot({path:png,fullPage:true}); await b.close();
