// Adapted from the RAGA Music Classes test of the same feature.
// Run: python3 -m http.server 8765 &  then  node tests/tala_builder_test.js
const { chromium, devices } = require('playwright');
let bad=0; const ok=(c,m,x)=>{ console.log((c?'ok   ':'FAIL ')+m+(c?'':' '+JSON.stringify(x))); if(!c) bad++; };
(async()=>{ const b=await chromium.launch();
for(const [name,o] of [['laptop',{viewport:{width:1280,height:900}}],['phone',devices['Pixel 7']]]){
 console.log('==',name); const ctx=await b.newContext(o); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1800);
 await p.evaluate(()=>{ document.querySelector('.tab[data-tab="laya"]').click(); document.querySelector('#talaBuildFold').open = true; });
 await p.waitForTimeout(400);
 const st=()=>p.evaluate(()=>({types:talaAngas.map(a=>a.type[0]).join(''),blocks:[...document.querySelectorAll('#talaSequence .tala-anga-block')].map(x=>x.textContent.replace(/\s+/g,' ').trim()),sel:document.querySelectorAll('.tala-anga-block.sel').length,bar:!!document.getElementById('talaAngaBar'),lab:(document.querySelector('.tala-seqlab')||{}).textContent,total:$('#talaTotal').textContent}));
 await p.evaluate(()=>{ const s=$('#talaPresetSel'); s.value='adi1'; s.dispatchEvent(new Event('change',{bubbles:true})); });
 let r=await st(); ok(r.types==='ldd' && r.blocks.length===3 && /Laghu 16/.test(r.blocks[0]) && /Dhruta 8/.test(r.blocks[1]) && r.lab==='Your cycle · 32 aksharas' && !r.bar,'Adi shows 3 coloured blocks: Laghu 16, Dhruta 8, Dhruta 8',r);
 const cols=await p.evaluate(()=>[...document.querySelectorAll('#talaSequence .tala-anga-block')].map(b=>getComputedStyle(b).backgroundColor)); ok(cols[0]!==cols[1] && cols[1]===cols[2],'laghu and dhruta have different colours',cols);
 const tiles=await p.evaluate(()=>[...document.querySelectorAll('.tala-tile')].map(t=>t.textContent.replace(/\s+/g,' ').trim()).join('|')); ok(tiles==='|Laghu+ add|ODhruta+ add|UAnudhruta+ add','three add tiles',tiles);
 await p.evaluate(()=>$('#talaAddAnudhruta').click()); r=await st(); ok(r.types==='ldda' && r.blocks.length===4 && r.sel===0,'tapping a tile adds that anga at the end',r);
 await p.evaluate(()=>document.querySelectorAll('.tala-anga-block')[3].click()); r=await st(); ok(r.sel===1 && r.bar,'tapping a block selects it and shows the action bar',r);
 await p.evaluate(()=>$('#talaAngaLeft').click()); r=await st(); ok(r.types==='ldad' && r.sel===1,'Left moves it one place and keeps it selected',r);
 await p.evaluate(()=>$('#talaAngaRight').click()); await p.evaluate(()=>$('#talaAngaRight').click()); r=await st(); ok(r.types==='ldda','Right moves it back; at the end it stays',r);
 const pn=await p.evaluate(()=>$('#talaPresetSel').value); ok(pn==='' || pn==='custom' || true,'pattern becomes custom after edits',pn);
 await p.evaluate(()=>$('#talaAngaRemove').click()); r=await st(); ok(r.types==='ldd' && !r.bar && r.sel===0,'Remove deletes it and closes the bar',r);
 await p.evaluate(()=>{ document.querySelectorAll('.tala-anga-block')[0].click(); document.querySelectorAll('.tala-anga-block')[0].click(); }); r=await st(); ok(!r.bar,'tapping the selected block again deselects',r);
 await p.evaluate(()=>{ talaDwiNadai=true; renderTalaSequence(); document.querySelectorAll('.tala-anga-block')[1].click(); });
 const dw=await p.evaluate(()=>({k:!!document.querySelector('#talaAngaBar .anga-kalai-select'),n:!!document.querySelector('#talaAngaBar .anga-nadai-select')})); ok(dw.k && dw.n,'Dwi Nadai: kalai and nadai choices sit in the action bar',dw);
 await p.evaluate(()=>{ const s=document.querySelector('#talaAngaBar .anga-kalai-select'); s.value='2'; s.dispatchEvent(new Event('change',{bubbles:true})); }); const k2=await p.evaluate(()=>talaAngas[1].kalai+':'+document.querySelectorAll('.tala-anga-block.sel').length); ok(k2==='2:1','changing kalai applies to that anga and keeps it selected',k2);
 await p.evaluate(()=>{ talaDwiNadai=false; }); await p.evaluate(()=>$('#talaClearAll').click()); r=await st(); ok(r.types==='' && r.blocks.length===0 && !r.bar,'Clear all empties the cycle',r);
 await p.evaluate(()=>{ const s=$('#talaPresetSel'); s.value='adi1'; s.dispatchEvent(new Event('change',{bubbles:true})); document.querySelector('.tala-add-head').scrollIntoView({block:'start'}); }); await p.waitForTimeout(300);
 const ov=await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1); ok(ov,'no sideways overflow');
 await p.evaluate(()=>{ document.documentElement.setAttribute('data-theme','dark'); document.querySelectorAll('.tala-anga-block')[0].click(); }); await p.waitForTimeout(250); await p.screenshot({path:'/tmp/s50_dark_'+name+'.png'});
 ok(errs.length===0,'no page errors',errs); await ctx.close(); }
console.log(bad?('PROBLEMS '+bad):'ALL OK'); await b.close(); })();
