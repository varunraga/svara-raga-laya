// Moving between tabs and between Guide pages: both pages slide together, the bars never move, nothing jumps on arrival,
// and sliders, sideways rows, full screens and the Guide keep their own swipes.  node tests/swipe_pages_test.js 8765
const { chromium } = require('playwright'); const PORT = process.argv[2] || 8765;
let pass = 0, fail = 0; const ok = (c, m, x) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c || x === undefined ? '' : '  ' + JSON.stringify(x))); };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  for (const [W, theme] of [[393, 'light'], [360, 'dark']]) {
    console.log('--', W, theme);
    const c = await b.newContext({ viewport: { width: W, height: 800 }, isMobile: true, hasTouch: true, permissions: ['microphone'] }), p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_whats_seen', '2099'); });
    await p.goto('http://localhost:' + PORT + '/index.html'); await p.waitForTimeout(3500); await p.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
    const cd = await c.newCDPSession(p), T = (type, x, y) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const down = async (x0, x1, y, y1) => { await T('touchStart', x0, y); for (let i = 1; i <= 10; i++) { await T('touchMove', x0 + (x1 - x0) * i / 10, y + ((y1 === undefined ? y : y1) - y) * i / 10); await p.waitForTimeout(16); } };
    const swipe = async (...a) => { await down(...a); await T('touchEnd'); await p.waitForTimeout(480); };
    const R = W - 50, L = 50;
    const tab = () => p.evaluate(() => $('.pane.on').dataset.pane), sec = () => p.evaluate(() => gdSec);
    const clean = () => p.evaluate(() => !document.querySelector('.pg-on,.pg-mv,.pg-ab') && !document.body.classList.contains('pg-tabs') && ![...document.querySelectorAll('.pane')].some(e => e.style.transform || e.style.top || e.style.transition));
    const look = () => p.evaluate(() => { const q = s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.width].map(Math.round).join(); };
      const vis = [...document.querySelectorAll('.pane')].filter(e => getComputedStyle(e).display !== 'none').map(e => { const r = e.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top) }; }).sort((a, b) => a.l - b.l);
      return { bars: q('.appbar') + ' ' + q('.nav'), sw: document.documentElement.scrollWidth, vv: visualViewport.width, vis, head: Math.round($('.appbar').getBoundingClientRect().bottom) }; });
    const rest = await look();
    // tabs, starting from a scrolled page
    await p.evaluate(() => scrollTo(0, 200)); await p.waitForTimeout(80);
    await down(R, L, 600); const mid = await look();
    ok(mid.vis.length === 2 && Math.abs(mid.vis[0].r - mid.vis[1].l) <= 1, 'both tabs are on the screen, side by side, no empty gap', mid.vis);
    ok(mid.bars === rest.bars && mid.sw === W && mid.vv === W, 'heading and tab bar do not move and the page does not get wider', mid);
    ok(mid.vis[1].t === mid.head, 'the coming tab starts right under the heading though the old one was scrolled', mid);
    await T('touchEnd'); await p.waitForTimeout(480);
    ok(await tab() === 'raga' && await clean(), 'swipe left: Raga, and everything tidied up');
    // nothing jumps on arrival: compare just before the end with just after
    for (const t of ['laya', 'abhyasa']) { await down(R, L, t === 'laya' ? 250 : 170); await p.evaluate(() => { const m = PG.now; pgAt(m, -m.dir * m.w); }); await p.waitForTimeout(260);
      const pos = () => p.evaluate(t => [...document.querySelectorAll('.pane[data-pane=' + t + '] *')].map(e => { const r = e.getBoundingClientRect(); return (e.id || e.className || e.tagName) + [r.left, r.top, r.width, r.height].map(x => x.toFixed(1)).join(); }), t);
      const a = await pos(); await T('touchEnd'); await p.waitForTimeout(700); const b2 = await pos(), diff = a.filter((x, i) => x !== b2[i]);
      ok(await tab() === t && a.length > 100 && !diff.length, t + ' arrives without a jump', diff); }
    await swipe(R, L, 170); ok(await tab() === 'abhyasa' && await clean(), 'last tab: a further swipe stays');
    await swipe(L, R, 250); ok(await tab() === 'laya', 'swipe right goes back, also when started on a search box area');
    await p.evaluate(() => go('laya')); await down(R, L, 250); for (let x = L; x < R - 10; x += 40) { await T('touchMove', x, 250); await p.waitForTimeout(16); } await T('touchEnd'); await p.waitForTimeout(400); ok(await tab() === 'laya' && await clean(), 'changing your mind half-way stays on the same tab');
    await swipe(200, 205, 600, 300); ok(await tab() === 'laya', 'up and down only scrolls');
    // taps and Back
    await p.tap('.tab[data-tab="svara"]'); await p.waitForTimeout(90); const tp = await look(); ok(await tab() === 'svara' && tp.vis.length === 2 && tp.bars === rest.bars, 'tapping a tab changes it at once and both pages slide', tp); await p.waitForTimeout(350); ok(await clean(), 'tidy after the tap');
    for (const t of ['raga', 'abhyasa', 'laya', 'svara', 'raga']) { await p.tap('.tab[data-tab="' + t + '"]'); await p.waitForTimeout(40); } await p.waitForTimeout(400); ok(await tab() === 'raga' && await clean(), 'five quick taps end on the last one');
    await p.goBack().catch(() => {}); await p.waitForTimeout(500); ok(await tab() === 'svara' && await clean(), 'Back slides to the tab on the left');
    await down(R, L, 600); await p.evaluate(() => navBackStep()); await T('touchEnd'); await p.waitForTimeout(400); ok(await clean() && await p.evaluate(() => $$('.pane').filter(e => getComputedStyle(e).display !== 'none').length) === 1, 'Back in the middle of a swipe leaves one clean page');
    // things that keep their own swipe
    await p.evaluate(() => { go('svara'); }); await p.waitForTimeout(200);
    const sl = await p.evaluate(() => { const e = [...document.querySelectorAll('#paneSvara input[type=range]')].find(x => x.offsetParent); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left, w: r.width, y: r.top + r.height / 2, v: e.value, id: e.id }; });
    await swipe(sl.x + sl.w * .7, sl.x + sl.w * .3, sl.y); ok(await tab() === 'svara' && await p.evaluate(i => document.getElementById(i).value, sl.id) !== sl.v, 'a slider still slides, the tab stays', sl);
    await p.evaluate(() => { go('raga'); tfOpen('gauge'); }); await p.waitForTimeout(600); await swipe(R, L, 300); ok(await p.evaluate(() => $('.pane.on').dataset.pane === 'raga' && tuFull === 'board'), 'full-screen Tuner: swipe goes Gauge to Violin board and does not leave for Laya');
    await p.evaluate(() => { tfClose(); tuStop && tuStop(); go('svara'); }); await p.waitForTimeout(300);
    // Guide
    await p.evaluate(() => gdOpen('quick')); await p.waitForTimeout(900); await p.evaluate(() => { $('#gdScroll').scrollTop = 260; $('#gdChips').dataset.same = '1'; }); await p.waitForTimeout(80);
    const strip0 = await p.evaluate(() => JSON.stringify($('#gdChips').getBoundingClientRect()));
    await down(R, L, 600); const g = await p.evaluate(() => { const v = [...$$('#gdPages>.gd-page')].map(e => e.getBoundingClientRect()); return { n: v.length, gap: Math.round(v[1].left - v[0].right), top: Math.round(v[1].top - $('#gdChips').getBoundingClientRect().bottom), strip: JSON.stringify($('#gdChips').getBoundingClientRect()), sw: $('#gdScroll').scrollWidth }; });
    ok(g.n === 2 && g.gap === 0 && g.top === 8 && g.strip === strip0 && g.sw <= W, 'Guide: next page beside this one, its top under the strip, strip still', g);
    await T('touchEnd'); await p.waitForTimeout(450);
    const g2 = await p.evaluate(() => ({ s: gdSec, t: $('#gdTitle').textContent, sel: $('#gdChips [aria-selected="true"]').dataset.sec, same: $('#gdChips').dataset.same, n: $$('#gdPages>*').length, y: $('#gdScroll').scrollTop, tab: $('.pane.on').dataset.pane }));
    ok(g2.s === 'svara' && g2.t === 'Svara' && g2.sel === 'svara' && g2.same === '1' && g2.n === 1 && g2.y === 0 && g2.tab === 'svara', 'Guide: Svara opens at its top, strip marked and not rebuilt, the app behind did not move', g2);
    const order = ['svara']; for (let i = 0; i < 5; i++) { await swipe(R, L, 600); order.push(await sec()); } ok(order.join() === 'svara,raga,laya,abhyasa,tips,tips', 'Guide: swipes follow the strip and stop at Tips', order);
    await swipe(L, R, 600); ok(await sec() === 'abhyasa', 'Guide: swipe right goes back');
    await p.tap('#gdChips button[data-sec="raga"]'); await p.waitForTimeout(450); ok(await sec() === 'raga' && await p.evaluate(() => $$('#gdPages>*').length) === 1, 'Guide: tapping the strip slides too');
    for (const s of ['tips', 'quick', 'laya']) { await p.tap('#gdChips button[data-sec="' + s + '"]'); await p.waitForTimeout(40); } await p.waitForTimeout(450); ok(await sec() === 'laya' && await p.evaluate(() => $$('#gdPages>*').length) === 1, 'Guide: quick taps end on the last page');
    await p.evaluate(() => { gdOpen('about'); }); await p.waitForTimeout(300); await swipe(L, R, 400); ok(await sec() === 'tips', 'Guide: from About, right goes to Tips');
    await down(L, R, 600); await p.evaluate(() => navBackStep()); await T('touchEnd'); await p.waitForTimeout(400); ok(await sec() === null && await p.evaluate(() => !!$('.gd-hero')), 'Guide: Back in the middle of a swipe shows the Guide list');
    // Welcome tour
    await p.evaluate(() => { gdClose(); tourOpen(); }); await p.waitForTimeout(500);
    const tr = () => p.evaluate(() => { const b = $('#trPages').getBoundingClientRect(), g = [...$('#trPages').children].map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.left - b.left), Math.round(r.right - b.left)]; }); return { i: trI, h: $('#trH').textContent, ids: document.querySelectorAll('#trH').length, n: g.length, g, w: Math.round(b.width), bh: Math.round(b.height), dot: [...$('#trDots').children].findIndex(e => e.classList.contains('on')), clean: !document.querySelector('.pg-on') && !$('#trPages').style.height, next: $('#trNext').textContent }; });
    const N = await p.evaluate(() => TOUR.length);
    await down(R, L, 420); const t1 = await tr(); ok(t1.n === 2 && t1.g[0][1] === t1.g[1][0], 'tour: both screens side by side while swiping', t1); await T('touchEnd'); await p.waitForTimeout(450);
    const t2 = await tr(); ok(t2.i === 1 && t2.h === 'Svara' && t2.dot === 1 && t2.n === 1 && t2.ids === 1 && t2.clean, 'tour: swipe opens the next screen, dots follow', t2);
    const hs = []; for (let i = 0; i < N; i++) { await swipe(R, L, 420); hs.push((await tr()).i); } const t3 = await tr(); ok(t3.i === N - 1 && t3.next === 'Start' && await p.evaluate(() => tourIsOpen()), 'tour: stops at the last screen and stays open', hs);
    await swipe(L, R, 420); ok((await tr()).i === N - 2, 'tour: swipe right goes back');
    await p.tap('#trBack'); await p.waitForTimeout(400); await p.tap('#trNext'); await p.waitForTimeout(40); await p.tap('#trNext'); await p.waitForTimeout(450); const t4 = await tr(); ok(t4.i === N - 1 && t4.n === 1 && t4.clean, 'tour: Back and quick Next taps still work', t4);
    await swipe(L, R, 420); await swipe(L, R, 420); await down(L, R, 420); await p.evaluate(() => navBackStep()); await T('touchEnd'); await p.waitForTimeout(400); ok(await p.evaluate(() => !tourIsOpen() && !document.querySelector('.pg-on')), 'tour: Back in the middle of a swipe closes it cleanly');
    ok(!errs.length, 'no errors', errs); await c.close();
  }
  // reduced motion
  { const c = await b.newContext({ viewport: { width: 393, height: 800 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), p = await c.newPage(); await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_whats_seen', '2099'); }); await p.goto('http://localhost:' + PORT + '/index.html'); await p.waitForTimeout(2500);
    const cd = await c.newCDPSession(p), T = (type, x, y) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); const sw = async () => { await T('touchStart', 340, 600); for (let i = 1; i < 11; i++) { await T('touchMove', 340 - 28 * i, 600); await p.waitForTimeout(16); } await T('touchEnd'); await p.waitForTimeout(200); };
    await sw(); ok(await p.evaluate(() => $('.pane.on').dataset.pane) === 'raga', 'reduced motion: swipe changes the tab without sliding'); await p.evaluate(() => gdOpen('quick')); await p.waitForTimeout(300); await sw(); ok(await p.evaluate(() => gdSec) === 'svara', 'reduced motion: Guide too'); await c.close(); }
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})();
