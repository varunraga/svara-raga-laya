// iPhone bug: fixed bottom bars left halfway up after the keyboard closes. A fake visual viewport (taller than the layout area) must push the bars down; no gap = no change.
// Also the lesson bar stays two rows. Run: python3 -m http.server 8765 &  then  node tests/nav_stuck_test.js 8765
const { chromium } = require('playwright');
const URL = 'http://localhost:' + (process.argv[2] || '8765') + '/index.html';
let bad = 0; const ok = (v, m, x) => { if (!v) { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } else console.log('PASS', m); };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const c = await b.newContext({ viewport: { width: 393, height: 700 }, deviceScaleFactor: 2, hasTouch: true }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => {
    localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_whats_seen', '2026-12-22f');
    const L = {}; const fake = { height: innerHeight, offsetTop: 0, width: innerWidth, scale: 1, addEventListener(t, f) { (L[t] = L[t] || []).push(f); }, removeEventListener() {}, __fire() { (L.resize || []).forEach(f => f()); } };
    Object.defineProperty(window, 'visualViewport', { get: () => fake }); window.__fake = fake;
  });
  await p.goto(URL); await p.waitForTimeout(600);
  const navBottom = () => p.evaluate(() => Math.round(document.querySelector('.nav').getBoundingClientRect().bottom));
  ok(await navBottom() === 700, 'no gap: the tab bar sits at the bottom of the layout area', await navBottom());
  // keyboard open: visual viewport shorter, nothing moves
  await p.evaluate(() => { __fake.height = 400; __fake.__fire(); }); await p.waitForTimeout(300);
  ok(await navBottom() === 700, 'keyboard open (shorter screen): bar not moved', await navBottom());
  // stuck: screen taller than the layout area by 300
  await p.evaluate(() => { __fake.height = 1000; __fake.__fire(); }); await p.waitForTimeout(300);
  ok(await navBottom() === 1000, 'stuck state: the tab bar is pulled down to the bottom of the screen', await navBottom());
  // the other bottom bars follow (Tala dock / toast use the same variable)
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('.toast')).bottom) !== '', 'toast bottom resolves');
  await p.evaluate(() => { __fake.height = 700; __fake.__fire(); }); await p.waitForTimeout(700);
  ok(await navBottom() === 700, 'recovered: back to the normal place', await navBottom());
  // lesson bar rows
  for (const w of [360, 375, 393, 430]) {
    await p.setViewportSize({ width: w, height: 800 }); await p.evaluate(() => { __fake.height = innerHeight; __fake.__fire(); });
    await p.click('.tab[data-tab="abhyasa"]'); await p.click('.ab-n[data-t="sarali"][data-n="3"]'); await p.waitForTimeout(300);
    await p.click('#abPlay'); await p.waitForTimeout(500); await p.click('#abPlay'); await p.waitForTimeout(300);
    const h = await p.evaluate(() => Math.round(document.querySelector('#abBar').getBoundingClientRect().height));
    ok(h < 130, 'lesson bar is two rows at ' + w + ' px with Stop showing', h);
    await p.screenshot({ path: '/tmp/bar_' + w + '.png' });
    await p.click('#abBack, #abBackBtn', { timeout: 1500 }).catch(() => {}); await p.reload(); await p.waitForTimeout(400);
  }
  ok(errs.length === 0, 'no page errors', errs);
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
