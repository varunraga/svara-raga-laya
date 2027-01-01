// Tap tempo in every kind of tala: whichever way you tap, the BPM is right.  Works in both apps and on the student page (third argument "page").
// node tests/tala_tap_test.js <port> [page]
const { chromium } = require('playwright');
(async()=>{
  const port = process.argv[2] || 8765, page = process.argv[3]==='page', b = await chromium.launch(), p = await b.newPage({viewport:{width:360, height:760}, deviceScaleFactor:2}), errs = []; let bad = 0;
  const ok = (c, t, x)=>{ if(!c) bad++; console.log((c ? 'PASS ' : 'FAIL ')+t+(c ? '' : ' '+JSON.stringify(x))); }; p.on('pageerror', e=>errs.push(e.message));
  const url = u=>p.goto('http://localhost:'+port+'/'+u), mk = (n, w, a)=>'tala.html?3#x,100,,,c,T,s,c1'+n+w+'o,l1'+a[0]+'d1'+a[1]+'d1'+a[2];
  const PG = {adi1:'adi.html?3#100', tishra:'adi-tishra-nadai.html?3#100', khanda:mk('k',0,'kkk'), mishra:mk('m',0,'mmm'), viloma:mk('v',0,'vvv'), dwi:mk('n',1,'nmm'), khandaChapu:'khanda-chapu.html?3#100', mishraChapu:'mishra-chapu.html?3#100', vilomaChapu:'viloma-chapu.html?3#100'};
  if(!page){ await url('index.html'); await p.waitForTimeout(2200); await p.evaluate(()=>{ if(typeof goStudio==='function') goStudio('tala'); else go('laya'); }); await p.waitForTimeout(400); }
  const pick = async k=>{ if(page){ await p.goto('about:blank'); await url(PG[k]); await p.waitForTimeout(500); return; }
    await p.evaluate(k=>{ const set = (id, v)=>{ const e = $('#'+id); e.value = v; e.dispatchEvent(new Event('change', {bubbles:true})); }; set('talaDwiNadaiBtn', 'no'); set('talaPresetSel', /Chapu$/.test(k) ? k : 'adi1'); if(['tishra','khanda','mishra','viloma'].includes(k)) set('talaNadai', k); if(k==='dwi'){ set('talaDwiNadaiBtn', 'yes'); talaAngas[1].nadai = 'mishra'; renderTalaSequence(); } }, k); };
  // the taps are read from a clock the test sets, so the gaps are exact; jit = how unsteady the hand is
  const tap = (gaps, jit = 0)=>p.evaluate(([gaps, jit])=>{ let t = (window.__clk = (window.__clk||1e6)+20000), seed = 7; const rnd = ()=>{ seed = (seed*16807)%2147483647; return seed/2147483647*2-1; }; const keep = performance.now.bind(performance), seen = []; performance.now = ()=>t;
    const btn = document.getElementById('talaTap') || document.getElementById('tap'); btn.click(); seen.push(+$('#talaTempo').value); gaps.forEach(g=>{ t += g*(1+jit*rnd()); btn.click(); seen.push(+$('#talaTempo').value); }); window.__clk = t; performance.now = keep; return {seen, last:seen[seen.length-1], hint:$('#talaTapHint').textContent}; }, [gaps, jit]);
  const near = (v, w, tol)=>Math.abs(v-w)<=Math.max(1, w*tol), A = bpm=>30000/bpm, rep = (x, n)=>Array(n).fill(x), HINT = ()=>p.evaluate(()=>({t:$('#talaTapHint').textContent, shown:!!$('#talaTapHint').getClientRects().length}));
  await pick('adi1'); ok(!(await HINT()).shown, 'plain Adi: no extra line'); for(const B of [50, 80, 120]){ const r = await tap(rep(60000/B, 4)); ok(r.seen[2]===B && r.last===B, 'plain Adi, one tap a beat at '+B+': right from the 2nd gap on', r); } { const r = await tap([750]); ok(r.last===80, 'plain Adi: two taps are enough', r); }
  for(const [k, n] of [['tishra',3],['khanda',5],['mishra',7],['viloma',7]]){ await pick(k); const h = await HINT(); ok(h.shown && h.t==='Tap each beat or each akshara', k+': the line says what to tap', h);
    for(const B of [50, 80, 120]){ const a = A(B), r1 = await tap(rep(a, 6)), r2 = await tap(rep(a*n, 3)), r3 = await tap([a]), r4 = await tap([a*n]);
      ok(r1.last===B && r2.last===B && r3.last===B && r4.last===B, k+' at '+B+': each akshara, each beat, and only two taps of either', [r1.seen, r2.seen, r3.last, r4.last]); }
    const u = await tap(rep(A(80), 6), .12), v = await tap(rep(A(80)*n, 4), .06); ok(near(u.last, 80, .07) && near(v.last, 80, .05) && u.hint==='You are tapping every akshara' && v.hint==='You are tapping each beat', k+': an unsteady hand still gives about 80', [u, v]);
    const s = await tap([...rep(A(80), 5), A(80)*n, A(80)*n, A(80)*n]); ok(s.last===80, k+': changing from aksharas to beats without stopping', s); }
  for(const [k, c, n] of [['khandaChapu',[2,3],5],['mishraChapu',[3,2,2],7],['vilomaChapu',[2,2,3],7]]){ await pick(k); const h = await HINT(); ok(h.shown && h.t==='Tap each akshara or the claps', k+': the line says what to tap', h);
    for(const B of [60, 80, 120]){ const a = A(B), cl = [...c, ...c].map(x=>x*a), r1 = await tap(rep(a, 6)), r2 = await tap(cl), r5 = await tap([...cl.slice(1), cl[0]]), r3 = await tap([a, a]), r4 = await tap(cl.slice(0, c.length));
      ok(r1.last===B && r2.last===B && r5.last===B && r3.last===B && r4.last===B, k+' at '+B+': aksharas (3 taps), one cycle of claps, two cycles, and claps begun in the middle', [r1.seen, r2.seen, r5.seen, r3.seen, r4.seen]); }
    const u = await tap(rep(A(80), 6), .1), v = await tap([...c, ...c].map(x=>x*A(80)), .06); ok(near(u.last, 80, .07) && near(v.last, 80, .06) && u.hint==='You are tapping every akshara' && v.hint==='You are tapping the claps', k+': an unsteady hand still gives about 80', [u, v]); }
  await pick('dwi'); { const h = await HINT(), r = await tap(rep(750, 3)); ok(h.t==='Tap the Chatushra beats' && r.last===80, 'Dwi Nadai: the Chatushra beats', [h, r]); }
  await pick('tishra'); { const w = await p.evaluate(()=>{ const e = $('#talaTapHint'), r = e.getBoundingClientRect(); e.scrollIntoView({block:'center'}); return {over:document.documentElement.scrollWidth>innerWidth+1, fit:e.scrollWidth<=e.clientWidth+1, h:Math.round(r.height)}; }); ok(!w.over && w.fit && w.h<24, 'the line fits on one row', w); }
  await p.waitForTimeout(300); await p.screenshot({path:'/tmp/vs/tap_'+(page ? 'page' : await p.evaluate(()=>typeof goStudio==='function' ? 'raga' : 'srl'))+'.png'});
  ok(!errs.length, 'no page errors', errs); await b.close(); process.exit(bad ? 1 : 0);
})();
