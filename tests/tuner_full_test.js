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
    await page.addInitScript(require('./noblock'));
    await page.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_whats_seen', '2026-12-23a'); });
    await page.goto(`http://localhost:${port}/index.html`); await page.waitForLoadState('networkidle');
    await page.click('.tab[data-tab="raga"]'); await wait(400);
    const tag = vp.width + 'x' + vp.height + ': ';
    // main page: two sections, each with its own Tuner on; nothing floating
    ok(await vis(page, '#tuSecG') && await vis(page, '#tuOnG') && await vis(page, '#tuSecB') && await vis(page, '#tuOnB'), tag + 'Gauge and Violin board headings, each with a Tuner on button');
    ok(!(await vis(page, '#tuDock')) && !(await vis(page, '#tuLadder')) && !(await vis(page, '.tu-note')), tag + 'no floating bar, svara buttons or note readout on the Tuner page');
    const ob = await page.evaluate(() => { const r = document.querySelector('#tuOnG').getBoundingClientRect(); return { w: r.width, h: r.height }; });
    ok(ob.w < 200 && ob.h >= 44, tag + 'Tuner on buttons are compact, not stretched', ob);
    ok(!(await vis(page, '#tfHead')), tag + 'no full-screen header on the Tuner page');
    ok(await page.evaluate(() => vbTu.el.classList.contains('shut') && vbTu.el.classList.contains('vb-tuner')), tag + 'Violin board card is a closed preview');
    const pv = await page.evaluate(() => { const m = [...document.querySelectorAll('#vbTuHost .vb-mini')].map(e => e.getBoundingClientRect()); return { n: m.length, w: m.map(r => Math.round(r.width)), h: Math.round(m[0].height), dots: document.querySelectorAll('#vbTuHost .vb-mini.b circle').length }; });
    ok(pv.n === 2 && Math.abs(pv.w[0] - pv.w[1]) <= 2 && pv.h >= 200 && pv.dots === 7, tag + 'preview is violin and neck photo 50:50, tall, with 7 svara dots', pv);
    await page.screenshot({ path: out + '/main_' + vp.width + '.png' });
    // tapping the gauge opens the gauge full screen with the tuner off
    await page.click('.tu-gauge'); await wait(300);
    ok(await page.evaluate(() => tuFull === 'gauge' && !tuOn && document.getElementById('tuHost').classList.contains('tf-g')), tag + 'tapping the gauge opens it full screen, tuner off');
    ok(await vis(page, '#tfSw') && await vis(page, '#tfBack') && await vis(page, '#tfRaga'), tag + 'switch, back button and raga chip visible');
    ok(await page.evaluate(() => !document.querySelector('.nav').offsetHeight && !document.querySelector('.appbar').offsetHeight && document.body.classList.contains('tf-full')), tag + 'tab bar and top bar are hidden');
    ok(!(await vis(page, '#paneRaga .banner')), tag + 'banner hidden');
    const g = await page.evaluate(() => { const l = document.querySelector('#tuLadder').getBoundingClientRect(), d = document.querySelector('#tuDock').getBoundingClientRect(); return { ladB: l.bottom, dockT: d.top, dockB: d.bottom, vh: innerHeight }; });
    ok(g.ladB <= g.dockT + 1 && g.dockB <= g.vh + 1, tag + 'svara buttons not covered; dock sits at the bottom of the screen', g);
    ok(await vis(page, '#tuTp') && await vis(page, '#tuStart') && await vis(page, '#tuRefBtn'), tag + 'dock has Tuner on, Tuning note and the Tanpura strip');
    await page.screenshot({ path: out + '/gauge_' + vp.width + '.png' });
    // raga chip opens the raga picker
    await page.click('#tfRaga'); await wait(400);
    ok(await page.evaluate(() => !!document.querySelector('dialog[open], .modal.open, #ragaSheet:not([hidden]), .sheet.open, [role="dialog"]:not([hidden])')), tag + 'raga chip opens the raga picker');
    await page.keyboard.press('Escape'); await wait(300);
    if (await page.evaluate(() => tuFull === null)) { await page.click('.tu-gauge'); await wait(300); }
    // switch to board
    await page.click('#tfSw button[data-tf="board"]'); await wait(500);
    ok(await page.evaluate(() => tuFull === 'board' && !vbTu.el.classList.contains('shut')), tag + 'board view: card open');
    ok(await vis(page, '#vbTuHost .vb-svg') && await vis(page, '#tfStrip') && !(await vis(page, '.tu-gauge')), tag + 'board shown, needle strip shown, gauge hidden');
    ok(/Not listening/.test(await page.textContent('#tfNote')), tag + 'strip says Not listening when the tuner is off');
    const b = await page.evaluate(() => { const s = document.querySelector('#vbTuHost .vb-svg').getBoundingClientRect(), d = document.querySelector('#tuDock').getBoundingClientRect(); return { sb: s.bottom, dt: d.top, h: s.height }; });
    ok(b.sb <= b.dt + 1 && b.h >= 185, tag + 'board is big and not covered by the bottom bar', b);
    await page.screenshot({ path: out + '/board_' + vp.width + '.png' });
    ok(await page.evaluate(() => document.querySelector('#tfSw [data-tf="board"]').getAttribute('aria-pressed') === 'true' && document.querySelector('#tfSw [data-tf="gauge"]').getAttribute('aria-pressed') === 'false'), tag + 'switch shows which view is on');
    // swipe right goes back to the gauge, swipe left to the board
    const swipe = (dx) => page.evaluate(dx => { const h = document.querySelector('#tuHost'), mk = (t, x) => new Touch({ identifier: 1, target: h, clientX: x, clientY: 300 }); h.dispatchEvent(new TouchEvent('touchstart', { touches: [mk('s', 200)], changedTouches: [mk('s', 200)], bubbles: true })); h.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [mk('e', 200 + dx)], bubbles: true })); }, dx);
    await swipe(120); await wait(250); ok(await page.evaluate(() => tuFull) === 'gauge', tag + 'swipe right goes to the gauge');
    await swipe(-120); await wait(250); ok(await page.evaluate(() => tuFull) === 'board', tag + 'swipe left goes to the board');
    // back
    await page.click('#tfBack'); await wait(300);
    ok(await page.evaluate(() => tuFull === null && vbTu.el.classList.contains('shut') && !document.getElementById('tuHost').classList.contains('tf') && !document.body.classList.contains('tf-full')), tag + 'back returns to the Tuner page with the tab bar');
    ok(await vis(page, '#tuPick') && await vis(page, '.nav'), tag + 'Tuner page content and tab bar are back');
    // tapping the violin board card opens the full-screen board with the tuner off
    await page.click('#vbTuHost .vb-tg'); await wait(400);
    ok(await page.evaluate(() => tuFull === 'board' && !tuOn), tag + 'tapping the board card opens the full-screen board, tuner off');
    await page.click('#tfBack'); await wait(200);
    // each Tuner on opens its own screen with the microphone on
    await page.evaluate(SETUP); await page.evaluate(() => { tuStop(); Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: async () => T.dest.stream, configurable: true }); }); await wait(300);
    await page.click('#tuOnB'); await wait(500); await page.click('#tuReadyGo'); await wait(900);
    ok(await page.evaluate(() => tuOn && tuFull === 'board'), tag + 'Violin board Tuner on opens the board full screen, listening');
    await page.evaluate(() => T.tone(T.at(0))); await wait(1500);
    const st = await page.evaluate(() => ({ note: document.getElementById('tfNote').textContent, left: parseFloat(document.getElementById('tfNeedle').style.left), guide: document.getElementById('tfGuide').textContent }));
    ok(/Sa/.test(st.note) && !/Stop tuner|\u00b7/.test(st.note) && Math.abs(st.left - 50) < 8, tag + 'the strip shows the note name and follows the sung note', st);
    ok(st.guide.length > 0, tag + 'a guidance line shows under the strip', st);
    await page.click('#tfSw button[data-tf="gauge"]'); await wait(300);
    ok(await page.evaluate(() => tuOn && tuFull === 'gauge'), tag + 'switching view keeps the tuner listening');
    await page.click('#tuStart'); await wait(300);
    ok(await page.evaluate(() => !tuOn && tuFull === 'gauge'), tag + 'Tuner off in the dock stays on the full screen');
    await page.click('#tfBack'); await wait(300);
    await page.click('#tuOnG'); await wait(500); await page.click('#tuReadyGo'); await wait(900);
    ok(await page.evaluate(() => tuOn && tuFull === 'gauge'), tag + 'Gauge Tuner on opens the gauge full screen, listening');
    await page.click('#tuStart'); await wait(300);
    // leaving the tab closes the full screen
    await page.evaluate(() => document.querySelector('.tab[data-tab="svara"]').click()); await wait(300);
    ok(await page.evaluate(() => tuFull === null), tag + 'changing tab closes the full screen');
    ok(errors.length === 0, tag + 'no page errors', errors); await ctx.close();
  }
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
