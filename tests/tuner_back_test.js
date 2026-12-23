// Back from a Tuner full screen returns to the Tuner page, not the Svara tab; the Gauge / Violin board fit one screen.
const { chromium } = require('playwright');
const port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  ' + JSON.stringify(x))); if(!c) bad++; };
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of [[393, 852], [360, 740]]) {
    const c = await b.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_whats_seen', '2026-12-23b'); });
    await p.goto('http://localhost:' + port + '/index.html'); await p.click('.tab[data-tab="raga"]'); await p.waitForTimeout(400);
    for (const v of ['gauge', 'board']) {
      await p.evaluate(v => tfOpen(v), v); await p.waitForTimeout(700);
      const fit = await p.evaluate(() => ({ sh: document.documentElement.scrollHeight, ih: innerHeight }));
      ok(fit.sh <= fit.ih + 1, w + ' ' + v + ': full screen fits one screen', fit);
      const r = await p.evaluate(() => { const used = navBackStep(); return { used, full: tuFull, tab: document.body.dataset.tab || null, onRaga: document.querySelector('.tab[data-tab="raga"]').classList.contains('on') || document.querySelector('.tab[data-tab="raga"]').getAttribute('aria-selected') === 'true' }; });
      ok(r.used === true && r.full === null && r.onRaga, w + ' ' + v + ': back closes the full screen and stays on the Tuner tab', r);
    }
    await p.evaluate(() => tfOpen('board')); await p.waitForTimeout(500);
    await p.evaluate(() => { const g = document.querySelector('#vbTuHost .vb-hit[data-s="7"]'); g.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); await p.waitForTimeout(300);
    const t = await p.evaluate(() => ({ lab: document.querySelector('#tuRefLab').textContent, pick: vbTu.pickS, ring: document.querySelectorAll('#vbTuHost circle[stroke="#f5a623"]').length }));
    ok(t.lab === 'Pa' && t.pick === 7 && t.ring >= 1, w + ': tapping a board dot makes it the Tuning note, with an amber ring', t);
    await p.evaluate(() => document.querySelector('#tuRefBtn').click()); await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.querySelector('#tuRefBtn').getAttribute('aria-pressed') === 'true' && /Sounding/.test(document.querySelector('#tuRefBtn').textContent)), w + ': Tuning note button shows Sounding while it plays');
    await p.evaluate(() => document.querySelector('#tuRefBtn').click());
    await p.click('#tfMore'); await p.waitForTimeout(200);
    const items = await p.evaluate(() => [...document.querySelectorAll('#tfMenu [role=menuitem],#tfMenu button')].map(x => x.textContent.trim()));
    ok(items.length >= 3 && items.some(x => /Play scale/.test(x)) && items.some(x => /Upper octave/.test(x)), w + ': the board drop-down has Play scale and the octave choices', items);
    ok(errs.length === 0, w + ': no page errors', errs);
    await c.close();
  }
  await b.close(); console.log(bad ? bad + ' FAIL' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
