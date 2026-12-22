// Result pages: Sadhana (Svara call, Scale walk, Hold a note) and lesson results: flat/sharp on every chip, colour key, a lean to one side,
// last time, tap a chip to hear it, Relaxed/Normal/Strict marking, marks that do not depend on colour.
// Run: python3 -m http.server 8765 &  then  NODE_PATH=$(npm root -g) node tests/result_pages_test.js 8765 [screenshotDir]
const { chromium } = require('playwright');
const until = require('./until');
const port = process.argv[2] || '8765', out = process.argv[3] || '/tmp/srl_respages';
require('fs').mkdirSync(out, { recursive: true });
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const MIC = () => {
  const ctx = getSharedAudioCtx(), dest = ctx.createMediaStreamDestination(), bus = ctx.createGain(); bus.connect(dest);
  const oscs = [1, 0.55, 0.4, 0.25, 0.15, 0.1].map((a, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); g.gain.value = 0; o.connect(g); g.connect(bus); o.start(); return { o, g, a, h: i + 1 }; });
  window.abTestStream = dest.stream;
  window.M = {
    note(f, t, d) { oscs.forEach(x => { x.o.frequency.setValueAtTime(f * x.h, t); x.g.gain.setTargetAtTime(0.25 * x.a / 2, t, 0.006); x.g.gain.setTargetAtTime(0, t + d - 0.03, 0.006); }); },
    playRun(cents) { const R = window.abRunInfo; R.ev.forEach(e => { if (!e.score || !e.tok) return; const c = tuOct(e.tok) * 1200 + TU_POS_CENTS[TU_TOKEN_POS[tuBase(e.tok)]] + cents; M.note(R.saHz * Math.pow(2, c / 1200), R.t0 + e.ts + 0.03 + 0.15, e.td - 0.02); }); }
  };
};
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream'] });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true })).newPage(); const errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_fs_hint', '1'); });
  await page.goto(`http://localhost:${port}/index.html`); await page.waitForLoadState('networkidle');
  await page.click('.tab[data-tab="raga"]'); await wait(300);
  await page.evaluate(() => { const r = tuAllRagas().find(x => /mohanam/i.test(x.name)); tuPrefs().raga = r.id; tuLoadRaga(); });
  await page.click('#tuViewSeg [data-view=practice]'); await wait(300);
  const round = (kind, seq) => page.evaluate(([kind, seq]) => {
    const list = kind === 'walk' ? prWalkSeq().list : prPool().slice(0, seq.length);
    pr = { kind, list, results: [], startedAt: performance.now() - 40000, timer: null, i: 0 };
    list.forEach((c, i) => { const s = seq[i]; pr.results.push(s === 'miss' ? { c, result: 'missed' } : { c, result: 'first', cents: s }); });
    prFinish(); return list.length;
  }, [kind, seq]);
  const txt = s => page.$eval(s, e => e.textContent);
  const again = async mode => { if(await page.isVisible('#prDone')){ await page.click('#prDone'); await wait(300); } if(await page.isVisible('#prBack')){ await page.click('#prBack'); await wait(300); } await page.click(`.pr-mode[data-pmode=${mode}]`); await wait(300); };
  await page.click('.pr-mode[data-pmode=call]'); await wait(300);
  await round('call', [-3, 4, -12, 2, 'miss']);
  const chips = await page.$$eval('#prChips .pr-chip', n => n.map(e => e.innerText.replace(/\s+/g, ' ')));
  ok(chips.some(c => /3 flat/.test(c)) && chips.some(c => /4 sharp/.test(c)) && chips.some(c => /missed/.test(c)), 'chips say flat or sharp', chips);
  ok(/Mohanam · Sa = C · Voice|Mohanam · Sa = C · Violin/.test(await txt('#prSumCtx')), 'the result says raga, Sa and Violin/Voice', await txt('#prSumCtx'));
  ok(/Green: within 10 cents\. Amber: within 25/.test(await txt('#prLeg')) || /Green: within 5 cents\. Amber: within 15/.test(await txt('#prLeg')), 'colour key shows the real limits', await txt('#prLeg'));
  ok(await page.$eval('#prLast', e => e.hidden), 'first round: no Last time line');
  ok(await page.$eval('#prTend', e => e.hidden), 'mixed round: no lean message');
  const mark = await page.$eval('#prChips .pr-chip.c-ok', e => getComputedStyle(e, '::after').content);
  ok(/✓/.test(mark), 'a green chip carries a tick, so colour is not the only cue', mark);
  // tap to hear
  await page.evaluate(() => { window._heard = []; const o = tuNoteTo; window._o = o; window.tuNoteTo = function (tok) { window._heard.push(tok); return o.apply(this, arguments); }; });
  await page.click('#prChips .pr-chip >> nth=1'); await wait(200);
  ok((await page.evaluate(() => window._heard.length)) === 1, 'tapping a chip plays that svara');
  await page.evaluate(() => { window.tuNoteTo = window._o; });
  // second round: Last time
  await again('call');
  await round('call', [-14, -12, -16, -9, -18]);
  ok(/Last time: \d of 5 right first time/.test(await txt('#prLast')), 'second round shows Last time', await txt('#prLast'));
  ok(!(await page.$eval('#prTend', e => e.hidden)) && /flat on every svara/.test(await txt('#prTend')), 'a lean to one side is called out', await txt('#prTend'));
  await page.screenshot({ path: out + '/call_lean.png' });
  // marking strictness changes the colour limits
  await page.evaluate(() => { tuPrefs().mark = 'strict'; });
  await round('call', [-8, 4, -12, 2, 5]);
  const tm = await page.evaluate(() => tuMode); const k = tm === 'voice' ? [7, 17] : [4, 11];
  ok(new RegExp('Green: within ' + k[0] + ' cents\\. Amber: within ' + k[1]).test(await txt('#prLeg')), 'Strict: limits shrink', await txt('#prLeg'));
  await page.evaluate(() => { tuPrefs().mark = 'easy'; });
  await round('call', [-8, 4, -12, 2, 5]);
  const e2 = tm === 'voice' ? [15, 38] : [8, 23];
  ok(new RegExp('Green: within ' + e2[0] + ' cents\\. Amber: within ' + e2[1]).test(await txt('#prLeg')), 'Relaxed: limits grow', await txt('#prLeg'));
  await page.evaluate(() => { tuPrefs().mark = 'normal'; });
  // walk
  await again('walk');
  await round('walk', [-3, 4, -12, 2, 'miss', 18, -6, 7]);
  ok(/Scale walk done/.test(await txt('#prSumHd')) && (await page.$$eval('#prChips .pr-chip', n => n.length)) >= 6, 'walk result shows its chips');
  // hold
  await again('hold');
  for (const pass of [1, 2]) {
    await page.evaluate(() => { const pool = prPool(), t = pool.find(x => x.oct === 0) || pool[0]; pr = { kind: 'hold', target: t, len: 8000, startedAt: performance.now() - 9000, samples: [], results: [], list: [], timer: null }; for (let i = 0; i < 80; i++) pr.samples.push({ t: i * 100, dev: i < 6 ? null : Math.round(Math.sin(i / 5) * 9 + 3) }); prFinishHold(); });
    ok(await page.$eval('#prLeg', e => e.hidden) && await page.$eval('#prTend', e => e.hidden), 'hold result: no chip key or lean message');
    if (pass === 2) ok(/Last time with .*in tune \d+% of the time/.test(await txt('#prLast')), 'hold: Last time', await txt('#prLast'));
  }
  // Settings
  await page.click('#btnSettings'); await wait(300);
  await page.click('#markSeg [data-mark=strict]'); await wait(100);
  ok(await page.evaluate(() => tuPrefs().mark === 'strict') && await page.$eval('#markSeg [data-mark=strict]', e => e.getAttribute('aria-pressed') === 'true'), 'Settings: Strict is chosen and remembered');
  await page.click('#markSeg [data-mark=normal]'); await wait(100);
  ok(await page.$eval('#markSeg [data-mark=normal]', e => e.getAttribute('aria-pressed') === 'true'), 'Settings: Normal again');
  await page.keyboard.press('Escape'); await page.evaluate(() => document.querySelector('#mdSettings [data-close]').click()).catch(() => {});
  // ---- a lesson: a lean turn, then a second turn for Last time ----
  await page.evaluate(() => { document.querySelectorAll('.modal.open, .modal.on').forEach(m => m.classList.remove('open', 'on')); });
  await page.evaluate(() => { document.querySelector('.tab[data-tab="abhyasa"]').click(); }); await wait(300);
  await page.click('.ab-n[data-t="sarali"][data-n="4"]'); await wait(300);
  await page.evaluate(MIC);
  const turn = async cents => {
    await page.click('#abMode button[data-v="turn"]'); await page.evaluate(() => { const p = abPrefs(); p.bpm = 100; persistLazy(); abRenderLesson(); });
    await page.click('#abPlay'); await page.click('#abPlay'); await until(page, () => !!abRun && tuOn, 5000);
    await page.evaluate(c => M.playRun(c), cents); await until(page, () => !abRun, 90000); await wait(500);
  };
  await turn(-16);
  const res1 = await page.$eval('#abResPage', e => e.innerText.replace(/\s+/g, ' '));
  ok(/You were flat on (every svara|\d+ of \d+ svaras)/.test(res1), 'lesson: a lean to one side is called out', res1.slice(0, 400));
  ok(/✓ right · ~ a little off · ✕ wrong svara or not heard\. Pitch counts as right within \d+ cents\. Marking: Normal/.test(res1), 'lesson: key with the pitch limit and the marking choice');
  ok(!/Last time/.test(res1), 'lesson: first turn has no Last time');
  await page.screenshot({ path: out + '/lesson_lean.png' });
  await page.click('#abHead'); await wait(200); await page.click('#abStop'); await wait(200);
  await turn(0);
  const res2 = await page.$eval('#abResPage', e => e.innerText.replace(/\s+/g, ' '));
  ok(/Last time: \d+ of 32 right/.test(res2), 'lesson: second turn shows Last time', res2.slice(0, 200));
  ok(!/flat on/.test(res2), 'lesson: a good turn has no lean message');
  ok(errors.length === 0, 'no page errors', errors);
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
