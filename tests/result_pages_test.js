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
  const rows = () => page.$$eval('#prRows .rs-row', n => n.map(e => e.innerText.replace(/\s+/g, ' ').trim()));
  const r1 = await rows();
  ok(r1.some(c => /In tune/.test(c)) && r1.some(c => /A little flat/.test(c)) && r1.some(c => /Missed/.test(c)) && !r1.some(c => /cent/.test(c)), 'rows say it in plain words, without cents', r1);
  ok(/(Voice|Violin) · Sa = C · Mohanam/.test(await txt('#prSumCtx')), 'the result says Violin/Voice, Sa and raga', await txt('#prSumCtx'));
  ok(await page.$eval('#prLast', e => e.hidden), 'first round: no Last time line');
  ok(/^Work on/.test(await txt('#prTip')), 'mixed round: one tip', await txt('#prTip'));
  ok(await page.evaluate(() => $('#tuTp').getBoundingClientRect().height === 0), 'no Tanpura card on the results');
  // tap for the details, then hear it
  await page.evaluate(() => { window._heard = []; const o = tuNoteTo; window._o = o; window.tuNoteTo = function (tok) { window._heard.push(tok); return o.apply(this, arguments); }; });
  await page.click('#prRows .rs-row >> nth=2'); await wait(100);
  ok(/12 cents flat/.test(await page.$eval('#prRows .rs-item:nth-child(3) .rs-more', e => e.innerText)), 'tapping a row shows the cents');
  await page.click('#prRows .rs-item:nth-child(3) .rs-hear'); await wait(150);
  ok((await page.evaluate(() => window._heard.length)) === 1, 'Hear plays that svara');
  await page.click('#prRows .rs-row >> nth=0'); await wait(80);
  ok((await page.$$eval('#prRows .rs-more', n => n.filter(e => !e.hidden).length)) === 1, 'one row is open at a time');
  await page.evaluate(() => { window.tuNoteTo = window._o; });
  // second round: Last time, and a lean to one side
  await again('call');
  await round('call', [-14, -12, -16, -9, -18]);
  ok(/Last time: \d \/ 5/.test(await txt('#prLast')), 'second round shows Last time', await txt('#prLast'));
  ok(/^You were a little flat almost all the time/.test(await txt('#prTip')), 'a lean to one side is called out', await txt('#prTip'));
  await page.screenshot({ path: out + '/call_lean.png' });
  // marking strictness changes the words
  const word = async (mark) => { await page.evaluate(m => { tuPrefs().mark = m; }, mark); await round('call', [-8, 4, -12, 2, 5]); return (await rows())[2]; };
  const tm = await page.evaluate(() => tuMode);
  const strict = await word('strict'), easy = await word('easy');
  ok(/Flat|A little flat/.test(strict) && (tm === 'voice' ? /In tune/ : /A little flat/).test(easy), 'Strict and Relaxed change what counts as in tune', [tm, strict, easy]);
  await page.evaluate(() => { tuPrefs().mark = 'normal'; });
  // walk: the ones to work on first, then all in order
  await again('walk');
  await round('walk', [-3, 4, -12, 2, 'miss', 38, -6, 7, 1, 2, 3]);
  const w1 = await rows(); ok(w1.length < 11 && /Missed/.test(w1[0]) && /to work on/.test(await txt('#prSec')), 'walk result opens with the svaras to work on, worst first', w1);
  await page.click('#prAll'); ok((await rows()).length === 11 && await page.$eval('#prAll', e => e.hidden), 'Show all lists the whole walk');
  // hold
  await again('hold');
  for (const pass of [1, 2]) {
    await page.evaluate(() => { const t = prStep('P'); pr = { kind: 'hold', target: t, len: 8000, startedAt: performance.now() - 9000, samples: [], timer: null }; for (let i = 0; i < 80; i++) pr.samples.push({ t: i * 100, dev: i < 6 ? null : Math.round(Math.sin(i / 5) * 3), lv: .1 }); prFinishHold(); });
    ok(/^\d+%$/.test(await txt('#prSumBig')) && await page.evaluate(() => $('#prRows .pr-trace').getBoundingClientRect().height > 40 && !$('#prRows .rs-more').hidden), 'hold result: the share in tune, with the graph and details open');
    if (pass === 2) ok(/Last time with Pa: \d+%/.test(await txt('#prLast')), 'hold: Last time', await txt('#prLast'));
  }
  // what the app says it noticed really is in the readings
  const seen = await page.evaluate(() => { const keep = tuMode; tuMode = 'voice'; const S = (f, lv) => Array.from({ length: 200 }, (_, i) => ({ t: i * 25, dev: f(i), lv: lv ? lv(i) : .1 })), o = {
    steady: noteObs(S(i => 2 * Math.sin(i / 9)), true), shaky: noteObs(S(i => 14 * Math.sin(i * 1.0)), true), breath: noteObs(S(i => -i * .12, i => .1 * Math.pow(.99, i)), true), broke: noteObs(S(i => i > 90 && i < 110 ? null : 1), true),
    slow: noteObs(S(i => 16 * Math.sin(i / 16)), true), slid: noteObs(S(i => i * .12), true), up: noteObs(S(i => -30 + i).slice(0, 32), false, true), upQuiet: noteObs(S(i => -30 + i).slice(0, 32), false), clean: noteObs(S(() => 1).slice(0, 32), false) }; tuMode = keep; return o; });
  ok(seen.steady.length === 0 && seen.clean.length === 0, 'a steady note: nothing to remark', [seen.steady, seen.clean]);
  ok(/shaky/.test(seen.shaky.join()) && !/breath first|broke/.test(seen.shaky.join()), 'fast small swings: shaky', seen.shaky);
  ok(/running out of breath/.test(seen.breath.join()), 'softer and flatter towards the end: short of breath', seen.breath);
  ok(/broke off or left the svara once/.test(seen.broke.join()), 'a break is counted', seen.broke);
  ok(/drifted slowly/.test(seen.slow.join()) && !/shaky/.test(seen.slow.join()), 'slow swings: drifting, not shaky', seen.slow);
  ok(/slid sharp/.test(seen.slid.join()) && !/breath/.test(seen.slid.join()), 'sliding without getting softer says nothing about breath', seen.slid);
  ok(/slid up to it/.test(seen.up.join()), 'sliding up to a short note that was off tune', seen.up);
  ok(!/slid/.test(seen.upQuiet.join()), 'a slide into a note that came out right is not remarked on', seen.upQuiet);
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
  ok(/You were a little flat almost all the time/.test(res1), 'lesson: a lean to one side is called out', res1.slice(0, 400));
  ok(/✓ right ~ a little off ✕ wrong or not heard/.test(res1), 'lesson: a short key');
  ok(!/Last time/.test(res1), 'lesson: first turn has no Last time');
  await page.screenshot({ path: out + '/lesson_lean.png' });
  await page.click('#abHead'); await wait(200); await page.click('#abStop'); await wait(200);
  await turn(0);
  const res2 = await page.$eval('#abResPage', e => e.innerText.replace(/\s+/g, ' '));
  ok(/Last time: \d+ \/ 32/.test(res2), 'lesson: second turn shows Last time', res2.slice(0, 200));
  ok(!/almost all the time/.test(res2), 'lesson: a good turn has no lean message');
  ok(errors.length === 0, 'no page errors', errors);
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
