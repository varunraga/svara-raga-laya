// Real touches on the Tap button: a finger that slides a little still counts, and the time of the touch is used.
// node tests/tala_tap_touch_test.js <port> [page]
const { chromium } = require('playwright');
(async()=>{
  const port = process.argv[2] || 8765, page = process.argv[3]==='page', b = await chromium.launch(), c = await b.newContext({viewport:{width:360, height:760}, deviceScaleFactor:3, hasTouch:true, isMobile:true}), p = await c.newPage(), errs = []; let bad = 0;
  const ok = (x, t, v)=>{ if(!x) bad++; console.log((x ? 'PASS ' : 'FAIL ')+t+(x ? '' : ' '+JSON.stringify(v))); }; p.on('pageerror', e=>errs.push(e.message));
  await p.goto('http://localhost:'+port+(page ? '/adi-tishra-nadai.html?3#100' : '/index.html')); await p.waitForTimeout(2200);
  if(!page) await p.evaluate(()=>{ if(typeof goStudio==='function') goStudio('tala'); else go('laya'); const set = (id, v)=>{ const e = $('#'+id); e.value = v; e.dispatchEvent(new Event('change', {bubbles:true})); }; set('talaPresetSel', 'adi1'); set('talaNadai', 'tishra'); });
  await p.waitForTimeout(500); const id = page ? 'tap' : 'talaTap'; await p.evaluate(id=>{ const e = document.getElementById(id); e.scrollIntoView({block:'center'}); window.__n = 0; }, id); await p.waitForTimeout(500);
  const cdp = await c.newCDPSession(p), r = await p.evaluate(id=>{ const q = document.getElementById(id).getBoundingClientRect(); return [q.left+q.width/2, q.top+q.height/2]; }, id);
  const wait = t=>new Promise(z=>setTimeout(z, t)), count = ()=>p.evaluate(()=>talaTaps.length), one = async slide=>{ await cdp.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[{x:r[0], y:r[1]}]}); if(slide) for(const d of [8, 16, 24, 32]) await cdp.send('Input.dispatchTouchEvent', {type:'touchMove', touchPoints:[{x:r[0]+2, y:r[1]-d}]}); await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]}); };
  const run = async slides=>{ await p.evaluate(()=>{ talaTaps = []; }); const t0 = Date.now(); for(let i=0;i<7;i++){ const w = t0+i*375-Date.now(); if(w>0) await wait(w); await one(slides.includes(i)); } await wait(150); return [await count(), +(await p.evaluate(()=>$('#talaTempo').value))]; };
  const a = await run([]); ok(a[0]===7 && Math.abs(a[1]-80)<=3, 'seven clean touches: all counted once, about 80', a);
  const s = await run([2, 4]); ok(s[0]===7 && Math.abs(s[1]-80)<=3, 'two of the touches slide upwards, as a real finger can: still all counted, about 80 (before, the phone dropped them and the number fell to about 67)', s);
  ok(!errs.length, 'no page errors', errs); await b.close(); process.exit(bad ? 1 : 0);
})();
