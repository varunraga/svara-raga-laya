// Sing the phrase, "The whole phrase at once": the app follows the pitch, finds each svara held, lines them up with the phrase.
// Uses the test microphone with made-up notes (no real voice). Run: node tests/whole_phrase_test.js 8765 [screenshotDir]
const { chromium } = require('playwright');
const SETUP = require('./testmic'), port = process.argv[2] || 8765, out = process.argv[3]; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  ' + JSON.stringify(x))); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [w, h] of [[393, 852], [360, 640]]) {
    const T = w + 'x' + h + ': ', c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true }), p = await c.newPage(), errs = [], wait = ms => p.waitForTimeout(ms);
    p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); });
    await p.addInitScript(require('./autoready'));
    await p.goto('http://localhost:' + port + '/index.html'); await wait(400);
    await p.click('.tab[data-tab="raga"]'); await p.click('#tuViewSeg button[data-view="practice"]');
    await p.evaluate(() => { tuPrefs().raga = 'janya-mohanam'; tuLoadRaga(); tuRender(); }); await p.evaluate(SETUP); await wait(300);
    await p.evaluate(() => { window.LOG = []; const o = window.tuNoteTo; window.tuNoteTo = function (...a) { window.LOG.push(a[0]); return o.apply(this, a); }; });
    const setup = async o => { await p.evaluate(o => { if ($('#prHome').hidden) prLeaveRound(); const q = prPrefs(); q.mode = 'sing'; Object.assign(q, o); prStage = 'setup'; prRenderHome(); }, o); };
    // sing: list of [step, ms, centsOff]; step = semitone shift from the wanted svara k of the phrase, or an absolute shift when k is null
    const sing = async (plan, glide) => p.evaluate(async ([plan, glide]) => {
      const sleep = ms => new Promise(r => setTimeout(r, ms)), want = pr.ph.notes.map(c => c.idx); let prev = null;
      const hz = (idx, off) => window.T.at(Math.floor(idx / 12) * 1200 + TU_POS_CENTS[((idx % 12) + 12) % 12] + (off || 0));
      for (const [k, shift, ms, off, vib] of plan) {
        let idx = (k === null ? want[0] : want[k]) + shift; if (k === null) { for (const cand of [5, 3, 2, 10, 6, 1]) { if (!want.includes(want[0] + cand)) { idx = want[0] + cand; break; } } } const f = hz(idx, off);
        if (glide && prev) { window.T.glide(prev, f, 0.12); await sleep(150); }
        if (vib) window.T.vibrato(f, 25, 5.5); else { if (window.T.lfoG) window.T.lfoG.gain.value = 0; window.T.tone(f); }
        await sleep(ms); prev = f;
      }
      window.T.off();
    }, [plan, glide]);
    const done = async (ms = 6000) => { await p.waitForFunction(() => pr && pr.phase === 'phdone', null, { timeout: ms }).catch(() => {}); await wait(150); return p.evaluate(() => ({ phase: pr.phase, marks: pr.ph.marks.map(m => m.ok ? 'ok' + Math.round(m.cents) : m.sang === null ? 'miss' : 'bad' + m.sang), extra: pr.ph.extra || 0, sung: pr.ph.sungIdx, skipped: pr.ph.skipped, big: $('#prBig').textContent, msg: $('#prMsg').textContent, mine: !$('#prHearMine').hidden, want: pr.ph.notes.map(c => c.idx) })); };
    const go = async () => { if (await p.evaluate(() => pr && pr.phase === 'ready')) { await p.click('#prSingGo'); await wait(1900); } };
    const next = async () => { await p.click('#prSkip'); await wait(500); await go(); };
    await setup({ dlen: 3, round: 10, singHow: 'whole', level: 'easy' });
    const row = await p.evaluate(() => ({ how: !$('#prHow').closest('.pr-row').hidden, val: $('#prHow').value, opts: [...$('#prHow').options].map(o => o.textContent) }));
    ok(row.how && row.val === 'whole' && row.opts.length === 2, T + 'settings: "Sing it" with the whole phrase as the default', row);
    await p.click('#prStart'); await wait(900);
    ok(await p.evaluate(() => pr.phase === 'ready' && !$('#prSingGo').hidden && !pr.w), T + 'whole phrase waits for Start before listening', 0);
    await go();
    let s = await p.evaluate(() => ({ phase: pr.phase, whole: pr.whole, steps: $$('#prLine .pr-step').length, ask: $('#prAsk').textContent, big: $('#prBig').textContent, hear: getComputedStyle($('#prHear')).display }));
    ok(s.phase === 'listen' && s.whole && s.steps === 3 && /whole phrase/.test(s.ask) && s.big === '0/3' && s.hear === 'none', T + 'phrase shown; listening for the whole phrase', s);
    if (out) await p.screenshot({ path: out + '/whole_listen_' + w + 'x' + h + '.png' });
    // 1. a clean phrase, slides between the svaras
    await sing([[0, 0, 700], [1, 0, 700], [2, 0, 700]], true);
    if (out) await p.screenshot({ path: out + '/whole_mid_' + w + 'x' + h + '.png' });
    let d = await done(); ok(d.phase === 'phdone' && d.marks.every(m => m.startsWith('ok')) && d.extra === 0 && d.big === '\u2713', T + 'clean phrase with slides: every svara right', d);
    ok(d.marks.every(m => Math.abs(+m.slice(2)) <= 10), T + 'the pitch read for each svara is near 0 cents', d.marks);
    ok(d.mine, T + 'Hear what I sang is offered', d);
    if (out) await p.screenshot({ path: out + '/whole_done_' + w + 'x' + h + '.png' });
    await p.evaluate(() => { window.LOG = []; }); await p.click('#prHearMine'); await wait(3400);
    ok(await p.evaluate(() => window.LOG.length) === 3, T + 'Hear what I sang plays the 3 svaras sung', await p.evaluate(() => window.LOG));
    await next();
    // 2. jumps with no slide at all, and a wobbly svara
    await sing([[0, 0, 650], [1, 0, 650, 0, true], [2, 0, 650]], false);
    d = await done(); ok(d.phase === 'phdone' && !d.skipped && d.marks.every(m => m.startsWith('ok')) && d.extra === 0, T + 'jumps without slides, one svara with vibrato: all right', d);
    await next();
    // 3. a wrong svara in the middle
    await sing([[0, 0, 650], [1, 7, 650], [2, 0, 650]], true);
    d = await done(); ok(d.phase === 'phdone' && !d.skipped && d.marks[0].startsWith('ok') && d.marks[1].startsWith('bad') && d.marks[2].startsWith('ok') && /Wanted .*, you (sang|played) /.test(d.msg), T + 'a wrong svara in the middle is found and named; the rest right', d);
    ok(await p.evaluate(() => { const r = pr.ph; return !!r; }), T + 'ok');
    await next();
    // 4. a svara missed out
    await sing([[0, 0, 650], [2, 0, 650]], true);
    d = await done(); ok(d.phase === 'phdone' && !d.skipped && d.marks[0].startsWith('ok') && d.marks[1] === 'miss' && d.marks[2].startsWith('ok'), T + 'a svara left out: that one is not heard, the next is still matched', d);
    await next();
    // 5. an extra svara
    await sing([[0, 0, 650], [1, 0, 650], [null, 5, 650], [2, 0, 650]], true);
    d = await done(); ok(d.phase === 'phdone' && d.marks.filter(m => m.startsWith('ok')).length === 3 && d.extra === 1 && /extra svara/.test(d.msg), T + 'an extra svara is counted, the three wanted ones still right', d);
    await next();
    // 6. right svaras but one 30 cents flat
    await sing([[0, 0, 650], [1, 0, 650, -30], [2, 0, 650]], true);
    d = await done(); ok(d.phase === 'phdone' && d.marks.every(m => m.startsWith('ok')) && +d.marks[1].slice(2) <= -20, T + 'a flat svara is still the right svara, with its cents read (' + d.marks.join(' ') + ')', d);
    await next();
    // Skip while listening
    await p.evaluate(() => { }); await wait(300);
    await p.click('#prSkip'); await wait(400);
    s = await p.evaluate(() => ({ phase: pr.phase, ask: $('#prAsk').textContent })); ok(s.phase === 'phdone' && /Skipped/.test(s.ask), T + 'Skip while listening gives up the phrase', s);
    for (let k = 0; k < 8 && await p.evaluate(() => $('#prSum').hidden); k++) { await p.click('#prSkip'); await wait(300); }
    const sum = await p.evaluate(() => ({ big: $('#prSumBig').textContent, rows: $$('#prRows .rs-item').length, tip: $('#prTip').textContent }));
    ok(/^\d \/ 10$/.test(sum.big) && sum.rows >= 5, T + 'result: rows for the phrases (same phrases are grouped)', sum);
    const res = await p.evaluate(() => pr.results.map(r => ({ extra: r.extra || 0, skipped: !!r.skipped, m: r.marks.map(m => m.ok ? 'ok' : m.sang === null ? 'miss' : 'bad'), jump: r.marks.map((m, k) => !m.ok && m.sang !== null ? prJumpNote(r, k) : '').join('') })));
    ok(res.some(r => r.extra === 1) && res.some(r => r.m.includes('miss') && !r.skipped) && res.some(r => /The jump from .* is \d+ semitones? (up|down); yours was/.test(r.jump)), T + 'the results keep an extra svara, a missed svara and a jump note', res.map(r => r.m.join('') + (r.extra ? '+' + r.extra : '') + (r.jump ? ' ' + r.jump : '')));
    if (out) await p.screenshot({ path: out + '/whole_sum_' + w + 'x' + h + '.png', fullPage: true });
    await p.evaluate(() => prLeaveRound());
    ok(errs.length === 0, T + 'no page errors', errs);
    await c.close();
  }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
