// Count-in: 3 plain clicks (one per beat, the same for every tala and nadai), with the yellow 3-2-1 and a still hand. It plays when the app is opened and when a new tala is picked, NOT on every Stop and Play.
// Run: python3 -m http.server 8765 & node tests/count_in_test.js 8765   (RAGA Music Classes: node tests/count_in_test.js 8765 raga)
const { chromium } = require('playwright'); const PORT = process.argv[2] || 8765, RAGA = process.argv[3] === 'raga'; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) bad++; };
const KEY = RAGA ? 'raga_tala_countin' : 'srl_tala_countin';
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  if (!RAGA) await p.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_whats_seen', '2026-12-26a'); } });
  const open = async () => { await p.goto('http://localhost:' + PORT + '/index.html'); await p.waitForTimeout(800); if (RAGA) await p.evaluate(() => { try { go('tala'); } catch (e) {} }); else await p.click('.tab[data-tab="laya"]'); await p.waitForTimeout(500); };
  await open();
  ok(await p.evaluate(() => talaCountIn === true), 'count-in is on by default');
  // one play: records the count-in clicks (audio time) and the loop's clicks, the yellow numbers seen, and whether the hand was asked to move during the count-in
  const play = (ms, bpm = 120) => p.evaluate(([ms, bpm]) => new Promise(res => {
    const ci = [], lp = [], oc = talaCountClick, ol = talaClickSound; window.talaCountClick = function (w) { ci.push(Math.round(w * 1000)); return oc.apply(this, arguments); };
    window.talaClickSound = function (g, s, i, w) { lp.push(Math.round(w * 1000)); return ol.apply(this, arguments); };
    talaSetBpm(bpm); document.querySelector('#talaPlay').click(); const seen = [];
    const iv = setInterval(() => { const n = document.getElementById('talaCountNum'); seen.push(n && !n.hidden ? n.textContent : ''); }, 40);
    setTimeout(() => { clearInterval(iv); const note = document.getElementById('toast').textContent; document.querySelector('#talaPlay').click(); window.talaCountClick = oc; window.talaClickSound = ol; res({ ci, lp, seen: [...new Set(seen)].join(','), note }); }, ms);
  }), [ms, bpm]);
  let r = await play(4300);
  ok(r.ci.length === 3 && r.lp.length >= 1, 'first Play: 3 count-in clicks, then the loop', r);
  const g = [r.ci[1] - r.ci[0], r.ci[2] - r.ci[1], r.lp[0] - r.ci[2]]; ok(g.every(x => x > 900 && x < 1100), 'clicks one second apart at 120 BPM, the loop starts one second after the last', g);
  ok(/3/.test(r.seen) && /2/.test(r.seen) && /1/.test(r.seen), 'big 3, 2, 1 shown', r.seen);
  ok(/Count-in/.test(r.note) && /Practice helpers/.test(r.note), 'one-time note says when it plays and how to turn it off', r.note);
  await p.waitForTimeout(3000);
  r = await play(2000); ok(r.ci.length === 0 && r.lp.length >= 1, 'Stop and Play again: no count-in', r);
  // a new tala picked: count-in again
  await p.evaluate(() => { const s = document.querySelector('#talaPresetSel'); const o = [...s.options].find(x => x.value && x.value !== s.value); s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); });
  r = await play(4300); ok(r.ci.length === 3, 'new tala picked: count-in plays again', r);
  r = await play(2000); ok(r.ci.length === 0, 'and then not again on the next Play', r);
  // any tempo: the same clicks
  await p.evaluate(() => { const s = document.querySelector('#talaPresetSel'); const o = [...s.options].filter(x => x.value)[3]; s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); });
  r = await play(4300, 40); const g2 = [r.ci[1] - r.ci[0], r.ci[2] - r.ci[1]]; ok(r.ci.length === 3 && g2.every(x => x > 900 && x < 1100), 'at 40 BPM the count-in is the same', r.ci);
  // closed and reopened
  await open(); r = await play(4300); ok(r.ci.length === 3, 'app opened again: count-in plays', r);
  // off
  await p.evaluate(() => document.getElementById('talaCountInBtn').click());
  ok(await p.evaluate(k => talaCountIn === false && localStorage.getItem(k) === '0', KEY), 'turning it off is remembered');
  await p.evaluate(() => { const s = document.querySelector('#talaPresetSel'); const o = [...s.options].find(x => x.value && x.value !== s.value); s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); });
  r = await play(2000); ok(r.ci.length === 0, 'off: no count-in even for a new tala', r);
  await open(); ok(await p.evaluate(() => talaCountIn === false), 'off stays off after reopening');
  ok(errs.length === 0, 'no page errors', errs);
  await b.close(); process.exit(bad ? 1 : 0);
})();
