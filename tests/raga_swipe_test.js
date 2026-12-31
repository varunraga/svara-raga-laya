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
    ok(!errs.length, N + 'no page errors', errs);
    await c.close();
  }
  await b.close(); console.log('pass ' + pass + ' fail ' + fail); process.exit(fail ? 1 : 0);
})();
