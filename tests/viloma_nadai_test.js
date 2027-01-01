// Viloma nadai (2+2+3) beside Mishra (3+2+2) in Nadai and Dwi Nadai, not in Mukhi; the status card shows the tempo with BPM and no cycle number.
// The same file works in Svara Raga Laya and RAGA Music Classes.  node tests/viloma_nadai_test.js <port>
const { chromium } = require('playwright');
(async()=>{
  const port = process.argv[2] || 8765, b = await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}); let bad = 0;
  const ok = (c, t, x)=>{ if(!c) bad++; console.log((c ? 'PASS ' : 'FAIL ')+t+(c ? '' : ' '+JSON.stringify(x))); };
  for(const W of [360, 1280]){
    const ctx = await b.newContext({viewport:{width:W, height:760}}), p = await ctx.newPage(), errs = []; p.on('pageerror', e=>errs.push(e.message));
    await p.goto('http://localhost:'+port+'/index.html'); await p.waitForTimeout(2200);
    await p.evaluate(()=>{ if(typeof goStudio==='function') goStudio('tala'); else go('laya'); }); await p.waitForTimeout(500);
    const r = await p.evaluate(()=>{
      const set = (id, v)=>{ const e = $('#'+id); e.value = v; e.dispatchEvent(new Event('change', {bubbles:true})); }, out = {};
      const d = ()=>{ const s = talaCurrentBeats(), one = s.filter(x=>x.beatNo===0); return {name:talaPatternName(), beats:talaBeatCount(s), aks:talaTotalAksharas(s), split:one.map(x=>x.durationFrac/2).join('+'), same:one.every(x=>x.gesture===one[0].gesture), ms:one.reduce((a,x)=>a+x.durationFrac, 0)*talaTempoMs()}; };
      set('talaPresetSel', 'adi1'); $('#talaBuildFold').open = true;
      const chip = v=>$('#tbNadai .tb-chip[data-v="'+v+'"]');
      chip('mishra').click(); out.m = d(); chip('viloma').click(); out.v = d(); out.on = chip('viloma').classList.contains('on'); out.cur = $('#tbNadaiCur').textContent; out.sum = $('#tbSumT').textContent; out.sub = talaPvSub();
      out.row = [chip('mishra').getBoundingClientRect(), chip('viloma').getBoundingClientRect()].map(q=>[Math.round(q.top), Math.round(q.left)]);
      out.fit = [...document.querySelectorAll('#tbNadai .tb-chip')].every(e=>e.scrollWidth<=e.clientWidth+1);
      out.mukhi = [...document.querySelectorAll('#tbMukhi .tb-chip')].map(e=>e.textContent).join(',');
      const fp = talaPatternFp({type:'suladi', chapuPreset:'', jaati:'chatushra', kalai:1, nadai:'viloma', dwiNadai:false, mukhi:'off', angas:talaAngas}); out.fp = /viloma/.test(fp);
      set('talaNadai', 'normal'); set('talaDwiNadaiBtn', 'yes'); document.querySelectorAll('#talaSequence .tala-anga-block')[1].click();
      const q = document.querySelector('.anga-nadai-select'); out.dwiOpts = [...q.options].map(o=>o.value).join(); q.value = 'viloma'; q.dispatchEvent(new Event('change', {bubbles:true}));
      const s = talaCurrentBeats(); out.dwi = s.filter(x=>x.angaIdx===1 && x.beatIdxInAnga===0).map(x=>x.durationFrac/2).join('+'); out.dwiAks = talaTotalAksharas(s); set('talaDwiNadaiBtn', 'no');
      return out; });
    const w = W+' px: ';
    ok(r.m.split==='1+2+2+2' && r.m.aks===56 && r.m.beats===8, w+'Mishra is unchanged: 3+2+2 (1+2, 2, 2), 8 beats, 56 aksharas', r.m);
    ok(r.v.split==='2+2+1+2' && r.v.aks===56 && r.v.beats===8 && r.v.same, w+'Viloma is 2+2+3 (2, 2, 1+2), same gesture, 8 beats, 56 aksharas', r.v);
    ok(Math.abs(r.v.ms-r.m.ms)<0.01, w+'a Viloma beat takes the same time as a Mishra beat', [r.v.ms, r.m.ms]);
    ok(r.on && r.cur==='Viloma' && /Viloma nadai/.test(r.sum) && /Viloma nadai/.test(r.sub) && r.v.name==='Adi (Viloma Nadai)', w+'named Viloma everywhere', r);
    ok(r.row[0][0]===r.row[1][0] && r.row[1][1]>r.row[0][1], w+'Viloma stands right beside Mishra', r.row); ok(r.fit, w+'every Nadai button fits its words');
    ok(/Saptamukhi$/.test(r.mukhi) && !/iloma/.test(r.mukhi), w+'Mukhi has no Viloma', r.mukhi); ok(r.fp, w+'a saved tala keeps Viloma');
    ok(r.dwiOpts==='normal,tishra,khanda,mishra,viloma' && r.dwi==='2+2+1+2' && r.dwiAks===16+14+8, w+'Dwi Nadai: Viloma for one anga', r);
    // it really plays, in full screen, and the card is right
    await p.evaluate(()=>{ const e = $('#talaPresetSel'); e.value = 'adi1'; e.dispatchEvent(new Event('change', {bubbles:true})); $('#talaNadai').value = 'viloma'; $('#talaNadai').dispatchEvent(new Event('change', {bubbles:true})); talaSetBpm(200); });
    await p.evaluate(()=>talaStart()); await p.waitForTimeout(9000);
    const c = await p.evaluate(()=>{ const e = $('#talaStatus'), B = $('.st-bpm', e) || e.querySelector('.st-bpm'), a = e.querySelector('.st-anga'); return {t:e.textContent.replace(/\s+/g,' ').trim(), playing:talaPlaying, open:talaPvIsOpen, bpm:B.textContent, shown:getComputedStyle(B).display!=='none' && parseFloat(getComputedStyle(B).fontSize)>=11, cut:a.scrollWidth>a.clientWidth+1}; });
    ok(c.playing && c.open && /^\d+ \/ 8/.test(c.t) && c.bpm==='200 BPM' && c.shown && !c.cut, w+'playing: the card shows the beat, the anga and "200 BPM"', c); ok(!/cycle/i.test(c.t), w+'no cycle number', c.t);
    await p.evaluate(()=>talaStop()); await p.waitForTimeout(400);
    const i = await p.evaluate(()=>$('#talaStatus').textContent); ok(!/cycle/i.test(i) && /200 BPM/.test(i), w+'after Stop: still no cycle number', i);
    ok(!errs.length, w+'no page errors', errs); await ctx.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
