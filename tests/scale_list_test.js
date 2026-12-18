// Tanpura scale list: tap the scale letter (Tala tab) or the scale part of the full-screen pill. Run: node tests/scale_list_test.js <port> <srl|raga>
const { chromium } = require('playwright'); let bad=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c||x===undefined?'':' '+JSON.stringify(x))); if(!c) bad=1;};
(async()=>{ const [port,app]=[process.argv[2],process.argv[3]];
const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
for(const [W,H] of [[390,844],[360,640]]){
const ctx=await b.newContext({viewport:{width:W,height:H},hasTouch:true,isMobile:true}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:'+port+'/index.html'); await p.waitForTimeout(2500);
const T=W+': ';
await p.evaluate(()=>{ if(typeof goStudio==='function') goStudio('tala'); else go('laya'); }); await p.waitForTimeout(600);
const listInfo=()=>p.evaluate(()=>{ const l=document.getElementById('tpScaleList'); if(!l||getComputedStyle(l).display==='none') return null; const r=l.getBoundingClientRect(); return {n:l.querySelectorAll('.tpsl-row').length, on:(l.querySelector('.on span')||{}).textContent, top:Math.round(r.top), bottom:Math.round(r.bottom), left:Math.round(r.left), right:Math.round(r.right), vh:innerHeight, vw:innerWidth, texts:[...l.querySelectorAll('.tpsl-row')].map(x=>x.textContent.replace('\u2713','')).join(' ')}; });
await p.evaluate(()=>{ document.getElementById('talaTpStrip').scrollIntoView({block:'center'}); }); await p.waitForTimeout(300);
await p.tap('#talaTpScale'); await p.waitForTimeout(300);
let li=await listInfo();
ok(li&&li.n===12,T+'tapping the scale letter opens a list of 12 scales',li);
ok(li&&li.texts==='A# B C C# D D# E F F# G G# A',T+'scale names only, in the arrows order',li&&li.texts);
ok(li&&li.top>=0&&li.bottom<=li.vh&&li.left>=0&&li.right<=li.vw,T+'the list stays on screen',li);
ok(li&&li.on===await p.textContent('#talaTpScale').then(t=>t.trim()),T+'the current scale is marked',li&&li.on);
await p.screenshot({path:`/tmp/rt/sl-${app}-${W}-tab.png`});
// outside tap closes
await p.mouse.click(5,5); await p.waitForTimeout(200); ok(!(await listInfo()),T+'tapping outside closes it');
// pick with tanpura playing
await p.tap('#talaTpPlay'); await p.waitForTimeout(600);
const playing0=await p.evaluate(()=>tpPlaying);
await p.tap('#talaTpScale'); await p.waitForTimeout(300);
await p.tap('.tpsl-row[data-sc="G"]'); await p.waitForTimeout(500);
ok(await p.evaluate(()=>document.getElementById('tpPitch').value==='G' && document.getElementById('talaTpScale').textContent==='G'),T+'picking G sets the scale and the strip shows G');
ok(!(await listInfo()),T+'the list closes after a pick');
ok(playing0 && await p.evaluate(()=>tpPlaying),T+'the Tanpura keeps playing in the new scale');
await p.tap('#talaTpUp'); await p.waitForTimeout(300); ok(await p.evaluate(()=>document.getElementById('tpPitch').value)==='G#',T+'the arrows still work');
await p.tap('#talaTpPlay'); await p.waitForTimeout(400);
// Escape
await p.tap('#talaTpScale'); await p.waitForTimeout(200); await p.keyboard.press('Escape'); await p.waitForTimeout(200); ok(!(await listInfo()),T+'Escape closes it');
// full screen
await p.evaluate(()=>{ document.getElementById('talaPlay').scrollIntoView({block:'center'}); });
if(app==='raga') await p.evaluate(()=>talaPvOpenView()); else await p.tap('#talaPlay');
await p.waitForTimeout(900);
if(!await p.evaluate(()=>document.getElementById('pvTp').offsetParent!==null)){ await p.evaluate(()=>{ if(typeof talaPvOpenView==='function') talaPvOpenView(); }); await p.waitForTimeout(700); }
ok(await p.evaluate(()=>document.getElementById('pvTp').offsetParent!==null),T+'full-screen view is open');
ok(await p.evaluate(()=>/Tanpura/.test(document.getElementById('pvTp').textContent) && /[A-G]#? /.test(document.getElementById('pvTpScale').textContent+' ')),T+'the pill shows Tanpura and the scale as two parts',await p.evaluate(()=>document.getElementById('pvTp').textContent+' | '+document.getElementById('pvTpScale').textContent));
await p.screenshot({path:`/tmp/rt/sl-${app}-${W}-pv.png`});
await p.tap('#pvTpScale'); await p.waitForTimeout(300); li=await listInfo();
ok(li&&li.n===12&&li.top>=0&&li.bottom<=li.vh,T+'the scale part opens the list over the full-screen view',li);
const z=await p.evaluate(()=>{ const l=document.getElementById('tpScaleList'); const r=l.getBoundingClientRect(); const el=document.elementFromPoint(r.left+r.width/2, Math.min(r.top+30, innerHeight-5)); return !!(el&&el.closest('#tpScaleList')); }); ok(z,T+'the list is on top (tappable)');
await p.screenshot({path:`/tmp/rt/sl-${app}-${W}-pvlist.png`});
await p.tap('.tpsl-row[data-sc="F"]'); await p.waitForTimeout(500);
ok(await p.evaluate(()=>document.getElementById('tpPitch').value==='F' && /^F/.test(document.getElementById('pvTpScale').textContent)),T+'picking F updates the pill');
const was=await p.evaluate(()=>tpPlaying); await p.tap('#pvTp'); await p.waitForTimeout(500);
ok(await p.evaluate(w=>tpPlaying!==w,was),T+'the left part still plays and stops the Tanpura');
ok(await p.evaluate(()=>document.getElementById('pvTpW').classList.contains('on')===tpPlaying),T+'the pill highlight follows play state');
ok(errs.length===0,T+'no page errors',errs.slice(0,2));
await ctx.close(); }
await b.close(); process.exit(bad);})();
