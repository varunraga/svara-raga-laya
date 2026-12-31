// Raga tab: a sideways swipe moves Tuner <-> Sadhana; from the Tuner (right) and from Sadhana (left) it carries on to the neighbouring tabs;
// sliders, the 24 px edges, full screens and a running round keep their own swipes.  NODE_PATH=$(npm root -g) node tests/raga_swipe_test.js 8765
const { chromium } = require('playwright'); const PORT = process.argv[2] || 8765;
let pass = 0, fail = 0; const ok = (c, m, x) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : '  ' + JSON.stringify(x))); };
(async () => {
  const b = await chromium.launch();
  for (const [W, theme] of [[393, 'light'], [320, 'dark']]) {
    const N = W + ' ' + theme + ': ';
    const c = await b.newContext({ viewport: { width: W, height: 800 }, isMobile: true, hasTouch: true }), p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_whats_seen', '2099'); localStorage.setItem('srl_inst_no', '1'); });
    await p.goto('http://localhost:' + PORT + '/index.html'); await p.waitForTimeout(2500); await p.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
    const cd = await c.newCDPSession(p), T = (type, x, y) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const swipe = async (x0, x1, y) => { await T('touchStart', x0, y); for (let i = 1; i <= 10; i++) { await T('touchMove', x0 + (x1 - x0) * i / 10, y); await p.waitForTimeout(16); } await T('touchEnd'); await p.waitForTimeout(550); };
    const drag2 = async (x0, x1) => { for (let i = 1; i <= 10; i++) { await T('touchMove', x0 + (x1 - x0) * i / 10, 420); await p.waitForTimeout(16); } };
    const st = () => p.evaluate(() => $('.pane.on').dataset.pane + '/' + tuView);
    const R = W - 50, L = 50, Y = 420;
    await p.evaluate(() => { go('raga'); tuSetView('tuner', true); window.scrollTo(0, 0); }); await p.waitForTimeout(400);
    await swipe(R, L, Y); ok(await st() === 'raga/practice', N + 'left on the Tuner opens Sadhana, same tab', await st());
    ok(await p.evaluate(() => !$('#prView').hidden && $('#tuView').hidden && $$('#tuViewSeg button')[1].getAttribute('aria-pressed') === 'true'), N + 'Sadhana is shown and its button is marked');
    await swipe(L, R, Y); ok(await st() === 'raga/tuner', N + 'right on Sadhana goes back to the Tuner', await st());
    await swipe(L, R, Y); ok(await st() === 'svara/tuner', N + 'right on the Tuner goes on to Svara', await st());
    await swipe(R, L, Y); ok(await st() === 'raga/tuner', N + 'left from Svara arrives at the Raga tab', await st());
    await swipe(R, L, Y); await swipe(R, L, Y); ok(await st() === 'laya/practice', N + 'left on Sadhana goes on to Laya', await st());
    await swipe(L, R, Y); ok(await st() === 'raga/practice', N + 'right from Laya returns to Sadhana', await st());
    // edges and small moves
    await swipe(10, 200, Y); ok((await st()) === 'raga/practice', N + 'a swipe starting in the 24 px edge does nothing here', await st());
    await swipe(200, 170, Y); ok((await st()) === 'raga/practice', N + 'a short drag does nothing', await st());
    await p.evaluate(() => scrollTo(0, 0)); await swipe(200, 205, 700); ok((await st()) === 'raga/practice', N + 'up and down only scrolls');
    // a slider keeps its own drag
    await p.evaluate(() => tuSetView('tuner', true)); await p.waitForTimeout(300);
    const sl = await p.evaluate(() => { const e = [...document.querySelectorAll('#paneRaga input[type=range]')].find(x => x.offsetParent); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left, y: r.top + r.height / 2, w: r.width, id: e.id }; });
    if (sl) { await swipe(sl.x + sl.w * .7, sl.x + sl.w * .3, sl.y); ok((await st()) === 'raga/tuner', N + 'a slider still slides, the view stays', await st()); } else ok(true, N + '(no slider on the Tuner page)');
    // full screen Tuner keeps its two views
    await p.evaluate(() => { window.scrollTo(0, 0); tfOpen('gauge'); }); await p.waitForTimeout(600); await swipe(R, L, 300);
    ok(await p.evaluate(() => $('.pane.on').dataset.pane === 'raga' && tuFull === 'board' && tuView === 'tuner'), N + 'full-screen Tuner: the swipe changes Gauge/Violin board only');
    await p.evaluate(() => { tfClose(); });
    // the page follows the finger
    const clean = () => p.evaluate(() => !document.querySelector('.tu-snap') && !$('#tuHost').classList.contains('pg-on') && !$('#tuHost').style.minHeight && !raSwipeOn && [...$('#tuHost').children].every(e => !e.style.transform && !e.style.transition));
    const pos = () => p.evaluate(() => { const s = document.querySelector('.tu-snap'), k = $('#prView').hidden ? $('#tuView') : $('#prView'); return { snap: s ? new DOMMatrix(getComputedStyle(s).transform).e : null, kid: new DOMMatrix(getComputedStyle(k).transform).e, w: $('#tuHost').clientWidth, sw: document.documentElement.scrollWidth }; });
    const drag = async (x0, x1, y, hold) => { await T('touchStart', x0, y); for (let i = 1; i <= 10; i++) { await T('touchMove', x0 + (x1 - x0) * i / 10, y); await p.waitForTimeout(16); } if (hold) await p.waitForTimeout(150); };
    await p.waitForTimeout(400); await p.evaluate(() => { go('raga'); tuSetView('tuner', true); window.scrollTo(0, 0); }); await p.waitForTimeout(400);
    await drag(R, R - 120, Y); let g = await pos();
    ok(Math.abs(g.snap + 110) < 2 && Math.abs(g.kid - (g.w - 110)) < 2 && g.sw <= W, N + 'half-way: the Tuner has moved with the finger and Sadhana is right beside it', g);
    await p.screenshot({ path: `/tmp/srl_rs_${W}_half.png` });
    await drag2(R - 120, R - 5); await T('touchEnd'); await p.waitForTimeout(450);
    ok((await st()) === 'raga/tuner' && await clean(), N + 'dragged back and let go: still the Tuner, nothing left over', await st());
    await swipe(R, L, Y); await p.waitForTimeout(450); ok((await st()) === 'raga/practice' && await clean(), N + 'after the slide nothing is left over', await st());
    ok(await p.evaluate(() => tuPrefs().view === 'practice'), N + 'the choice is remembered');
    // scrolled far down in Sadhana, the Tuner comes in at its top and does not jump when the slide ends
    await p.evaluate(() => window.scrollTo(0, 600)); await p.waitForTimeout(200); const sy0 = await p.evaluate(() => scrollY);
    const top = () => p.evaluate(() => Math.round([...$('#tuHost').children].find(e => e.id === 'tuPick').getBoundingClientRect().top));
    await drag(L, L + 150, Y); const t1 = await top(), sy1 = await p.evaluate(() => scrollY); await T('touchEnd'); await p.waitForTimeout(500); const t2 = await top();
    ok(sy0 > 200 && sy1 === sy0 && Math.abs(t1 - t2) <= 1 && t2 > 50 && (await st()) === 'raga/tuner' && await clean(), N + 'scrolled down: no jump, the Tuner is at its top', { sy0, sy1, t1, t2 });
    // Reduce Motion: changes at once, without sliding
    await p.emulateMedia({ reducedMotion: 'reduce' }); await p.evaluate(() => window.scrollTo(0, 0)); await drag(R, L, Y); ok(!(await p.evaluate(() => document.querySelector('.tu-snap'))), N + 'Reduce Motion: no sliding');
    await T('touchEnd'); await p.waitForTimeout(300); ok((await st()) === 'raga/practice' && await clean(), N + 'Reduce Motion: it still changes', await st()); await p.emulateMedia({ reducedMotion: 'no-preference' });
    ok(!errs.length, N + 'no page errors', errs);
    await c.close();
  }
  await b.close(); console.log('pass ' + pass + ' fail ' + fail); process.exit(fail ? 1 : 0);
})();
