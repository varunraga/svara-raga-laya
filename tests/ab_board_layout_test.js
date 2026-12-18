// Abhyasa with the violin board: the Violin button only on the practice page, the board in the page under the Tala hand
// gesture, the lesson as one running line that follows the playing svara and can be slid to play from a point,
// and banners folding away inside a lesson or a Sadhana page.  Run: python3 -m http.server 8765 &  then  node tests/ab_board_layout_test.js [dir]
const { chromium } = require('playwright');
const URL = 'http://localhost:8765/index.html';
const out = process.argv[2] || '/tmp/srl_abl';
require('fs').mkdirSync(out, { recursive: true });
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL); await page.waitForLoadState('networkidle');
  await page.evaluate(() => { S.vb = { hintSeen: true }; });
  const shot = n => page.screenshot({ path: `${out}/${n}.png` });
  const disp = sel => page.$eval(sel, e => getComputedStyle(e).display);

  // ---- banners: main pages keep them, a lesson / a Sadhana page folds them away
  for (const t of ['svara', 'raga', 'laya', 'abhyasa']) { await page.click(`.tab[data-tab="${t}"]`); await wait(150); ok(await page.$eval(`.pane[data-pane="${t}"] .banner`, e => getComputedStyle(e).display !== 'none'), `${t}: the banner shows on the main page`); }
  await page.click('.ab-n[data-t="sarali"][data-n="4"]'); await wait(400);
  ok(await disp('#paneAbhyasa .banner') === 'none', 'Abhyasa: the banner folds away on a lesson\'s settings page');
  ok(await disp('#abVbBtn') === 'none', 'Abhyasa settings page: no Violin button');
  ok(await page.$eval('#vbAbSheet', e => !e.classList.contains('on') && getComputedStyle(e).display === 'none'), 'Abhyasa settings page: no board');
  await page.click('#abPlay'); await wait(500);
  ok(await disp('#paneAbhyasa .banner') === 'none', 'Abhyasa: the banner stays folded on the practice page');
  ok(await disp('#abVbBtn') !== 'none', 'practice page: the Violin button is on the bar');
  ok(await page.$eval('#vbAbSheet', e => getComputedStyle(e).display === 'none') && await disp('#paneAbhyasa .ab-book') !== 'none', 'practice page: the board is off at first and the lines show');
  { const hh = await page.evaluate(() => Math.round(document.querySelector('#abBar').getBoundingClientRect().height)); ok(hh < 130, 'the bar is two short rows (Stop beside Pause; the sliders are 40 px tall for touch)' + ' [' + hh + ' px]'); }
  await page.click('#abVbBtn'); await wait(500);
  const L = await page.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); const a = r('#abPin'), b = r('#vbAbSheet'), c = r('#abRun'), d = r('#abBar'); return { pin: [a.top, a.bottom], sh: [b.top, b.bottom, b.width], run: [c.top, c.bottom], bar: d.top, sc: document.documentElement.scrollHeight, vh: innerHeight, lines: getComputedStyle(document.querySelector('#paneAbhyasa .ab-book')).display, pills: document.querySelectorAll('#abRunTrk .rn-s').length, seq: abSess.B.seq.length, lns: document.querySelectorAll('#abRunTrk .rn-ln').length, lines2: abSess.B.lines }; });
  ok(L.sh[2] > 250 && L.sh[1] - L.sh[0] > 330, 'board on: the board is big enough to read', L);
  ok(L.pin[0] >= 0 && L.pin[1] <= L.sh[0] + 1 && L.sh[1] <= L.run[0] + 1 && L.run[1] <= L.bar, 'board on: hand gesture, board, running line and bar sit one under the other without overlap', L);
  ok(L.sc <= L.vh + 1, 'board on: the page does not need scrolling', L);
  ok(L.lines === 'none', 'board on: the lines card is replaced by the running line');
  ok(L.pills === L.seq && L.lns === L.lines2, 'running line: one pill for each svara and one tag for each line', L);
  ok(await disp('#abHead') === 'none' && await page.$eval('#abPinNameTx', e => e.textContent.includes('Sarali varisai 4')), 'board on: the title bar folds away and the name sits in the hand-gesture card');
  ok(await page.$eval('#abBar .ab-vols', e => getComputedStyle(e).display !== 'none'), 'board on, not playing: the volume sliders show');
  await shot('board_on_idle');

  // ---- it follows the playing svara
  await page.click('#abPlay'); await wait(6500);
  const F = await page.evaluate(() => { const sc = document.querySelector('#abRun'), c = sc.querySelector('.rn-s.cur'); if (!c) return null; const r = c.getBoundingClientRect(), s = sc.getBoundingClientRect(); return { i: +c.dataset.i, mid: (r.left + r.width / 2 - s.left) / s.width, passed: sc.querySelectorAll('.rn-s.pd').length, boardCur: vbAb.cur }; });
  ok(F && Math.abs(F.mid - 0.34) < 0.06 && F.passed === F.i, 'playing: the lit svara sits at the gold marker and the ones before it are dimmed', F);
  ok(await page.$eval('#abBar .ab-vols', e => getComputedStyle(e).display === 'none') && await page.evaluate(() => document.querySelector('#abBar').getBoundingClientRect().height < 70), 'playing: the bar is one slim row (volume sliders hidden)');
  await shot('board_on_play');

  // ---- slide it while it plays: the lesson jumps to the svara under the marker (native touch scroll)
  const cdp = await ctx.newCDPSession(page);
  const swipe = async (dx) => { const b = await (await page.$('#abRun')).boundingBox(), y = b.y + b.height / 2, n = Math.ceil(Math.abs(dx) / 20); let x = b.x + b.width / 2 + (dx > 0 ? -dx / 2 : -dx / 2) + (dx < 0 ? 0 : 0);
    x = dx < 0 ? b.x + b.width - 40 : b.x + 40; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let k = 0; k < n; k++) { x += Math.sign(dx) * 20; await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] }); await wait(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const box = await (await page.$('#abRun')).boundingBox();
  const startI = await page.evaluate(() => abRun ? abRun.plan.ev[abRun.pe].i : -1);
  const sl0 = await page.$eval('#abRun', e => e.scrollLeft);
  await swipe(-300);
  await wait(900); console.log('scrollLeft', sl0, await page.$eval('#abRun', e => e.scrollLeft));
  const J = await page.evaluate(() => ({ now: abRun ? abRun.plan.ev[abRun.pe].i : -1, run: !!abRun, cur: +document.querySelector('#abRun .rn-s.cur')?.dataset.i }));
  ok(J.run && J.now > startI + 3, 'sliding the line while playing jumps the lesson ahead and keeps playing', { startI, J });
  await page.click('#abPause, #abPlay'); await wait(300);   // Pause

  // ---- slide it while stopped: that svara becomes the starting point; Play starts there
  const sc0 = await page.evaluate(() => abSess.startAt);
  await swipe(-260);
  await wait(900);
  const K = await page.evaluate(() => { const e = abEvAt(abSess.startAt), st = document.querySelector('#abRun .rn-s.start'); return { at: abSess.startAt, i: e && e.i, st: st && +st.dataset.i, pin: document.querySelector('#abPinSub').textContent, run: !!abRun }; });
  ok(!K.run && K.st === K.i && K.at !== sc0, 'sliding the line while stopped chooses the starting point and shows it', { sc0, K });
  await shot('board_slid');
  await page.click('#abPlay'); await wait(2600);
  const P1 = await page.evaluate(() => ({ now: abRun ? abRun.plan.ev[abRun.pe].i : -1 }));
  ok(P1.now >= K.i && P1.now <= K.i + 8, 'Play then starts from the chosen svara', { K, P1 });
  await page.click('#abPlay'); await wait(300);

  // ---- the close-up neck slides by a finger too
  await page.evaluate(() => { vbSlideTo(vbAb, 0); }); await wait(700);
  { const b = await page.evaluate(() => { const r = document.querySelector('#vbAbSheet .vb-svg').getBoundingClientRect(); return { x: r.left + r.width * 0.65, y: r.top + r.height * 0.7 }; });
    let y = b.y; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x, y }] });
    for (let k = 0; k < 12; k++) { y -= 14; await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: b.x, y }] }); await wait(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(300);
    const s1 = await page.evaluate(() => ({ st: vbAb.st, sy: scrollY }));
    ok(s1.st > 15 && s1.sy === 0, 'dragging the close-up up with a finger slides it down the neck and does not scroll the page', s1); }
  // ---- tap a line tag / a svara
  await page.click('#abRunTrk .rn-ln[data-l="2"]'); await wait(700);
  const T = await page.evaluate(() => { const e = abEvAt(abSess.startAt); return { line: e.line, i: e.i, per: abSess.B.per }; });
  ok(T.line === 2 && T.i === 2 * T.per, 'tapping "Line 3" chooses the start of line 3', T);
  await page.click('#abRunTrk .rn-s[data-i="' + (T.i + 3) + '"]'); await wait(600);
  ok(await page.evaluate(i => abEvAt(abSess.startAt).i === i, T.i + 3), 'tapping a svara chooses it');

  // ---- a mouse can drag it too
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p2 = await ctx2.newPage(); await p2.goto(URL); await p2.waitForLoadState('networkidle');
  await p2.evaluate(() => { S.vb = { hintSeen: true, sheet: true }; });
  await p2.click('.tab[data-tab="abhyasa"]'); await wait(200); await p2.click('.ab-n[data-t="sarali"][data-n="4"]'); await wait(300); await p2.click('#abPlay'); await wait(500);
  const b2 = await (await p2.$('#abRun')).boundingBox();
  await p2.mouse.move(b2.x + 300, b2.y + 28); await p2.mouse.down(); for (let k = 1; k <= 12; k++) await p2.mouse.move(b2.x + 300 - k * 22, b2.y + 28); await p2.mouse.up(); await wait(700);
  const M = await p2.evaluate(() => { const e = abEvAt(abSess.startAt); return { i: e.i, st: +document.querySelector('#abRun .rn-s.start').dataset.i }; });
  ok(M.i > 3 && M.st === M.i, 'dragging with a mouse chooses a later starting point', M);
  await ctx2.close();

  // ---- one-line practice / notation
  await page.evaluate(() => { abPrefs().write = 'kn'; abRenderNotes(); });
  ok(await page.$eval('#abRunTrk .rn-s[data-i="1"]', e => e.textContent.trim()) !== 'ri', 'the running line is written in the notation chosen for the lesson');
  await page.evaluate(() => { abPrefs().write = 'sa'; abRenderNotes(); });

  // ---- a Violin-off lesson goes back to the lines; result page has no board
  await page.click('#abVbBtn'); await wait(300);
  ok(await disp('#paneAbhyasa .ab-book') !== 'none' && await page.$eval('.ab-runw', e => getComputedStyle(e).display === 'none'), 'Violin button off: the lines are back and the running line is gone');

  // ---- leaving: back on the home page the banner is back
  await page.click('#abStop'); await wait(300); await page.click('#abHead'); await wait(300);
  ok(await page.$eval('#paneAbhyasa .banner', e => getComputedStyle(e).display !== 'none'), 'back on the lesson list the banner returns');

  // ---- a piece (geetham): its lines run too
  await page.evaluate(() => { S.vb.sheet = true; vbSync(); });
  const pid = await page.evaluate(() => { const t = AB_TYPES.find(x => x.id !== 'sarali' && x.id !== 'alankara' && x.id !== 'janta' && x.id !== 'datu'); return t ? t.id : null; });
  console.log('piece type', pid);

  // ---- Sadhana (Raga tab): banner folds away inside a Sadhana page
  await page.click('.tab[data-tab="raga"]'); await wait(300); await page.evaluate(() => tuSetView('practice', true)); await wait(300);
  ok(await page.$eval('#paneRaga .banner', e => getComputedStyle(e).display !== 'none'), 'Sadhana: banner shows on the list of practice types');
  await page.click('.pr-mode'); await wait(400);
  ok(await page.$eval('#paneRaga .banner', e => getComputedStyle(e).display === 'none'), 'Sadhana: the banner folds away inside one practice type');
  await shot('sadhana_nobanner');
  await page.click('#prBack'); await wait(300);
  ok(await page.$eval('#paneRaga .banner', e => getComputedStyle(e).display !== 'none'), 'Sadhana: the banner is back on the list');

  ok(errors.length === 0, 'no console errors', errors);
  await browser.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
