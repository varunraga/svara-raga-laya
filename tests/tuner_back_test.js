// Back from a Tuner full screen returns to the Tuner page, not the Svara tab; the Gauge / Violin board fit one screen.
const { chromium } = require('playwright');
const port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  ' + JSON.stringify(x))); if(!c) bad++; };
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of [[393, 852], [360, 740]]) {
    const c = await b.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(require('./noblock'));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_whats_seen', '2026-12-23d'); });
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
    // idle board: no dotted window or zoom
    await p.evaluate(() => { tuState.listening = false; vbSet(vbTu, null, null, null, null); }); await p.waitForTimeout(200);
    ok(await p.evaluate(() => vbTu.zbord.style.display === 'none' && vbTu.zg.style.display === 'none'), w + ': idle board shows the plain violin, no window or zoom');
    ok(await p.evaluate(() => !document.querySelector('#vbTuHost .vb-svg rect[stroke-dasharray="16 11"][stroke-opacity="1"]') && document.querySelectorAll('#vbTuHost .vb-hit rect').length === 0), w + ': no dashes at the svaras outside the raga');
    await p.click('#tfMore'); await p.waitForTimeout(200);
    const items = await p.evaluate(() => [...document.querySelectorAll('#tfMenu button')].map(x => x.textContent.trim()));
    ok(items.join('|') === 'Middle octave|Upper octave', w + ': the board drop-down shows only the two octaves', items);
    await p.click('#tfMenu button:last-child'); await p.waitForTimeout(500);
    ok(await p.evaluate(() => vbTu.playing === true && document.querySelector('#vbTuHost .vb-oct [data-up="1"]').getAttribute('aria-pressed') === 'true'), w + ': tapping Upper octave plays the scale straight away', await p.evaluate(() => vbTu.playing));
    ok(await p.evaluate(() => vbTu.zbord.style.display !== 'none'), w + ': the window shows while playing');
    await p.click('#tfMore'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => vbTu.playing === false), w + ': the chip stops the scale while it plays');
    const hd = await p.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(); const a = q('#tfBack'), m = q('#tfMore'), r = q('#tfRaga'); return {w:[a.width, m.width, r.width].map(Math.round), h:[a.height, m.height, r.height].map(Math.round), order:a.left < m.left && m.left < r.left, rightEdge: Math.round(innerWidth - r.right)}; });
    ok(hd.order && hd.w[2] >= hd.w[1] && hd.w[1] >= hd.w[0] && Math.abs(hd.h[0]-hd.h[2]) <= 1, w + ': Tuner, drop-down and raga buttons are the same height, raga on the right and widest (it carries the raga name)', hd);
    await p.evaluate(() => { const r = tuAllRagas().find(r => /^mohanam$/i.test(r.name)); tuPrefs().raga = r.id; tuLoadRaga(); });
    await p.click('#tfRaga'); await p.waitForTimeout(400);
    const order = await p.evaluate(() => [...document.querySelectorAll('#tuRagaList .tu-rname')].slice(0, 2).map(x => x.textContent));
    ok(order[0] === 'Mohanam' && order[1] === 'All 12 notes' && await p.evaluate(() => !!document.querySelector('#tuRagaSearch') && !!document.querySelector('#tuRagaAdd')), w + ': raga list shows the chosen raga first, then All 12 notes, with search and Add on top', order);
    await p.evaluate(() => closeModal('mdRaga'));
    // the Guide: Back from its list goes to the tab, even when it was opened over Settings
    await p.evaluate(() => { tfClose(); openModal('mdSettings'); gdOpen(); }); await p.waitForTimeout(300);
    const gb = await p.evaluate(() => { navBackStep(); return { guide: gdIsOpen(), modals: document.querySelectorAll('.modal-bg.show').length }; });
    ok(!gb.guide && gb.modals === 0, w + ': Back in the Guide list returns to the tabs', gb);
    // spare Back steps are stored on taps, never more than 6, and a run of Backs goes level by level
    await p.click('.tab[data-tab="laya"]'); await p.waitForTimeout(200); await p.click('.pane.on .gq'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => NAV.n === NAV_MAX), w + ': taps store spare Back steps', await p.evaluate(() => NAV.n));
    const seq = []; for (let k = 0; k < 3; k++) { await p.goBack().catch(() => {}); await p.waitForTimeout(300); seq.push(await p.evaluate(() => (gdIsOpen() ? (gdSec ? 'section' : 'list') : document.querySelector('.pane.on').dataset.pane) + (NAV.n ? '' : '*'))); }
    ok(seq.map(x => x.replace('*', '')).join() === 'laya,raga,svara', w + ': Back from a Guide page opened by the ? goes to that tab, then Raga, Svara', seq);
    ok(errs.length === 0, w + ': no page errors', errs);
    await c.close();
  }
  await b.close(); console.log(bad ? bad + ' FAIL' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
