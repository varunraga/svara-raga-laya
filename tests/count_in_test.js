// Count-in: on by default; 3 clicks (one per beat, at the tempo) before the loop; yellow 3-2-1 and no hand; one-time note; off stays off; Stop and Play again counts in again.
// Run: python3 -m http.server 8765 & node tests/count_in_test.js 8765   (for RAGA Music Classes: node tests/count_in_test.js 8765 raga)
const { chromium } = require('playwright'); const PORT = process.argv[2] || 8765, RAGA = process.argv[3] === 'raga'; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) bad++; };
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  if (!RAGA) await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_whats_seen', '2026-12-25k'); });
  await p.goto('http://localhost:' + PORT + '/index.html'); await p.waitForTimeout(800);
  if (RAGA) { await p.evaluate(() => { try { go('tala'); } catch (e) {} }); } else await p.click('.tab[data-tab="laya"]');
  await p.waitForTimeout(500);
  ok(await p.evaluate(() => talaCountIn === true), 'count-in is on by default');
  const run = async () => p.evaluate(() => new Promise(res => {
    window.__ev = []; const o = talaClickSound, t0 = performance.now(); window.talaClickSound = function (g, s, i, when) { window.__ev.push([Math.round(when * 1000), !!s]); return o.apply(this, arguments); };
    talaSetBpm(120); document.querySelector('#talaPlay').click(); const seen = [];
    const iv = setInterval(() => { const n = document.getElementById('talaCountNum'); seen.push(n && !n.hidden ? n.textContent : ''); }, 40);
    setTimeout(() => { clearInterval(iv); const hand = typeof talaHandQ !== 'undefined' ? 1 : 0; const ev = window.__ev.slice(); document.querySelector('#talaPlay').click(); window.talaClickSound = o; res({ ev, seen: [...new Set(seen)].join(','), label: document.getElementById('talaBeatLabel').textContent }); }, 3300);
  }));
  let r = await run();
  ok(r.ev.length >= 4 && r.ev.slice(0, 3).every(e => e[1]) && !r.ev[3][1], 'first 3 clicks are count-in, then the loop begins', r.ev);
  const gaps = [r.ev[1][0] - r.ev[0][0], r.ev[2][0] - r.ev[1][0], r.ev[3][0] - r.ev[2][0]];
  ok(gaps.every(g => g > 400 && g < 600), 'one click per beat at 120 BPM (about 500 ms apart), loop follows on the next beat', gaps);
  ok(/3/.test(r.seen) && /2/.test(r.seen) && /1/.test(r.seen), 'big 3, 2, 1 shown', r.seen);
  const note = await p.evaluate(() => document.getElementById('toast').textContent); ok(/count-in/i.test(note) && /Practice tools/.test(note), 'one-time note says how to turn it off', note);
  await p.waitForTimeout(3000);
  r = await run(); ok(r.ev.length >= 4 && r.ev.slice(0, 3).every(e => e[1]), 'Stop and Play again counts in again', r.ev);
  const seen2 = await p.evaluate(() => { const t = document.getElementById('toast'); return t.classList.contains('show') && /count-in/i.test(t.textContent); }); ok(!seen2, 'the note shows only once');
  await p.evaluate(() => document.getElementById('talaCountInBtn').click());
  ok(await p.evaluate(k => talaCountIn === false && localStorage.getItem(k) === '0', RAGA ? 'raga_tala_countin' : 'srl_tala_countin'), 'turning it off is remembered');
  r = await run(); ok(r.ev.length >= 2 && r.ev.every(e => !e[1]), 'count-in off: no soft clicks', r.ev);
  await p.reload(); await p.waitForTimeout(800); ok(await p.evaluate(() => talaCountIn === false), 'off stays off after reload');
  ok(errs.length === 0, 'no page errors', errs);
  await b.close(); process.exit(bad ? 1 : 0);
})();
