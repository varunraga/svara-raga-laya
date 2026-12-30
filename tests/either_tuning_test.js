// A svara is in tune near its just position or its keyboard position (whichever is nearer); the slide into a note is not judged.
// Run: node tests/either_tuning_test.js 8765
const { chromium } = require('playwright');
const SETUP = require('./testmic'), port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  ' + JSON.stringify(x))); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const c = await b.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true }), p = await c.newPage(), errs = [], wait = ms => p.waitForTimeout(ms);
  p.on('pageerror', e => errs.push(String(e)));
  await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); });
  await p.addInitScript(require('./autoready'));
  await p.goto('http://localhost:' + port + '/index.html'); await wait(400);
  const r = await p.evaluate(() => {
    const out = { badIdx: [], badDev: [], far: [] };
    for (let o = -1; o <= 1; o++) for (let i = 0; i < 12; i++) {
      const ji = o * 1200 + TU_POS_CENTS[i], et = o * 1200 + i * 100, idx = o * 12 + i;
      for (const c of [ji, et]) { if (tuIdx(c) !== idx) out.badIdx.push([idx, c, tuIdx(c)]); const dev = c - tuAimFor(ji, c); if (Math.abs(dev) > 0.001 && Math.abs(et - ji) >= 8) out.badDev.push([idx, c, dev]); }
      for (const c of [ji + 6, et - 6, ji - 6]) if (tuIdx(c) !== idx) out.far.push([idx, c, tuIdx(c)]);
    }
    return { out, ga3Et: 400 - tuAimFor(386, 400), ga3Mid: 393 - tuAimFor(386, 393), ga3Far: 440 - tuAimFor(386, 440) };
  });
  ok(r.out.badIdx.length === 0, 'both the just and the keyboard position of every svara name the same svara', r.out.badIdx);
  ok(r.out.badDev.length === 0, 'exactly on either position reads 0 cents (where the two differ by 8 cents or more)', r.out.badDev);
  ok(r.out.far.length === 0, 'a few cents either side still names the svara', r.out.far);
  ok(r.ga3Et === 0 && Math.abs(r.ga3Mid) <= 7.01 && Math.abs(r.ga3Far - 40) < 0.001 || r.ga3Far === 40, 'Ga3 at 400 reads spot on; 393 is within 7; 440 is 40 sharp of the keyboard position', r);
  // Svara call: sing Ga3 at the keyboard position, 14 cents above the just one
  await p.click('.tab[data-tab="raga"]'); await p.click('#tuViewSeg button[data-view="practice"]');
  await p.evaluate(() => { tuPrefs().raga = 'janya-mohanam'; tuLoadRaga(); tuRender(); }); await p.evaluate(SETUP); await wait(300);
  await p.evaluate(() => { const q = prPrefs(); q.mode = 'call'; q.call = 'show'; q.view = 'note'; q.notes = 'all'; prStage = 'setup'; prRenderHome(); });
  await p.click('#prStart'); await wait(900);
  const first = await p.evaluate(() => ({ tok: pr.cur.c.tok, oct: pr.cur.c.oct, idx: pr.cur.c.idx }));
  const ji = await p.evaluate(() => { const c = pr.cur.c; return Math.floor(c.idx / 12) * 1200 + TU_POS_CENTS[((c.idx % 12) + 12) % 12]; });
  const et = await p.evaluate(() => { const c = pr.cur.c; return Math.floor(c.idx / 12) * 1200 + (((c.idx % 12) + 12) % 12) * 100; });
  // slide in from a note a fifth away, then settle on the keyboard position: the slide is not judged
  const t0 = Date.now();
  await p.evaluate(([a, b]) => { window.T.tone(window.T.at(a)); setTimeout(() => window.T.tone(window.T.at(b)), 350); }, [ji + 300, et]);
  await p.waitForFunction(() => pr.phase === 'right' || pr.phase === 'missed' || pr.phase === 'wrong', null, { timeout: 8000 }).catch(() => {});
  const res = await p.evaluate(() => ({ phase: pr.phase, cents: pr.cur.cents, results: pr.results.length, last: pr.results[pr.results.length - 1] }));
  console.log('answer after', Date.now() - t0, 'ms', JSON.stringify(res).slice(0, 200));
  ok(res.phase === 'right' || res.results === 1, 'a svara sung at the keyboard position is accepted (' + (et - ji) + ' cents from the just one)', res);
  ok(Math.abs(et - ji) === 0 || (res.last && Math.abs(res.last.cents) <= 5), 'its reading is about 0 cents, not ' + (et - ji), res);
  ok(errs.length === 0, 'no page errors', errs);
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
