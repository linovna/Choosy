import { createRequire } from 'node:module'; const { chromium } = createRequire('/home/linov/choosy/.claude/navigateur/')('playwright');
const [,,f,o,w]=process.argv; const b=await chromium.launch({args:['--no-proxy-server']}); const p=await b.newPage({viewport:{width:+(w||1200),height:600},deviceScaleFactor:2});
await p.goto('file://'+f); await p.evaluate(()=>document.fonts.ready); await p.screenshot({path:o,fullPage:true}); await b.close();
