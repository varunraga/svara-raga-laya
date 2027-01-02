// The iPad turned, and the full-screen Tala held sideways (2 Jan 2027).
// node tests/ipad_turn_test.js [port]
const {chromium} = require('playwright');
const port = process.argv[2] || 8765, UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Safari/605.1.15';
let bad = 0; const ok = (c, t)=>{ console.log((c ? 'PASS ' : 'FAIL ') + t); if(!c) bad++; };
(async()=>{
  const b = await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
  const open = async(w, h)=>{
    const c = await b.newContext({viewport:{width:w, height:h}, screen:{width:Math.min(w,h), height:Math.max(w,h)}, isMobile:true, hasTouch:true, serviceWorkers:'block', userAgent:UA}), p = await c.newPage();
    p.errs = []; p.on('pageerror', e=>p.errs.push(e.message));
    await p.addInitScript(()=>{ Object.defineProperty(navigator,'maxTouchPoints',{get:()=>5}); Object.defineProperty(navigator,'platform',{get:()=>'MacIntel'}); window.OffscreenCanvas = undefined;
      for(const k of ['srl_tour_seen','srl_offline_told','srl_inst_no','srl_fs_hint']) localStorage.setItem(k,'1'); localStorage.setItem('srl_whats_seen','2099'); });
    await p.goto('http://localhost:'+port+'/index.html'); await p.waitForTimeout(1200); return p;
  };
  const turn = async p=>{ const v = p.viewportSize(); await p.setViewportSize({width:Math.round(v.height), height:Math.round(v.width)}); await p.waitForTimeout(1600); };
  for(const [w, h, name] of [[1024,768,'9.7 inch'],[1080,810,'10.2 inch'],[1180,820,'10.9 inch']]){
    const p = await open(w, h);
    const r = await p.evaluate(async()=>{ go('laya'); talaPvOpenView(); await new Promise(r=>setTimeout(r, 900)); const q = s=>document.querySelector(s).getBoundingClientRect(), bar = q('#talaPv .tpv-bar');
      const vol = [...document.querySelectorAll('#talaPv input[type=range]')].map(e=>e.getBoundingClientRect()).filter(r=>r.width), hand = q('#talaPv .hand-med'); return {low:Math.max(...vol.map(v=>v.bottom)), bar:bar.top, n:vol.length, hand:hand.width/innerHeight, round:Math.abs(hand.width - hand.height)}; });
    ok(r.n >= 2 && r.low <= r.bar, name+' sideways, full-screen Tala: the volume sliders stand above the bar ('+Math.round(r.low)+' / '+Math.round(r.bar)+')');
    ok(r.hand > .5 && r.round < 1.5, name+': the hand takes more than half of the height and is round');
    ok(!p.errs.length, name+': no errors'); await p.context().close();
  }
  for(const [w, h, name] of [[810,1080,'upright to sideways'],[1080,810,'sideways to upright']]){
    const p = await open(w, h);
    await p.evaluate(async()=>{ go('abhyasa'); abOpenLesson('sarali', 7); abPrefs().mode = 'listen'; abOpenPractice(); await new Promise(r=>setTimeout(r, 400)); document.querySelector('#abVbBtn').click(); await new Promise(r=>setTimeout(r, 900)); });
    const at = ()=>p.evaluate(()=>{ const s = document.querySelector('#abRun').getBoundingClientRect(), e = document.querySelector('#abRunTrk .start').getBoundingClientRect(), v = [...document.querySelectorAll('.vb-svg')].map(x=>x.getBoundingClientRect()).sort((p, q)=>q.height - p.height)[0], bar = document.querySelector('#abBar').getBoundingClientRect();
      return {start:abSess.startAt, off:Math.abs(e.left + e.width/2 - (s.left + s.width*.34)), board:v.bottom <= bar.top + 1 && v.height > 200}; });
    const a = await at(); ok(a.start === 0 && a.off < 3, name+': the first svara stands at the marker ('+a.off.toFixed(1)+' px)');
    await turn(p); const z = await at(); ok(z.start === 0 && z.off < 3, name+': after turning it is still the first svara, at the marker ('+z.start+', '+z.off.toFixed(1)+' px)');
    ok(a.board && z.board, name+': the violin board fits above the bar before and after');
    ok(!p.errs.length, name+': no errors'); await p.context().close();
  }
  { const p = await open(810, 1080);
    const n = await p.evaluate(async()=>{ go('abhyasa'); abOpenLesson('sarali', 1); abPrefs().mode = 'listen'; abPrefs().bpm = 60; abOpenPractice(); await new Promise(r=>setTimeout(r, 300)); document.querySelector('#abPlay').click(); await new Promise(r=>setTimeout(r, 5200));
      let k = 0; const o = new MutationObserver(l=>k += l.length); o.observe(document.querySelector('#abPin'), {subtree:true, childList:true, characterData:true}); await new Promise(r=>setTimeout(r, 3000)); o.disconnect(); return k; });
    ok(n < 20, 'a playing lesson writes its text only when it changes ('+n+' times in 3 s)'); await p.context().close(); }
  await b.close(); console.log(bad ? bad+' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
