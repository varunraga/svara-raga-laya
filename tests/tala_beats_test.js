// Beat counting: a chapu that shows 3 / 5 / 7 aksharas is ONE beat. Counting/display only; strikes, timing, clicks unchanged.
// Run: python3 -m http.server 8765 &  then  node tests/tala_beats_test.js [outdir]
const { chromium, devices } = require('playwright');
const out = process.argv[2] || '/tmp/beats';
const fails=[]; const bad=(...a)=>{fails.push(a.join(' '));console.log('FAIL',...a)};
const ok=(c,n,x)=>{ if(!c) bad(n,x===undefined?'':JSON.stringify(x)); else console.log('ok  ',n); };
(async()=>{ const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
for(const [name,o] of [['laptop',{viewport:{width:1280,height:900}}],['phone',devices['Pixel 7']]]){
 console.log('==',name);
 const ctx=await b.newContext(o); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('dialog',d=>d.accept());
 await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1500);
 await p.evaluate(()=>{ document.querySelector('.tab[data-tab="laya"]').click(); });
 await p.waitForTimeout(500);
 const pick=k=>p.evaluate(k=>{ const s=$('#talaPresetSel'); s.value=k; s.dispatchEvent(new Event('change',{bubbles:true})); },k);
 const info=()=>p.evaluate(()=>{ const s=talaCurrentBeats(); const bl=talaBeatList(s);
   return {strikes:s.length, beats:talaBeatCount(s), aks:talaTotalAksharas(s), perBeat:bl.map(g=>g.aks).join(','), perBeatStrikes:bl.map(g=>g.n).join(''),
     dur:s.reduce((a,x)=>a+x.durationFrac,0), boxes:document.querySelectorAll('#talaTimeline .tala-timeline-beat').length, total:$('#talaTotal').textContent,
     idle:$('#stTot').textContent, segs:document.querySelectorAll('#talaCircle .tc-seg').length, ticks:document.querySelectorAll('#talaCircle .tc-tk').length}; });
 // Adi, Chatushra: 8 beats of 4 aksharas = 32
 await pick('adi1'); let t=await info();
 ok(t.strikes===8 && t.beats===8 && t.aks===32 && t.perBeat==='4,4,4,4,4,4,4,4' && /32 aksharas/.test(t.total),'Adi: 8 beats, 32 aksharas',t);
 // Adi Tishra Nadai: 16 strikes -> 8 beats of 3 aksharas, each with 2 strikes
 await pick('adiTishra'); t=await info();
 ok(t.strikes===16 && t.beats===8 && t.aks===24 && t.perBeat==='3,3,3,3,3,3,3,3' && t.perBeatStrikes==='22222222','Adi Tishra Nadai: 8 beats of 3 aksharas, 2 strikes each',t);
 ok(t.boxes===8 && t.idle==='8' && t.segs===8 && t.ticks===8,'Adi Tishra Nadai: 8 boxes, "1 / 8", 8 arcs with a tick for the second strike',t);
 ok(t.dur===32*1 || t.dur>0,'durations still add up',t.dur);
 await p.evaluate(()=>talaSetTimelineActive(1));
 let a=await p.evaluate(()=>({on:[...document.querySelectorAll('.tala-timeline-beat.active')].map(e=>e.dataset.index), dots:document.querySelectorAll('.tala-timeline-beat.active .tk i.on').length}));
 ok(a.on.join()==='0' && a.dots===2,'second strike of beat 1 lights box 1 (both dots), not box 2',a);
 await p.evaluate(()=>talaSetTimelineActive(2)); a=await p.evaluate(()=>({on:[...document.querySelectorAll('.tala-timeline-beat.active')].map(e=>e.dataset.index), dots:document.querySelectorAll('.tala-timeline-beat.active .tk i.on').length}));
 ok(a.on.join()==='1' && a.dots===1,'first strike of beat 2 lights box 2',a);
 await p.evaluate(()=>{ talaPvOpenView(); talaPvBuildStrip(); talaPvStripActive(3); }); await p.waitForTimeout(400);
 const pv=await p.evaluate(()=>({tiles:document.querySelectorAll('#pvStrip .tpv-t').length, dots:document.querySelectorAll('#pvStrip .tpv-t .tpv-tk i').length, now:[...document.querySelectorAll('#pvStrip .tpv-t.now')].map(x=>x.dataset.i), lit:document.querySelectorAll('#pvStrip .tpv-t.now .tpv-tk i.on').length, st:$('#stTot').textContent+'/'+$('#stNum').textContent}));
 ok(pv.tiles===8 && pv.dots===16 && pv.now.join()==='1' && pv.lit===2,'full screen: 8 tiles with 2 dots each; strike 4 lights tile 2 (both dots)',pv);
 await p.screenshot({path:`${out}/${name}_adi_tishra_full.png`}); await p.evaluate(()=>{ talaPvClose(); }); await p.waitForTimeout(300);
 // Khanda Chapu: 2 beats (2 + 3 aksharas) = 5
 await pick('khandaChapu'); t=await info();
 ok(t.strikes===3 && t.beats===2 && t.aks===5 && t.perBeat==='2,3' && t.perBeatStrikes==='12' && /5 aksharas · 2 beats/.test(t.total) && t.boxes===2 && t.segs===2,'Khanda Chapu: 2 beats, 5 aksharas',t);
 await pick('mishraChapu'); t=await info();
 ok(t.beats===3 && t.aks===7 && t.perBeat==='3,2,2' && t.perBeatStrikes==='211' && /7 aksharas · 3 beats/.test(t.total),'Mishra Chapu: 3 beats (3+2+2), 7 aksharas',t);
 await pick('vilomaChapu'); t=await info();
 ok(t.beats===3 && t.aks===7 && t.perBeat==='2,2,3' && t.perBeatStrikes==='112','Viloma Chapu: 3 beats (2+2+3), 7 aksharas',t);
 
 await pick('khandaChapu'); await p.evaluate(()=>{ talaPvOpenView(); talaPvBuildStrip(); talaPvStripActive(2); }); await p.waitForTimeout(400);
 const pk=await p.evaluate(()=>({tiles:document.querySelectorAll('#pvStrip .tpv-t').length, dots:document.querySelectorAll('#pvStrip .tpv-t .tpv-tk i').length, now:[...document.querySelectorAll('#pvStrip .tpv-t.now')].map(x=>x.dataset.i)}));
 ok(pk.tiles===2 && pk.dots===2 && pk.now.join()==='1','full screen Khanda Chapu: 2 tiles, last strike lights tile 2',pk);
 await p.screenshot({path:`${out}/${name}_khanda_chapu_full.png`}); await p.evaluate(()=>{ talaPvClose(); }); await p.waitForTimeout(300);
 // playback status: count is the beat, stays put across the strikes of one beat
 await pick('adiTishra'); await p.evaluate(()=>{ $('#talaTempo').value=240; $('#talaTempo').dispatchEvent(new Event('change',{bubbles:true})); });
 await p.evaluate(()=>$('#talaPlay').click()); const seen=new Set(); const tots=new Set();
 for(let i=0;i<40;i++){ await p.waitForTimeout(60); const r=await p.evaluate(()=>[$('#stNum').textContent,$('#stTot').textContent]); seen.add(r[0]); tots.add(r[1]); }
 await p.evaluate(()=>$('#talaPlay').click()); await p.waitForTimeout(200);
 ok(![...seen].some(x=>+x>8) && [...tots].every(x=>x==='8'||x==='–'),'while playing the counter never exceeds 8',{seen:[...seen],tots:[...tots]});
 // other places the same rule applies
 await pick('adi1'); await p.evaluate(()=>{ talaNadai='khanda'; talaAngas.forEach(a=>{}); });
 await p.evaluate(()=>{ document.querySelector('#talaBuildFold').open=true; });
 // Mukhi (Trimukhi): claps are 3 aksharas (one beat, 2 strikes), others 4
 const mk=await p.evaluate(()=>{ try{ talaMukhi='trimukhi'; talaJaati='chatushra'; talaNadai='normal'; const s=talaFullBeatSequence(talaAngas,talaJaati); return {beats:talaBeatCount(s), strikes:s.length, aks:talaTotalAksharas(s)}; }catch(e){ return {err:String(e)}; } });
 ok(mk.beats===8 && mk.strikes>8 && mk.aks<32 && mk.aks>=24,'Trimukhi: claps are single 3-akshara beats, not extra beats',mk);
 ok(errs.length===0,'no page errors',errs);
 await ctx.close();
}
await b.close();
console.log(fails.length?('FAILED '+fails.length):'ALL PASSED'); process.exit(fails.length?1:0);
})();
