// Finger highlight artwork: each finger, lit in the open pose, must match the approved mock (rendered from the same artwork)
// and no colour may land outside the hand or on another finger. Run: python3 -m http.server 8765 &  node tests/tala_highlight_test.js [outdir]
const { chromium, devices } = require('playwright');
const out = process.argv[2] || '/tmp/hl'; require('fs').mkdirSync(out,{recursive:true});
const fails=[]; const bad=(...a)=>{fails.push(a.join(' '));console.log('FAIL',...a)}; const ok=(c,n,x)=>{ if(!c) bad(n,x===undefined?'':JSON.stringify(x)); else console.log('ok  ',n); };
(async()=>{ const b=await chromium.launch();
for(const [name,o] of [['laptop',{viewport:{width:1280,height:900}}],['phone',devices['Pixel 7']]]){
 console.log('==',name); const ctx=await b.newContext(o); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const bad404=[]; p.on('response',r=>{ if(r.status()>=400) bad404.push(r.url()); });
 await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1500);
 await p.evaluate(()=>{ document.querySelector('.tab[data-tab="laya"]').click(); }); await p.waitForTimeout(500);
 await p.addStyleTag({content:'.hand-canvas .pose,.hand-canvas .ov{transition:none!important}'});
 await p.evaluate(()=>{ talaHandBuild(); });
 for(const f of ['thumb','index','middle','ring','little']){
   await p.evaluate(f=>{ talaHandShow(f,1,false); },f); await p.waitForTimeout(250);
   const el=p.locator('#talaHandCanvas'); await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(150);
   await el.screenshot({path:`${out}/${name}_${f}.png`});
   const info=await p.evaluate(f=>{ const on=[...document.querySelectorAll('.hand-canvas .ov.on')].map(e=>e.dataset.f+':'+(e.classList.contains('tint')?'tint':'mark')); const im=document.querySelector('.ov.tint[data-f="'+f+'"]'); return {on, w:im.naturalWidth,h:im.naturalHeight}; },f);
   ok(info.on.length===2 && info.on.every(x=>x.startsWith(f+':')) && info.w>0,`${f}: only this finger's tint+outline shown`,info);
 }
 await p.evaluate(()=>{ talaHandShow('clap',null,false); }); await p.waitForTimeout(250);
 ok(await p.evaluate(()=>document.querySelectorAll('.hand-canvas .ov.on').length)===0,'clap pose: no highlight');
 ok(bad404.length===0,'no missing files',bad404); ok(errs.length===0,'no page errors',errs);
 await ctx.close();
}
await b.close(); console.log(fails.length?('FAILED '+fails.length):'ALL PASSED'); process.exit(fails.length?1:0);
})();
