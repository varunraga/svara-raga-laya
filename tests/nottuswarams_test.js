const { chromium } = require('playwright');
const port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const w of [360, 393, 430]) {
    const c = await b.newContext({ viewport: { width: w, height: 740 }, hasTouch: true }); const p = await c.newPage();
    p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); });
    await p.goto('http://localhost:' + port + '/index.html'); await p.waitForTimeout(400);
    await p.click('.tab[data-tab="abhyasa"]'); await p.waitForTimeout(300);
    const info = await p.evaluate(() => { const o = []; for (let n = 1; n <= 5; n++) { abOpenLesson('nottu', n); const B = abBuild(); const P = abPlan(B, 'listen', { bpm: 60 }); o.push({ lines: B.lines, per: B.per, beats: B.beats.length, plan: P.beats.length, seq: B.seq.length, sah: B.sah.length }); } return o; });
    ok(info.length === 5 && info.every(i => i.lines === 8 && i.seq === i.lines * i.per && i.sah === i.seq && i.plan === i.seq), w + ': 5 nottuswarams, 8 lines each, svaras and words line up');
    ok(info.map(i => i.beats).join() === '6,6,4,4,6', w + ': tala beats 6, 6, 4, 4, 6');
    await p.evaluate(() => { abOpenLesson('nottu', 3); abOpenPractice(); }); await p.waitForTimeout(400);
    ok(await p.evaluate(() => document.querySelectorAll('#abNotes .ab-bt').length === 128 && document.documentElement.scrollWidth <= innerWidth), w + ': 128 boxes, no sideways scroll');
    ok(await p.evaluate(() => [...document.querySelectorAll('#abNotes .ab-bxs')].every(x => new Set([...x.querySelectorAll('.ab-bt')].map(b => b.offsetTop)).size === 2)), w + ': Shyamale Meenakshi, 2 avartanas (8 boxes) on each row, 2 rows a line');
    await p.evaluate(() => abExitPractice());
    ok(await p.evaluate(() => !document.querySelector('#abTriRow:not([hidden])') ), w + ': no Trikalam row');
    await c.close();
  }
  ok(!errs.length, 'no page errors ' + errs.join(';')); await b.close(); process.exit(bad ? 1 : 0);
})();
