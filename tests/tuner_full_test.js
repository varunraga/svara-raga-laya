// Tuner full screen: Gauge and Violin board views, the switch, Tuner on, back, swipe. Run: node tests/tuner_full_test.js 8765
const { chromium } = require('playwright');
const SETUP = require('./testmic');
const port = process.argv[2] || '8765', out = '/tmp/srl_tfull'; require('fs').mkdirSync(out, { recursive: true });
let fails = 0; const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const vis = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; }, sel);
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const vp of [{ width: 393, height: 852 }, { width: 360, height: 740 }]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: true }); const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_whats_seen', '2026-12-22f'); });
    await page.goto(`http://localhost:${port}/index.html`); await page.waitForLoadState('networkidle');
    await page.click('.tab[data-tab="raga"]'); await wait(400);
    const tag = vp.width + 'x' + vp.height + ': ';
    // main page
    ok(await vis(page, '#tfOpenG'), tag + 'Open gauge full screen button on the Tuner page');
    ok(!(await vis(page, '#tfHead')), tag + 'no full-screen header on the Tuner page');
    ok(await page.evaluate(() => vbTu.el.classList.contains('shut')), tag + 'Violin board card is closed on the Tuner page');
    // gauge full screen
    await page.click('#tfOpenG'); await wait(300);
    ok(await page.evaluate(() => tuFull === 'gauge' && document.getElementById('tuHost').classList.contains('tf-g')), tag + 'gauge full screen opens');
    ok(await vis(page, '#tfSw') && await vis(page, '#tfBack'), tag + 'switch and back button visible');
    ok(!(await vis(page, '.banner')) || !(await page.evaluate(() => document.querySelector('#paneRaga .banner').offsetHeight)), tag + 'banner hidden');
    const g = await page.evaluate(() => { const l = document.querySelector('#tuLadder').getBoundingClientRect(), d = document.querySelector('#tuDock').getBoundingClientRect(), n = document.querySelector('.nav').getBoundingClientRect(); return { ladB: l.bottom, dockT: d.top, dockB: d.bottom, navT: n.top, gaugeT: document.querySelector('.tu-gauge').getBoundingClientRect().top }; });
    ok(g.ladB <= g.dockT + 1, tag + 'svara buttons are not covered by the bottom bar', g);
    ok(g.dockB <= g.navT + 2, tag + 'bottom bar sits above the tab bar', g);
    await page.screenshot({ path: out + '/gauge_' + vp.width + '.png' });
    // switch to board
    await page.click('#tfSw button[data-tf="board"]'); await wait(500);
    ok(await page.evaluate(() => tuFull === 'board' && !vbTu.el.classList.contains('shut')), tag + 'board view: card open');
    ok(await vis(page, '#vbTuHost .vb-svg') && await vis(page, '#tfStrip') && !(await vis(page, '.tu-gauge')), tag + 'board shown, needle strip shown, gauge hidden');
    const b = await page.evaluate(() => { const s = document.querySelector('#vbTuHost .vb-svg').getBoundingClientRect(), d = document.querySelector('#tuDock').getBoundingClientRect(); return { sb: s.bottom, dt: d.top, h: s.height }; });
    ok(b.sb <= b.dt + 1 && b.h >= 185, tag + 'board is big and not covered by the bottom bar', b);
    await page.screenshot({ path: out + '/board_' + vp.width + '.png' });
    // pressed state of the switch
    ok(await page.evaluate(() => document.querySelector('#tfSw [data-tf="board"]').getAttribute('aria-pressed') === 'true' && document.querySelector('#tfSw [data-tf="gauge"]').getAttribute('aria-pressed') === 'false'), tag + 'switch shows which view is on');
    // swipe right goes back to the gauge, swipe left to the board
    const swipe = (dx) => page.evaluate(dx => { const h = document.querySelector('#tuHost'), mk = (t, x) => new Touch({ identifier: 1, target: h, clientX: x, clientY: 300 }); h.dispatchEvent(new TouchEvent('touchstart', { touches: [mk('s', 200)], bubbles: true })); h.dispatchEvent(new TouchEvent('touchend', { changedTouches: [mk('e', 200 + dx)], bubbles: true })); }, dx);
    await swipe(120); await wait(250); ok(await page.evaluate(() => tuFull) === 'gauge', tag + 'swipe right goes to the gauge');
    await swipe(-120); await wait(250); ok(await page.evaluate(() => tuFull) === 'board', tag + 'swipe left goes to the board');
    // back
    await page.click('#tfBack'); await wait(300);
    ok(await page.evaluate(() => tuFull === null && vbTu.el.classList.contains('shut') && !document.getElementById('tuHost').classList.contains('tf')), tag + 'back returns to the Tuner page, card closed again');
    ok(await vis(page, '#tuPick') && await vis(page, '.tu-ladder'), tag + 'Tuner page content is back');
    // the card's Open the board button goes to the full-screen board, with the tuner off
    await page.click('#vbTuHost .vb-tg'); await wait(400);
    ok(await page.evaluate(() => tuFull === 'board' && !tuOn), tag + 'Open the board opens the full-screen board with the tuner off');
    await page.click('#tfBack'); await wait(200);
    // Tuner on opens the last view
    await page.evaluate(SETUP); await page.evaluate(() => { tuStop(); Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: async () => T.dest.stream, configurable: true }); }); await wait(300);
    await page.click('#tuStart'); await wait(900);
    ok(await page.evaluate(() => tuOn && tuFull === 'board'), tag + 'Tuner on opens the full screen on the last used view');
    await page.evaluate(() => T.tone(T.at(0))); await wait(1500);
    const st = await page.evaluate(() => ({ note: document.getElementById('tfNote').textContent, left: parseFloat(document.getElementById('tfNeedle').style.left) }));
    ok(/Sa/.test(st.note) && Math.abs(st.left - 50) < 8, tag + 'the strip follows the sung note, near the middle when in tune', st);
    await page.click('#tfSw button[data-tf="gauge"]'); await wait(300);
    ok(await page.evaluate(() => tuOn && tuFull === 'gauge'), tag + 'switching view keeps the tuner listening');
    await page.click('#tuStart'); await wait(300);
    ok(await page.evaluate(() => !tuOn && tuFull === 'gauge'), tag + 'Tuner off stays on the full screen');
    // leaving the tab closes the full screen
    await page.click('.tab[data-tab="svara"]'); await wait(300);
    ok(await page.evaluate(() => tuFull === null), tag + 'changing tab closes the full screen');
    ok(errors.length === 0, tag + 'no page errors', errors); await ctx.close();
  }
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
