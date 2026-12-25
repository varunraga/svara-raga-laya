// The lesson Play bar shows the name "Violin" next to the violin picture, and never needs a third row. Run: node tests/violin_label_test.js 8765
const { chromium } = require('playwright'); const PORT = process.argv[2] || 8765; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) bad++; };
(async () => {
  const b = await chromium.launch(); const shots = [];
  for (const w of [320, 340, 357, 358, 359, 360, 375, 393, 412, 430, 600]) {
    const c = await b.newContext({ viewport: { width: w, height: 852 }, deviceScaleFactor: 2, isMobile: w < 700, hasTouch: true }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_whats_seen', 'x'); });
    await p.goto('http://localhost:' + PORT + '/index.html'); await p.waitForTimeout(600); await p.click('.tab[data-tab="abhyasa"]'); await p.waitForTimeout(250);
    await p.click('.ab-n[data-t="sarali"][data-n="1"]'); await p.waitForTimeout(300); await p.click('#abPlay'); await p.waitForTimeout(500);
    const m = await p.evaluate(() => { const f = document.querySelector('#abBar'), q = s => document.querySelector(s).getBoundingClientRect(), tops = ['.ab-tp', '#abVbBtn', '#abPlay', '#abStop'].map(s => Math.round(q(s).top)), vb = document.querySelector('#abVbBtn .vbl'); return { tops, rowOne: Math.max(...tops) - Math.min(...tops) < 8, over: f.scrollWidth > f.clientWidth + 1, label: getComputedStyle(vb).display !== 'none', labW: Math.round(vb.getBoundingClientRect().width), stop: !document.querySelector('#abStop').hidden, h: Math.round(f.getBoundingClientRect().height), barR: Math.round(q('#abStop').right), barW: Math.round(f.getBoundingClientRect().width) }; });
    ok(m.rowOne && !m.over && m.stop, w + ' px: Tanpura, Violin, Play and Stop are on one row, nothing overflows', m);
    ok(w >= 358 ? m.label && m.labW > 25 : !m.label, w + ' px: ' + (w >= 358 ? 'the name Violin shows' : 'very narrow: the picture only'), m);
    ok(m.h < 150, w + ' px: the bar stays two rows high (' + m.h + ' px)');
    if ([360, 393].includes(w)) await (await p.$('#abBar')).screenshot({ path: '/tmp/ci/vlabel_' + w + '.png' });
    ok(errs.length === 0, w + ' px: no page errors', errs); await c.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
