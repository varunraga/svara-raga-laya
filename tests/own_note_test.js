// The app's own note is not taken for yours (also when it is heard late), a cut-up earphone microphone does not make the Tuner flicker,
// and Studio <-> Synth fades out and in.  NODE_PATH=$(npm root -g) node tests/own_note_test.js 8765
const { chromium } = require('playwright'); const SETUP = require('./testmic'), PORT = process.argv[2] || 8765; let pass = 0, fail = 0;
const ok = (c, m, x) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (x === undefined ? '' : '  ' + JSON.stringify(x))); };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await (await b.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true, serviceWorkers: 'block' })).newPage(), errs = [], wait = ms => p.waitForTimeout(ms); p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_whats_seen', '2099'); });
  await p.goto('http://localhost:' + PORT + '/index.html'); await wait(1500); await p.evaluate(() => { go('raga'); tuSetView('practice', true); prPrefs().call = 'both'; prPrefs().round = 10; }); await p.evaluate(SETUP); await wait(600);
  for (const mode of ['violin', 'voice']) {
    await p.evaluate(m => { tuMode = m; prPrefs().mode = 'call'; prStage = 'setup'; prRenderHome(); prStart(); }, mode); await p.click('#prRdyGo'); await wait(80);
    for (let k = 0; k < 3; k++) {
      // the room gives the app's note back: from the call until 0.5 s after the app stops waiting
      await p.evaluate(async () => { window.F = tuSaHz() * Math.pow(2, (Math.floor(pr.cur.c.idx / 12) * 1200 + TU_POS_CENTS[((pr.cur.c.idx % 12) + 12) % 12]) / 1200); window.I = pr.i; T.tone(window.F, .12); }); await p.waitForFunction(() => performance.now() > tuToneUntil + 500); await p.evaluate(() => T.off()); await wait(500);
      const r = await p.evaluate(() => ({ i: pr.i === window.I, ph: pr.phase, n: pr.results.length })); ok(r.i && r.ph === 'ask' && r.n === k, mode + ', call ' + (k + 1) + ': the app\u2019s own note, heard 0.5 s late, is not an answer', r);
      await p.evaluate(() => T.tone(window.F, .2)); await p.waitForFunction(n => pr.results.length > n, k, { timeout: 4000 }).catch(() => 0); const q = await p.evaluate(() => ({ n: pr.results.length, r: (pr.results[pr.results.length - 1] || {}).result })); ok(q.n === k + 1 && q.r === 'first', mode + ', call ' + (k + 1) + ': your own note is', q);
      await p.evaluate(() => T.off()); await p.waitForFunction(i => pr.i > i && pr.phase === 'ask', await p.evaluate(() => window.I), { timeout: 4000 });
    }
    // you join in while the app's note still sounds and just keep holding: that counts too, a little later
    await p.evaluate(() => { window.F = tuSaHz() * Math.pow(2, (Math.floor(pr.cur.c.idx / 12) * 1200 + TU_POS_CENTS[((pr.cur.c.idx % 12) + 12) % 12]) / 1200); T.tone(window.F, .2); }); await p.waitForFunction(() => pr.results.length > 3, null, { timeout: 5000 }).catch(() => 0); ok(await p.evaluate(() => pr.results.length === 4 && pr.results[3].result === 'first'), mode + ': a note joined early and held also counts'); await p.evaluate(() => { T.off(); prLeaveRound(); }); await wait(300);
  }
  // earphone microphone: a held note cut out for 0.2 s again and again
  const flick = async ear => { await p.evaluate(ear => { tuSetView('tuner', true); tuMode = 'violin'; micNow.ear = ear; tuOwnStream = ear; const F = tuSaHz() * 1.5, c = T.ctx.currentTime; T.tone(F, .2); for (let k = 0; k < 9; k++) { T.bus.gain.setValueAtTime(0, c + .6 + k * .5); T.bus.gain.setValueAtTime(1, c + .8 + k * .5); } window.S = { note: 0, all: 0 }; }, ear); await wait(500);
    const s = await p.evaluate(async () => { const t = performance.now(); while (performance.now() - t < 4200) { window.S.all++; if (tuState.state === 'note') window.S.note++; await new Promise(r => setTimeout(r, 25)); } T.off(); return window.S.note / window.S.all; }); await wait(700); return +s.toFixed(2); };
  const plain = await flick(false), ear = await flick(true); ok(ear >= 0.97 && ear > plain, 'a cut-up earphone signal: the note stays on screen (share of time, without and with the fix)', [plain, ear]);
  await wait(400); ok(await p.evaluate(() => tuState.state !== 'note'), 'and it goes when you stop'); await p.evaluate(() => { micNow.ear = false; tuOwnStream = false; tuStop(); });
  // Studio <-> Synth: loudness every 50 ms
  const sw = async to => p.evaluate(async to => { const a = tpCtx.createAnalyser(); a.fftSize = 4096; tpDuckGain.connect(a); const B = new Float32Array(4096), out = []; const lv = () => { a.getFloatTimeDomainData(B); return Math.sqrt(B.reduce((x, y) => x + y * y, 0) / 4096); }; let pre = 0; for (let i = 0; i < 60; i++) { pre = Math.max(pre, lv()); await new Promise(r => setTimeout(r, 50)); }
    $('#tpSourceSeg button[data-v="' + to + '"]').click(); const t = performance.now(); while (performance.now() - t < 5000) { out.push([performance.now() - t, lv()]); await new Promise(r => setTimeout(r, 50)); } const at = (x, y) => Math.max(...out.filter(o => o[0] >= x && o[0] < y).map(o => o[1])); return { pre, first: at(0, 500), dip: Math.min(...out.filter(o => o[0] > 400 && o[0] < 1100).map(o => o[1])), end: at(3000, 5000), src: tpVoice.cfg.kind }; }, to);
  await p.evaluate(() => { $('#tpSource').value = 'studio'; go('svara'); tpRenderControls(); tpStart(); }); await p.waitForFunction(() => tpVoice && tpVoice.cfg.kind === 'studio', null, { timeout: 20000 }); await wait(1500);
  for (const to of ['synth', 'studio', 'synth']) { const r = await sw(to); for (const k in r) if (typeof r[k] === 'number') r[k] = +r[k].toFixed(4); ok(r.src === to && r.first <= r.pre * 1.15 && r.dip < r.pre * 0.35 && r.end > r.pre * 0.4 && r.end < r.pre * 2.2, 'to ' + to + ': no jump, down, then up', r); }
  ok(!errs.length, 'no page errors', errs); await b.close(); console.log('pass ' + pass + ' fail ' + fail); process.exit(fail ? 1 : 0);
})();
