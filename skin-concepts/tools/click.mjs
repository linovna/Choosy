import { createRequire } from 'node:module'; const { chromium } = createRequire('/home/linov/choosy/.claude/navigateur/')('playwright');
const b=await chromium.launch({args:['--no-proxy-server']}); const p=await b.newPage({viewport:{width:900,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
await p.goto('file://'+process.argv[2]); await p.waitForTimeout(500); await p.screenshot({path:process.argv[3],fullPage:true});
const sec=+process.argv[5]; const shots=[]; await p.locator('button.all').nth(sec).click();
for (let k=0;k<10;k++){ await p.waitForTimeout(k?260:300); shots.push((await p.locator('section').nth(sec).locator('.row').screenshot()).toString('base64')); }
await p.setContent('<body style="margin:0;background:#000">'+shots.map(s=>`<img src="data:image/png;base64,${s}" width=440>`).join('')); await p.setViewportSize({width:900,height:300}); await p.screenshot({path:process.argv[4],fullPage:true}); console.log(errs); await b.close();
