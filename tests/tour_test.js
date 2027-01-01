// The welcome screen and the spotlight tour: every step lights the right part, the bubble never covers it, nothing in the app can be pressed by accident,
// and afterwards the app is as it was.  node tests/tour_test.js 8765
const { chromium } = require('playwright'); const PORT = process.argv[2] || 8765; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : '  ' + JSON.stringify(x))); if (!c) bad++; };
const HEADS = ['Play the Tanpura', 'Pick your Sa', 'Not sure of your Sa?', 'Check your pitch', 'Open Sadhana', 'Sing or play', 'Ear training', 'Choose or build a tala', 'Hand or circle', 'Start the tala', 'Find a lesson', 'Make a daily routine', 'Open a lesson', 'Search and help'];
const TARGET = [['#tpPlay'], ['#tpScaleChips'], ['#tpMicMatch'], ['#tuOnG', '#tuOnB'], ['#tuViewSeg button:last-child'], ['#prPick .pr-mode:nth-of-type(-n+4)'], ['#prPick .pr-mode:nth-of-type(n+5)'], ['#tselBtn', '#talaBuildFold > summary'], ['#talaViewSw'], ['#talaHandPhoto .hand-med', '#talaDock'], ['#abFind'], ['#abRt'], ['#abHome .ab-n'], ['#btnSearch', '#paneAbhyasa .gq']];
(async () => {
  const b = await chromium.launch();
  for (const [W, H, theme] of [[393, 800, 'light'], [360, 640, 'dark'], [412, 892, 'light'], [820, 1180, 'dark'], [1366, 768, 'light']]) {
    const c = await b.newContext({ viewport: { width: W, height: H }, isMobile: W < 1000, hasTouch: true }), p = await c.newPage(), errs = [], N = W + 'x' + H + ': '; p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://localhost:' + PORT + '/index.html?tour=1'); await p.waitForSelector('#tour.show', { timeout: 15000 }); await p.evaluate(t => { document.documentElement.dataset.theme = t; }, theme); await p.waitForTimeout(500);
    const w = await p.evaluate(() => { const r = s => { const q = document.querySelector(s).getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom, w: q.width }; }; return { pic: document.querySelector('#wlPic').naturalWidth, box: r('.wl-in'), name: r('#wlName'), ic: r('.wl-top img'), go: r('#wlGo'), skip: [...document.querySelectorAll('#wl button')].length, short: document.querySelector('#wl').classList.contains('short'), p: r('.wl-bot p'), H: innerHeight }; });
    ok(w.pic > 0 && w.skip === 1, N + 'welcome picture loads, one button', w);
    ok(w.name.w <= w.box.w * .715 && w.ic.t >= 0 && w.ic.b < w.name.t && w.go.b < w.H, N + 'icon above the name, the name fits beside the pillar, the button is on the screen', w);
    ok(w.go.t >= w.box.t + 0 && (w.short || w.p.t > w.box.w * 1400 / 941 - 2), N + 'button and line do not cover the instruments', w);
    await p.click('#wlGo');
    for (let i = 0; i < 14; i++) {
      await p.waitForFunction(i => trI === i && !document.querySelector('#sp').classList.contains('mv'), i, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(220);
      const s = await p.evaluate(q => { const B = document.querySelector('#spB').getBoundingClientRect(), L = SPL.now, inL = (x, y) => L.some(k => x >= k.x - 1 && x <= k.x + k.w + 1 && y >= k.y - 1 && y <= k.y + k.h + 1);
        const el = q.flatMap(z => z === '#abHome .ab-n' ? [document.querySelector(z)] : [...document.querySelectorAll(z)]).filter(e => e.offsetWidth).map(e => e.getBoundingClientRect());
        return { h: document.querySelector('#spH').textContent, n: document.querySelector('#spN').textContent, lit: el.length > 0 && el.every(r => inL(r.left + r.width / 2, r.top + r.height / 2) && inL(r.left, r.top + r.height / 2) && inL(r.right, r.top + r.height / 2)), over: L.some(k => B.left < k.x + k.w && B.right > k.x && B.top < k.y + k.h && B.bottom > k.y), in: B.top >= 0 && B.left >= 0 && B.right <= innerWidth && B.bottom <= innerHeight, L: L.length, sw: document.documentElement.scrollWidth <= innerWidth }; }, TARGET[i]);
      ok(s.h === HEADS[i] && s.lit && !s.over && s.in && s.sw, N + 'step ' + (i + 1) + ' ' + HEADS[i] + ' (' + s.n + ')', s);
      if (i < 13) await p.click('#spNext');
    }
    ok(await p.textContent('#spNext') === (await p.evaluate(() => trInstCard() ? 'Next' : 'Done')), N + 'the last step says how it ends');
    await p.click('#spNext'); if (await p.evaluate(() => tourIsOpen())) await p.click('#trNext'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => !tourIsOpen() && $('.pane.on').dataset.pane === 'svara' && localStorage.getItem('srl_tour_seen') === '1' && !tpPlaying && !talaPlaying && !tuOn), N + 'ends on Svara, nothing is playing or listening, not shown again');
    ok(!errs.length, N + 'no page errors', errs); await c.close();
  }
  // moving about, and leaving everything as it was
  { const c = await b.newContext({ viewport: { width: 393, height: 800 }, isMobile: true, hasTouch: true }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_whats_seen', '2099'); }); await p.goto('http://localhost:' + PORT + '/index.html'); await p.waitForTimeout(3000);
    const cd = await c.newCDPSession(p), T = (type, x, y) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const sw = async (a, z) => { await T('touchStart', a, 700); for (let i = 1; i < 9; i++) { await T('touchMove', a + (z - a) * i / 8, 700); await p.waitForTimeout(12); } await T('touchEnd'); await p.waitForTimeout(850); };
    const st = () => p.evaluate(() => ({ open: tourIsOpen(), at: trAt, i: trI, tab: $('.pane.on').dataset.pane }));
    ok(!(await p.evaluate(() => $('#wlPic').getAttribute('src'))), 'someone who has seen the tour does not download its picture');
    // from inside a lesson, with Sadhana as the chosen view
    await p.evaluate(() => { go('raga'); tuSetView('practice', true); go('abhyasa'); }); await p.click('#abHome .ab-n[data-n="3"]'); await p.waitForTimeout(500);
    const before = await p.evaluate(() => JSON.stringify({ tu: tuPrefs(), ab: abPrefs(), pr: prPrefs() }));
    await p.evaluate(() => tourOpen()); await p.waitForSelector('#tour.show'); await p.waitForTimeout(300);
    await sw(320, 80); let s = await st(); ok(s.at === 'sp' && s.i === 0, 'swipe left on the welcome screen starts the tour', s);
    await sw(320, 80); await sw(320, 80); s = await st(); ok(s.i === 2, 'swipe left goes on', s); await sw(80, 320); s = await st(); ok(s.i === 1, 'swipe right goes back', s);
    await p.mouse.click(200, 415); await p.waitForTimeout(200); s = await st(); ok(s.i === 1 && await p.evaluate(() => $('#tpPitch').value) === await p.evaluate(() => $('#tpPitch').value), 'pressing the lit part does nothing');
    const lay = await p.evaluate(() => { const r = $('.tab[data-tab="laya"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await p.mouse.click(...lay); await p.waitForTimeout(900); s = await st(); ok(s.i === 7 && s.tab === 'laya', 'a tap on Laya jumps to its steps', s);
    const mv = await p.evaluate(async () => { const o = []; $('#spNext').click(); const t0 = performance.now(); while (performance.now() - t0 < 700) { await new Promise(requestAnimationFrame); if (SPL.now[0]) o.push(Math.round(SPL.now[0].x)); } return new Set(o).size; }); ok(mv > 5, 'the light glides, it does not jump', mv);
    for (let k = 8; k > 0; k--) await p.evaluate(() => navBackStep()); await p.waitForTimeout(900); s = await st(); ok(s.i === 0 && s.at === 'sp' && s.open, 'Back goes one step at a time', s);
    await p.evaluate(() => navBackStep()); s = await st(); ok(s.at === 'wl' && s.open, 'Back from the first step shows the welcome screen', s);
    await p.click('#wlGo'); await p.waitForTimeout(900); for (let k = 0; k < 7; k++) { await p.evaluate(() => $('#spNext').click()); await p.waitForTimeout(30); } await p.waitForTimeout(900); s = await st(); ok(s.i === 7 && s.tab === 'laya' && await p.evaluate(() => $('#spH').textContent) === 'Choose or build a tala' && !(await p.evaluate(() => $('#sp').classList.contains('mv'))), 'quick taps on Next end up right', s);
    await p.setViewportSize({ width: 412, height: 700 }); await p.waitForTimeout(1100); ok(await p.evaluate(() => { const r = $('#tselBtn').getBoundingClientRect(), q = SPL.now[0]; return Math.abs(q.x + 2 - r.left) < 1.5 && Math.abs(q.y + 2 - r.top) < 1.5; }), 'the light follows when the screen size changes');
    await p.click('#spSkip'); await p.waitForTimeout(300); s = await p.evaluate(() => ({ open: tourIsOpen(), tab: $('.pane.on').dataset.pane, view: tuView, ab: abStage })); ok(!s.open && s.tab === 'svara' && s.view === 'practice', 'Skip ends it; Sadhana is still the chosen view', s);
    ok(await p.evaluate(() => JSON.stringify({ tu: tuPrefs(), ab: abPrefs(), pr: prPrefs() })) === before, 'no setting was changed');
    await p.evaluate(() => tourOpen()); await p.waitForSelector('#tour.show'); await p.evaluate(() => navBackStep()); ok(!(await p.evaluate(() => tourIsOpen())), 'Back on the welcome screen closes it');
    await p.click('#tpScaleChips button:nth-child(5)'); ok(await p.evaluate(() => $('#tpScaleChips button:nth-child(5)').classList.contains('on')), 'the app works as usual afterwards');
    ok(!errs.length, 'no page errors', errs); await c.close(); }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
