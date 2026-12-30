// Sing the phrase (Sadhana): a phrase shown as written svaras, sung/played svara by svara (one try each), checked as you go,
// then "Hear the phrase". Run: node tests/sing_phrase_test.js 8765 [screenshotDir]
const { chromium } = require('playwright');
const SETUP = require('./testmic'), port = process.argv[2] || 8765, out = process.argv[3]; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  ' + JSON.stringify(x))); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [w, h] of [[393, 852], [360, 740], [360, 640]]) {
    const T = w + 'x' + h + ': ', c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true }), p = await c.newPage(), errs = [], wait = ms => p.waitForTimeout(ms);
    p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); });
    await p.addInitScript(require('./autoready'));
    await p.goto('http://localhost:' + port + '/index.html'); await wait(400);
    await p.click('.tab[data-tab="raga"]'); await p.click('#tuViewSeg button[data-view="practice"]');
    await p.evaluate(() => { tuPrefs().raga = 'janya-mohanam'; tuLoadRaga(); tuRender(); }); await p.evaluate(SETUP); await wait(300);
    await p.evaluate(() => { window.LOG = []; const o = window.tuNoteTo; window.tuNoteTo = function (...a) { window.LOG.push(a[0]); return o.apply(this, a); }; });
    const setup = async o => { await p.evaluate(o => { if ($('#prHome').hidden) prLeaveRound(); const q = prPrefs(); q.mode = 'sing'; Object.assign(q, o); prStage = 'setup'; prRenderHome(); }, o); };
    await setup({ dlen: 3, round: 5, singHow: 'one' });
    const rows = await p.evaluate(() => ({ len: !$('#prDLen').closest('.pr-row').hidden, rnd: !$('#prRound').closest('.pr-row').hidden, lab: $('#prRoundLab').textContent, call: $('#prCall').closest('.pr-row').hidden, title: $('#prHeadTitle').textContent, note: $('#prNoteLine').textContent }));
    ok(rows.len && rows.rnd && rows.lab === 'Phrases' && rows.call && rows.title === 'Sing the phrase', T + 'settings: Phrase length and Phrases, no "How it calls"', rows);
    if (out) await p.screenshot({ path: out + '/sing_setup_' + w + 'x' + h + '.png', fullPage: true });
    await p.click('#prStart'); await wait(900);
    const go = async () => { if (await p.evaluate(() => pr && pr.phase === 'ready')) { await p.click('#prSingGo'); await wait(1900); } };
    const r0 = await p.evaluate(() => ({ phase: pr.phase, go: !$('#prSingGo').hidden, mic: tuOn, dots: $$('#prPtr i').length, ask: $('#prAsk').textContent }));
    ok(r0.phase === 'ready' && r0.go && r0.dots === 3 && /Sing|Play/.test(r0.ask), T + 'Start singing is shown first, with a dot for each svara', r0);
    await wait(800); ok(await p.evaluate(() => pr.phase) === 'ready' && !(await p.evaluate(() => pr.i >= 0)), T + 'nothing is heard before Start', 0);
    await go();
    ok(await p.evaluate(() => $$('#prPtr i.now').length === 1 && $$('#prPtr i')[0].classList.contains('now')), T + 'the first dot pulses as the svara to sing', 0);
    const info = () => p.evaluate(() => ({ phase: pr.phase, i: pr.i, pn: pr.pn, n: pr.list.length, steps: $$('#prLine .pr-step').length, hear: getComputedStyle($('#prHear')).display, skip: $('#prSkip').textContent, prog: $('#prProg').textContent, big: $('#prBig').textContent, want: prName(pr.cur.c), hearTxt: $('#prHear').textContent }));
    let s = await info();
    ok(s.phase === 'ask' && s.n === 3 && s.steps === 3 && s.hear === 'none' && s.prog === '1 of 5', T + 'phrase of 3 shown as steps, no Hear button yet', s);
    ok(await p.evaluate(() => window.LOG.length) === 0, T + 'nothing is played', 0);
    ok(s.big === s.want, T + 'the svara to sing now is in the circle', s);
    const sl = await p.evaluate(() => { const r = tuRaga, f = a => a.map(t => tuBase(t)), t = pr.list.map(c => c.tok), has = q => { for (let i = 0; i + t.length <= q.length; i++) if (q.slice(i, i + t.length).join() === t.join()) return true; return false; }; return has(f(r.aro)) || has(f(r.avaro)); });
    ok(sl, T + 'the phrase is a slice of the arohanam or avarohanam', sl);
    if (out) await p.screenshot({ path: out + '/sing_ask_' + w + 'x' + h + '.png' });
    const sing = async (shift) => { await p.evaluate(shift => { const c = pr.cur.c; let idx = c.idx; if (shift) idx = c.idx + shift; window.T.tone(window.T.at(Math.floor(idx / 12) * 1200 + TU_POS_CENTS[((idx % 12) + 12) % 12])); }, shift); await p.waitForFunction(() => pr.phase === 'right' || pr.phase === 'missed', null, { timeout: 5000 }).catch(() => {}); const ph = await p.evaluate(() => pr.phase); await p.evaluate(() => window.T.off()); await wait(1100); return ph; };
    const ph1 = await sing(0); ok(ph1 === 'right', T + 'right svara: marked right', ph1);
    s = await info(); ok(s.i === 1 && s.phase === 'ask', T + 'moves to the next svara', s);
    // wrong: sing the next svara 1 semitone... choose a note that exists in the pool but not the target (+7 or -7)
    const ph2 = await sing(7); ok(ph2 === 'missed', T + 'wrong svara: marked wrong, one try only', ph2);
    s = await info(); ok(s.i === 2 && s.phase === 'ask', T + 'the phrase goes on after a wrong svara', s);
    const ph3 = await sing(0); ok(ph3 === 'right', T + 'third svara right', ph3);
    await p.waitForFunction(() => pr.phase === 'phdone', null, { timeout: 3000 }).catch(() => {});
    s = await info(); const d = await p.evaluate(() => ({ msg: $('#prMsg').textContent, cls: [...$$('#prLine .pr-step')].map(e => e.className.replace('pr-step', '').trim()), full: $('#prFull').textContent, ask: $('#prAsk').textContent }));
    ok(s.phase === 'phdone' && s.hear !== 'none' && s.hearTxt === 'Hear it' && s.big === '2/3' && s.skip === 'Next', T + 'phrase checked: 2/3, Hear it and Next shown', [s, d]);
    ok(/Wanted .*, you (sang|played) /.test(d.msg) && d.cls[1].includes('c-off') && d.cls[0].includes('c-') && !d.cls[0].includes('c-off'), T + 'says what was wrong and what was sung; the strip shows red only for the wrong one', d);
    if (out) await p.screenshot({ path: out + '/sing_done_' + w + 'x' + h + '.png' });
    await p.evaluate(() => { window.LOG = []; }); await p.click('#prHear'); await wait(200);
    ok(await p.evaluate(() => window.LOG.length) === 3, T + 'Hear the phrase plays the 3 svaras', await p.evaluate(() => window.LOG));
    await p.click('#prSkip'); await wait(400); ok(await p.evaluate(() => pr.phase) === 'ready', T + 'the next phrase waits for Start', 0); await go(); s = await info();
    ok(s.pn === 1 && s.phase === 'ask' && s.hear === 'none' && s.prog === '2 of 5', T + 'Next: a new phrase, Hear hidden again', s);
    // Skip a phrase in the middle
    await p.click('#prSkip'); await wait(300);
    s = await p.evaluate(() => ({ phase: pr.phase, ask: $('#prAsk').textContent, skip: $('#prSkip').textContent, hear: getComputedStyle($('#prHear')).display }));
    ok(s.phase === 'phdone' && /Skipped/.test(s.ask) && s.hear !== 'none', T + 'Skip gives up the phrase and shows it', s);
    for (let k = 0; k < 8 && await p.evaluate(() => $('#prSum').hidden); k++) { await p.click('#prSkip'); await wait(300); }
    const sum = await p.evaluate(() => ({ big: $('#prSumBig').textContent, rows: $$('#prRows .rs-item').length, tip: $('#prTip').textContent, hd: $('#prSumHd').textContent }));
    ok(/^\d \/ 5$/.test(sum.big) && sum.rows === 5 && sum.tip && /phrases/.test(sum.hd), T + 'result: a row per phrase and a tip', sum);
    if (out) await p.screenshot({ path: out + '/sing_sum_' + w + 'x' + h + '.png', fullPage: true });
    ok(await p.evaluate(() => $('#prSkip').textContent) !== undefined, T + 'ok');
    await p.evaluate(() => prLeaveRound());
    ok(errs.length === 0, T + 'no page errors', errs);
    await c.close();
  }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
