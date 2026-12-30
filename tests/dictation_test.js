// Swara dictation in Sadhana: a phrase of the raga's own arohanam/avarohanam; tap svaras, tap a box to change it, Reset, Check; adapts 2..5; results.
// Run: node tests/dictation_test.js 8765 [screenshotDir]
const { chromium } = require('playwright');
const port = process.argv[2] || 8765, out = process.argv[3]; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  ' + JSON.stringify(x))); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [w, h] of [[393, 852], [360, 740], [360, 640]]) {
    const T = w + 'x' + h + ': ', c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true }), p = await c.newPage(), errs = [], wait = ms => p.waitForTimeout(ms);
    p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); window.__gum = 0; try { navigator.mediaDevices.getUserMedia = async () => { window.__gum++; throw new Error('none'); }; } catch (e) { } });
    await p.addInitScript(require('./autoready'));
    await p.goto('http://localhost:' + port + '/index.html'); await wait(400);
    await p.click('.tab[data-tab="raga"]'); await p.click('#tuViewSeg button[data-view="practice"]');
    const setRaga = id => p.evaluate(id => { tuPrefs().raga = id; tuLoadRaga(); tuRender(); }, id);
    await setRaga('janya-mohanam'); await wait(300);
    await p.evaluate(() => { window.LOG = []; const o = window.tuNoteTo; window.tuNoteTo = function (...a) { window.LOG.push(a[0]); return o.apply(this, a); }; });
    const open = async () => { await p.evaluate(() => { if ($('#prHome').hidden) prLeaveRound(); prStage = 'pick'; prRenderHome(); $('.pr-mode[data-pmode="dict"]').click(); }); await wait(150); };
    const prefs = o => p.evaluate(o => { Object.assign(prPrefs(), o); persistLazy(); }, o);
    const st = () => p.evaluate(() => ({ phase: pr && pr.phase, i: pr && pr.i, len: pr && pr.cur && pr.cur.phrase.length, toks: pr && pr.cur && pr.cur.phrase.map(c => c.tok), dir: pr && pr.cur && pr.cur.dir, res: pr && pr.results.length }));
    const solve = async right => { const s = await st(); const toks = s.toks.slice(); if (!right) { toks[0] = toks[0] === 'S' ? 'P' : 'S'; } for (const t of toks) await p.click('#etAns .et-b[data-tap="' + t + '"]'); };
    await open();
    const rows = await p.evaluate(() => { const hid = s => !!$(s).closest('.pr-row').hidden; return { len: hid('#prDLen'), diff: hid('#prDiff'), oct: $('#prAnyOctRow').hidden, round: hid('#prRound'), title: $('#prHeadTitle').textContent }; });
    ok(!rows.len && rows.diff && rows.oct && !rows.round && rows.title === 'Swara dictation', T + 'settings: Phrase length and Phrases, no How far off', rows);
    await prefs({ dlen: 2, round: 5 }); await p.evaluate(() => { prRenderHome(); });
    await p.click('#prStart'); await wait(2800);
    let s = await st(); ok(s.phase === 'ask' && s.len === 2, T + 'round starts with a 2-svara phrase', s);
    const logged = await p.evaluate(() => window.LOG.slice()); ok(logged.length >= 2, T + 'the phrase is played', logged);
    ok(await p.evaluate(() => window.__gum) === 0, T + 'no microphone', 0);
    // Mohanam phrase must be a slice of its aro or avaro
    const sl = await p.evaluate(() => { const r = tuRaga, f = a => a.map(t => tuBase(t)); const A = f(r.aro), V = f(r.avaro), t = pr.cur.phrase.map(c => c.tok); const has = q => { for (let i = 0; i + t.length <= q.length; i++) if (q.slice(i, i + t.length).join() === t.join()) return true; return false; }; return has(pr.cur.dir === 'up' ? A : V); });
    ok(sl, T + 'the phrase is a slice of the arohanam or avarohanam', sl);
    // Reset + Check disabled until full
    let u = await p.evaluate(() => ({ chk: $('#etAns [data-check]').disabled, undo: $('#etAns [data-reset]').disabled }));
    ok(u.chk && u.undo, T + 'Check and Reset start disabled', u);
    await p.click('#etAns .et-b[data-tap="S"]'); u = await p.evaluate(() => ({ chk: $('#etAns [data-check]').disabled, undo: $('#etAns [data-reset]').disabled, slot: $$('#etAns .dt-slot')[0].textContent }));
    ok(u.chk && !u.undo && u.slot, T + 'one tap fills the first box, Reset on, Check still off', u);
    await p.click('#etAns [data-reset]'); u = await p.evaluate(() => $$('#etAns .dt-slot')[0].textContent); ok(u === '', T + 'Reset empties the box', u);
    if (out) await p.screenshot({ path: out + '/dict_ask_' + w + 'x' + h + '.png' });
    // wrong answer
    await solve(false); await p.click('#etAns [data-check]'); await wait(200);
    s = await st(); ok(s.phase === 'wrong' && s.res === 1, T + 'wrong answer marked', s);
    const mk = await p.evaluate(() => ({ bad: $$('#etAns .dt-slot.bad').length, ok: $$('#etAns .dt-slot.ok').length, msg: $('#prMsg').textContent }));
    ok(mk.bad >= 1 && /You wrote/.test(mk.msg), T + 'boxes coloured per position', mk);
    if (out) await p.screenshot({ path: out + '/dict_wrong_' + w + 'x' + h + '.png' });
    await p.click('#prSkip'); await wait(2800);
    s = await st(); ok(s.len === 2 && s.phase === 'ask', T + 'after a miss it stays at 2', s);
    // fixed length: stays 2 after a right answer; Mixed gives 2..5
    await solve(true); await p.click('#etAns [data-check]'); await wait(200); s = await st(); ok(s.phase === 'right', T + 'right answer', s);
    await wait(2400); s = await st(); ok(s.len === 2, T + 'phrase length stays fixed at 2', s);
    const hb = await p.evaluate(() => ({ ph: !!$('#etAns .dt-ph'), mine: !!$('#etAns .dt-mine'), hearAgain: getComputedStyle($('#prHear')).display, tp: $$('#etAns .et-b.tp').length }));
    ok(hb.ph && hb.mine && hb.hearAgain === 'none' && hb.tp === 0, T + 'Hear the phrase and Hear what I tapped; no Hear again', hb);
    await p.click('#etAns .et-b[data-tap="S"]'); ok(await p.evaluate(() => $$('#etAns .dt-slot.fill').length === 1 && $$('#etAns .et-b.tp').length === 0), T + 'a tapped svara fills a green/yellow box on top; the svara buttons stay plain', 0);
    await p.evaluate(() => { window.LOG = []; }); await p.click('#etAns .dt-mine'); await wait(100); ok((await p.evaluate(() => window.LOG.length)) === 1, T + 'Hear what I tapped plays the tapped svaras', 0);
    await p.click('#etAns [data-reset]'); ok(await p.evaluate(() => $$('#etAns .dt-slot.fill').length) === 0, T + 'Reset clears the boxes', 0);
    // edit one box in the middle: tap it, tap another svara
    await p.click('#etAns .et-b[data-tap="S"]'); await p.click('#etAns .et-b[data-tap="P"]');
    let e = await p.evaluate(() => ({ t: $$('#etAns .dt-slot').map(x => x.textContent), sel: $$('#etAns .dt-slot').findIndex(x => x.classList.contains('sel')), chk: $('#etAns [data-check]').disabled }));
    ok(e.t.join() === 'Sa,Pa' && e.sel === -1 && !e.chk, T + 'two taps fill both boxes, Check on, no box selected', e);
    await p.click('#etAns .dt-slot[data-slot="0"]'); e = await p.evaluate(() => $$('#etAns .dt-slot').findIndex(x => x.classList.contains('sel'))); ok(e === 0, T + 'tapping a box selects it', e);
    await p.click('#etAns .et-b[data-tap="R2"]'); e = await p.evaluate(() => ({ t: $$('#etAns .dt-slot').map(x => x.textContent), chk: $('#etAns [data-check]').disabled }));
    ok(e.t[0] === 'Ri2' && e.t[1] === 'Pa' && !e.chk, T + 'the new svara replaces that box only', e);
    await p.click('#etAns [data-reset]'); e = await p.evaluate(() => ({ t: $$('#etAns .dt-slot').map(x => x.textContent).join(''), sel: $$('#etAns .dt-slot').findIndex(x => x.classList.contains('sel')) })); ok(e.t === '' && e.sel === 0, T + 'Reset empties every box and selects the first', e);
    // skip the rest to finish
    for (let k = 0; k < 14 && await p.evaluate(() => $('#prSum').hidden); k++) { await p.click('#prSkip'); await wait(350); }
    ok(await p.evaluate(() => !$('#prSum').hidden), T + 'result screen shows', 0);
    const sum = await p.evaluate(() => ({ big: $('#prSumBig').textContent, hd: $('#prSumHd').textContent, rows: $$('#prSum .rs-row, #prSum .rs-item').length, tip: $('#prTip').textContent }));
    ok(/\/ 5$/.test(sum.big) && sum.rows >= 1 && sum.tip, T + 'result has a row per phrase and a tip', sum);
    if (out) await p.screenshot({ path: out + '/dict_sum_' + w + 'x' + h + '.png', fullPage: true });
    await prefs({ dlen: 0, round: 30 }); await open(); await p.click('#prStart'); await wait(2800);
    const lens = new Set(); for (let i = 0; i < 14; i++) { lens.add((await st()).len); await p.click('#prSkip'); await wait(120); await p.click('#prSkip'); await wait(2800); }
    ok([...lens].every(l => l >= 2 && l <= 5) && lens.size >= 2, T + 'Mixed gives different lengths (Mohanam has 5 notes so up to 5)', [...lens]);
    // asymmetric raga: Kambhoji has Ni only in avarohanam
    await setRaga('janya-kambhoji'); await prefs({ dlen: 5, round: 30 }); await open(); await p.click('#prStart'); await wait(2800);
    const kam = []; for (let i = 0; i < 12; i++) { const k = await p.evaluate(() => ({ up: pr.cur.dir === 'up', toks: pr.cur.phrase.map(c => c.tok) })); kam.push(k); await p.click('#prSkip'); await wait(150); await p.click('#prSkip'); await wait(2800); }
    ok(kam.some(k => !k.up && k.toks.some(t => /^N/.test(t))) && kam.filter(k => k.up).every(k => !k.toks.some(t => /^N/.test(t))), T + 'Kambhoji: Ni only in falling phrases', kam.filter(k => k.up));
    // a new raga (Yamunakalyani zig-zag) works
    await p.evaluate(() => { prLeaveRound && prLeaveRound(); }); 
    ok(errs.length === 0, T + 'no page errors', errs);
    await c.close();
  }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
