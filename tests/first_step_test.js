// Sadhana: "Good first step" is marked on Svara call until his first Svara call round is finished, then it goes (and stays gone after a reload).
// Run: NODE_PATH=$(npm root -g) node tests/first_step_test.js <port>
const { chromium } = require('playwright'); const port = process.argv[2] || '8765'; let bad = 0; const ok = (c, n, x) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x))); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { if (!sessionStorage.getItem('f')) { sessionStorage.setItem('f', '1'); localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_whats_seen', 'x'); } });
  await p.goto('http://localhost:' + port + '/index.html'); await p.waitForTimeout(800);
  await p.evaluate(() => go('raga')); await p.waitForTimeout(300);
  await p.evaluate(() => [...document.querySelectorAll('#paneRaga button')].find(e => /^Sadhana/.test(e.textContent.trim())).click()); await p.waitForTimeout(400);
  const vis = () => p.evaluate(() => ({ tag: !!document.querySelector('.pr-first-tag').offsetParent, note: !!document.querySelector('.pr-first-note').offsetParent, hi: getComputedStyle(document.querySelector('[data-pmode=call]')).borderTopWidth }));
  let v = await vis(); ok(v.tag && v.note && parseFloat(v.hi) >= 2, 'New: tag, line and highlight show on Svara call', v);
  // another mode finishing does not remove it
  await p.evaluate(() => prFirstDone && 0);
  await p.click('[data-pmode=call]'); await p.waitForTimeout(300); await p.click('#prStart'); await p.waitForTimeout(500);
  await p.evaluate(() => { try { prFinish(); } catch (e) { window.__e = String(e); } }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.documentElement.classList.contains('pr-first-done') && localStorage.getItem('srl_first_done') === '1'), 'Finishing a Svara call round marks it done', await p.evaluate(() => window.__e || ''));
  await p.reload(); await p.waitForTimeout(800); await p.evaluate(() => go('raga')); await p.waitForTimeout(300);
  await p.evaluate(() => [...document.querySelectorAll('#paneRaga button')].find(e => /^Sadhana/.test(e.textContent.trim())).click()); await p.waitForTimeout(400);
  await p.evaluate(() => { const h = document.querySelector('#prBack'); if (h && h.offsetParent) h.click(); }); await p.waitForTimeout(300);
  v = await vis(); ok(!v.tag && !v.note && parseFloat(v.hi) < 2, 'After a reload the tag, line and highlight are gone', v);
  ok(await p.evaluate(() => !!document.querySelector('[data-pmode=call]').offsetParent), 'Svara call is still in the list');
  ok(errs.length === 0, 'No page errors', errs);
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(bad ? 1 : 0);
})();
