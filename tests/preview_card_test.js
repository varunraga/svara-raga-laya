// Closed Violin board card: dots with names stay fully inside the close-up box, whole-violin picture has the yellow dashed frame. Run: node tests/preview_card_test.js 8765
const { chromium } = require('playwright');
const URL = 'http://localhost:' + (process.argv[2] || '8765') + '/index.html';
let bad = 0; const ok = (v, m, x) => { if (!v) { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } else console.log('PASS', m); };
(async () => {
  const b = await chromium.launch();
  for (const w of [360, 393, 430]) {
    const c = await b.newContext({ viewport: { width: w, height: 852 }, deviceScaleFactor: 3 }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_whats_seen', '2026-12-23a'); });
    await p.goto(URL); await p.waitForTimeout(600); await p.click('.tab[data-tab="raga"]'); await p.waitForTimeout(500);
    const r = await p.evaluate(() => {
      const box = document.querySelector('#vbTuHost .vb-mini.b').getBoundingClientRect();
      const dots = [...document.querySelectorAll('#vbTuHost .vb-mini.b circle')].map(e => { const q = e.getBoundingClientRect(); return { t: e.nextElementSibling.textContent, l: q.left - box.left, t0: q.top - box.top, r: box.right - q.right, b: box.bottom - q.bottom, cx: (q.left + q.right) / 2, cy: (q.top + q.bottom) / 2, w: q.width }; });
      const ov = []; for (let i = 0; i < dots.length; i++) for (let j = i + 1; j < dots.length; j++) { const d = Math.hypot(dots[i].cx - dots[j].cx, dots[i].cy - dots[j].cy); if (d < dots[i].w * .8) ov.push(dots[i].t + '/' + dots[j].t + ' ' + d.toFixed(1)); }
      return { dots, ov, rect: !!document.querySelector('#vbTuHost .vb-mini.v rect[stroke="#f5a623"]'), box: [box.width, box.height] };
    });
    ok(r.dots.length === 7 && r.dots.map(d => d.t).join(' ') === 'S R1 G3 M1 P D1 N3', w + ': seven named dots (default notes) on the neck photo', r.dots.map(d => d.t));
    ok(r.dots.every(d => d.l >= 0.5 && d.t0 >= 0.5 && d.r >= 0.5 && d.b >= 0.5), w + ': every dot fully inside the box', r.dots);
    ok(r.rect, w + ': yellow dashed frame on the whole violin');
    console.log('   overlaps:', JSON.stringify(r.ov), 'box', r.box);
    const el = await p.$('#vbTuHost .vb-tg'); await el.scrollIntoViewIfNeeded(); await el.screenshot({ path: '/tmp/prev_' + w + '.png' });
    ok(errs.length === 0, w + ': no page errors', errs); await c.close();
  }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
