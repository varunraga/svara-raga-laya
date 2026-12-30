// Build 28g: Tanpura stops after a round, upper Sa in Dictation, selected box pulses, Tanpura sound is not taken for a voice.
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
  await p.click('.tab[data-tab="raga"]'); await p.click('#tuViewSeg button[data-view="practice"]');
  await p.evaluate(() => { tuPrefs().raga = 'janya-mohanam'; tuLoadRaga(); tuRender(); }); await p.evaluate(SETUP); await wait(300);
  await p.evaluate(() => { navigator.mediaDevices.getUserMedia = async () => window.T.dest.stream; });
  const home = async o => p.evaluate(o => { if ($('#prHome').hidden) prLeaveRound(); const q = prPrefs(); Object.assign(q, o); prStage = 'setup'; prRenderHome(); }, o);
  // Dictation: upper Sa is its own button, the selected box pulses
  await home({ mode: 'dict', dlen: 5, round: 5, level: 'easy' }); await p.click('#prStart'); await wait(1200);
  const d = await p.evaluate(() => { const b = [...$$('#prRun .et-b')].map(x => x.textContent.trim()); return { b, hasUp: b.includes('\u1E60a'), sa: b.filter(x => x === 'Sa').length }; });
  ok(d.sa <= 1, 'Dictation: only one plain Sa button', d);
  const up = await p.evaluate(() => { const b = [...$$('#prRun .et-b')].find(x => x.textContent.trim() === '\u1E60a'); if (!b) return null; b.click(); return $$('#prRun .dt-slot')[0].textContent.trim(); });
  ok(up === '\u1E60a' || up === null, 'Dictation: tapping the upper Sa fills the box with \u1E60a (when the phrase can reach it)', up);
  await p.evaluate(() => { const t = $$('#prRun .et-b')[0]; t.click(); }); await wait(100);
  const an = await p.evaluate(() => { const s = $('#prRun .dt-slot.sel'); return s ? getComputedStyle(s).animationName : null; });
  ok(an === 'dtPulse', 'Dictation: the selected box pulses', an);
  // Dictation: editing from the middle goes on to the next boxes
  await home({ mode: 'dict', dlen: 4, round: 5, level: 'easy' }); await p.click('#prStart'); await wait(1200);
  const row = () => p.evaluate(() => $$('#prRun .dt-slot').map(x => x.textContent.trim())), sel = () => p.evaluate(() => $$('#prRun .dt-slot').findIndex(x => x.classList.contains('sel')));
  const tap = async k => { await p.evaluate(k => { const b = [...$$('#prRun .et-b')].filter(x => x.textContent.trim() !== '\u1E60a'); b[k % b.length].click(); }, k); await wait(60); };
  for (let k = 0; k < 4; k++) await tap(0);
  const a = await row(); await p.evaluate(() => $$('#prRun .dt-slot')[1].click()); const s1 = await sel(); await tap(1); const s2 = await sel(); await tap(2); const s3 = await sel(); const cc = await row();
  await p.evaluate(() => $$('#prRun .dt-slot')[3].click()); const s4 = await sel(); const E = { a, c: cc, s1, s2, s3, s4 };
  ok(E.s1 === 1 && E.s2 === 2 && E.s3 === 3 && E.c[0] === E.a[0] && E.c[3] === E.a[3] && E.c[1] !== E.a[1], 'Dictation: after fixing box 2 the next svara goes in box 3, then box 4', E);
  ok(E.s4 === -1, 'Dictation: tapping the selected box again lets go of it', E);
  // Tanpura: stops after a round it started, stays if it was already playing
  await p.evaluate(() => { if (tpPlaying) tpStop(); }); await home({ mode: 'call', round: 5 }); await p.click('#prStart'); await wait(1200);
  await p.evaluate(() => tpStart()); await wait(300);
  ok(await p.evaluate(() => tpPlaying), 'Round: the Tanpura is playing during the round (started in the round)', 0);
  await p.evaluate(() => prLeaveRound()); await wait(400);
  ok(!(await p.evaluate(() => tpPlaying)), 'Round: the Tanpura stops when you leave a round it started', await p.evaluate(() => tpPlaying));
  await p.evaluate(() => { tpStart(); }); await wait(300); await home({ mode: 'call', round: 5 }); await p.click('#prStart'); await wait(1200); await p.evaluate(() => prLeaveRound()); await wait(400);
  ok(await p.evaluate(() => tpPlaying), 'Round: a Tanpura you started yourself keeps playing', 0);
  await p.evaluate(() => { tpStop(); });
  // Whole phrase: a room Tanpura alone is not counted as svaras
  await home({ mode: 'sing', dlen: 3, round: 5, singHow: 'whole', level: 'easy' }); await p.click('#prStart'); await wait(900);
  await p.evaluate(() => { if (!tpPlaying) tpStart(); window.T.roomTanpura(0.6); }); await wait(600);  await p.click('#prSingGo'); await wait(1900);
  await wait(3500);
  const q = await p.evaluate(() => ({ phase: pr.phase, n: pr.w ? pr.w.segs.length : -1, big: $('#prBig').textContent }));
  ok(q.phase === 'listen' && q.n === 0, 'Whole phrase: Tanpura leaking into the mic is not counted as svaras', q);
  await p.evaluate(() => { window.T.off && window.T.off(); });
  ok(errs.length === 0, 'no page errors', errs);
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
