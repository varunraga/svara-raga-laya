// Ear training in Sadhana: Name the svara and In or off tune.
// No microphone is used; every question plays one note; answers are taps; In or off tune adapts its difference in cents;
// the note really is played that many cents away; results, Back, Stop, Skip/Next, tab leaving; one screen on small phones.
// Run: node tests/ear_training_test.js 8765 [screenshotDir]
const { chromium } = require('playwright');
const port = process.argv[2] || 8765, out = process.argv[3]; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  ' + JSON.stringify(x))); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [w, h] of [[393, 852], [360, 740], [360, 640]]) {
    const T = w + 'x' + h + ': ', c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true }), p = await c.newPage(), errs = [], wait = ms => p.waitForTimeout(ms);
    p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => {
      localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1');
      window.__gum = 0; try { navigator.mediaDevices.getUserMedia = async () => { window.__gum++; throw new Error('no microphone in this test'); }; } catch (e) { }
    });
    await p.addInitScript(require('./autoready')); await p.goto('http://localhost:' + port + '/index.html'); await wait(400);
    await p.click('.tab[data-tab="raga"]'); await p.click('#tuViewSeg button[data-view="practice"]');
    await p.evaluate(() => { tuPrefs().raga = 'janya-mohanam'; tuLoadRaga(); tuRender(); }); await wait(300);
    // every note the app plays is logged with the cents it was shifted by and whether it was steady
    await p.evaluate(() => { window.LOG = []; const o = window.tuNoteTo; window.tuNoteTo = function (...a) { window.LOG.push({ tok: a[0], when: a[1], dur: a[2], det: etDet, still: etStill }); return o.apply(this, a); }; });
    const prefs = o => p.evaluate(o => { Object.assign(prPrefs(), o); persistLazy(); }, o);
    const open = async m => { await p.evaluate(m => { if ($('#prHome').hidden) prLeaveRound(); prStage = 'pick'; prRenderHome(); $('.pr-mode[data-pmode="' + m + '"]').click(); }, m); await wait(150); };
    const st = () => p.evaluate(() => ({ phase: pr && pr.phase, i: pr && pr.i, n: pr && pr.n, res: pr && pr.results.length, diff: pr && pr.diff, cur: pr && pr.cur && { tok: pr.cur.c.tok, off: pr.cur.off, det: pr.cur.det, shown: pr.cur.shown }, sum: !$('#prSum').hidden, run: !$('#prRun').hidden, home: !$('#prHome').hidden }));
    const ans = a => p.click('#etAns .et-b[data-ans="' + a + '"]');

    // ---- the list and the settings pages ----
    const list = await p.evaluate(() => ({ modes: $$('#prPick .pr-mode').map(b => b.dataset.pmode), grp: $$('#prPick .pr-grp').map(e => e.textContent) }));
    ok(JSON.stringify(list.modes) === '["call","sing","walk","hold","name","tune","dict"]' && JSON.stringify(list.grp) === '["Practise by singing or playing","Ear training \u00b7 listen and tap"]', T + 'the list: three to sing or play, then Ear training with two', list);
    await open('name');
    let rows = await p.evaluate(() => { const hid = s => !!$(s).closest('.pr-row').hidden; return { call: hid('#prCall'), dir: hid('#prDir'), hold: hid('#prHoldLen'), notes: hid('#prNotes'), round: hid('#prRound'), diff: hid('#prDiff'), any: $('#prAnyOctRow').hidden, title: $('#prHeadTitle').textContent, lab: $('#prRoundLab').textContent, snd: !$('#prSndRow').hidden || tuMode === 'violin' }; });
    ok(rows.call && rows.dir && rows.hold && !rows.notes && !rows.round && rows.diff && rows.any && rows.title === 'Name the svara' && rows.lab === 'Questions', T + 'Name the svara settings: notes, octaves, questions; not How it calls, Direction, Hold or Any octave', rows);
    await open('tune');
    rows = await p.evaluate(() => { const hid = s => !!$(s).closest('.pr-row').hidden; return { diff: hid('#prDiff'), call: hid('#prCall'), title: $('#prHeadTitle').textContent }; });
    ok(!rows.diff && rows.call && rows.title === 'In or off tune', T + 'In or off tune settings add How far off', rows);
    await open('call');
    rows = await p.evaluate(() => ({ any: $('#prAnyOctRow').hidden, diff: $('#prDiff').closest('.pr-row').hidden, lab: $('#prRoundLab').textContent }));
    ok(!rows.any && rows.diff && rows.lab === 'Round', T + 'Svara call settings are as before (Any octave counts shows, the ear rows do not)', rows);

    // ---- Name the svara ----
    await prefs({ round: 5, oct: 'm', notes: 'raga', mode: 'name' }); await open('name');
    await p.evaluate(() => { LOG.length = 0; }); await p.click('#prStart'); await p.waitForFunction(() => pr && pr.cur, null, { timeout: 5000 }); await wait(200);
    let s = await st();
    const r1 = await p.evaluate(() => ({ gum: window.__gum, tuOn, ear: $('#prRun').classList.contains('r-ear'), note: $('#prRun').classList.contains('v-note'), toks: $$('#etAns .et-b').map(b => b.dataset.ans), big: $('#prBig').textContent, full: $('#prFull').textContent, ask: $('#prAsk').textContent, skip: $('#prSkip').textContent, sw: getComputedStyle($('#prSw')).display, gauge: getComputedStyle($('#prGauge')).display, tp: $('#tuTp').parentNode.id, nav: $('.nav').getBoundingClientRect().height > 0, cols: getComputedStyle($('.et-grid')).gridTemplateColumns.split(' ').length, sh: document.documentElement.scrollHeight, sw2: document.documentElement.scrollWidth, ragaLab: $('#prRagaLab').textContent }));
    ok(r1.gum === 0 && !r1.tuOn && r1.ear && r1.note, T + 'Name the svara: no microphone asked for, round screen in Note view', r1);
    ok(JSON.stringify(r1.toks) === '["S","R2","G3","P","D2"]' && r1.cols === 5, T + 'the answers are the raga\'s own five svaras in one row', r1);
    ok(r1.big === '?' && r1.full === '' && r1.ask === 'Which svara is it?' && r1.skip === 'Skip', T + 'the note is not given away while asking', r1);
    ok(r1.sw === 'none' && r1.gauge === 'none' && r1.tp === 'prDock' && !r1.nav, T + 'no Note/Board switch, no gauge; the Tanpura is in the bottom bar', r1);
    ok(r1.sh <= h && r1.sw2 <= w, T + 'one screen, nothing to scroll', r1);
    let lg = await p.evaluate(() => LOG.slice()); ok(lg.length === 1 && lg[0].tok === s.cur.tok && lg[0].det === 0 && lg[0].still === true, T + 'one steady note is played, the svara asked, exactly in tune', lg);
    ok(await p.evaluate(() => etDet === 0 && etStill === false), T + 'the shift is put back after the note is scheduled');
    if (out) await p.screenshot({ path: `${out}/${w}_${h}_name_ask.png` });
    // a wrong answer: shows the right one, waits for Next, both can be heard
    const wrong = r1.toks.find(t => t !== s.cur.tok); await ans(wrong); await wait(1500);
    s = await st(); const r2 = await p.evaluate(() => ({ big: $('#prBig').textContent, ask: $('#prAsk').textContent, msg: $('#prMsg').textContent, ok: $$('#etAns .et-b.ok').map(b => b.dataset.ans), bad: $$('#etAns .et-b.bad').map(b => b.dataset.ans), dis: $$('#etAns .et-b').every(b => b.disabled), hear: $$('#etAns [data-hear-tok]').map(b => b.dataset.hearTok), skip: $('#prSkip').textContent, card: $('#prCard').className }));
    ok(s.phase === 'wrong' && s.i === 0 && s.res === 1, T + 'a wrong answer waits (no moving on by itself)', s);
    ok(r2.big === 'Sa' || r2.big.length > 0, T + 'it shows the svara', r2);
    ok(r2.ok.length === 1 && r2.bad.length === 1 && r2.bad[0] === wrong && r2.dis && r2.hear.length === 2 && r2.skip === 'Next' && /wrong/.test(r2.card), T + 'the right svara is green, yours amber, answers locked, both can be heard, Skip becomes Next', r2);
    await p.evaluate(() => { LOG.length = 0; }); await p.click('#etAns [data-hear-tok="' + wrong + '"]'); lg = await p.evaluate(() => LOG.slice());
    ok(lg.length === 1 && lg[0].tok === wrong && lg[0].det === 0, T + 'tapping a Hear button plays that svara', lg);
    await p.click('#prSkip'); await wait(150); s = await st(); ok(s.i === 1 && s.phase === 'ask', T + 'Next goes to the next question', s);
    // a right answer moves on by itself
    await ans(s.cur.tok); s = await st(); ok(s.phase === 'right', T + 'right answer: Right', s); await wait(1500); s = await st(); ok(s.i === 2 && s.phase === 'ask', T + 'a right answer moves on by itself', s);
    // skip
    await p.click('#prSkip'); await wait(150); s = await st(); const r3 = await p.evaluate(() => ({ ask: $('#prAsk').textContent, res: pr.results[pr.results.length - 1].result }));
    ok(s.phase === 'wrong' && r3.ask === 'Skipped. It was' && r3.res === 'skipped', T + 'Skip shows the answer and counts it as skipped', r3);
    await p.click('#prSkip'); await wait(100);
    // finish the round (questions 4 and 5), then every svara has come once
    s = await st(); await ans(s.cur.tok); await wait(1400); s = await st(); await ans(s.cur.tok); await wait(1400);
    s = await st(); ok(s.sum && !s.run && s.phase === 'done', T + 'after the last question the result opens', s);
    const sum = await p.evaluate(() => ({ big: $('#prSumBig').textContent, hd: $('#prSumHd').textContent, ctx: $('#prSumCtx').textContent, rows: $$('#prRows .rs-row').map(r => r.querySelector('b').textContent), words: $$('#prRows .rs-row .w').map(r => r.textContent), tip: $('#prTip').textContent, weak: $('#prWeakBtn').hidden, calls: pr.calls.map(c => c.tok), run: $('#prRun').classList.contains('r-ear') }));
    ok(/^3 \/ 5$/.test(sum.big) && /svaras named right/.test(sum.hd), T + 'score: right answers out of the questions (3 right, 1 wrong, 1 skipped)', sum);
    ok(new Set(sum.calls).size === 5, T + 'every svara asked once before any came again', sum.calls);
    ok(sum.rows.length === 5 && sum.words.every(x => /^\d of \d right$/.test(x)) && sum.tip.length > 10 && sum.weak && /Mohanam/.test(sum.ctx) && /1 skipped/.test(sum.ctx), T + 'a row for each svara, a tip, no "practise weak svaras", the raga and what was skipped', sum);
    if (out) await p.screenshot({ path: `${out}/${w}_${h}_name_result.png`, fullPage: true });
    await p.click('#prRows .rs-row'); await wait(100);
    ok(await p.evaluate(() => { const m = $('#prRows .rs-more:not([hidden])'); return !!m && /./.test(m.textContent) && !!m.querySelector('.rs-hear'); }), T + 'tapping a row opens what happened and a Hear button');
    // Again, Done
    await p.click('#prAgain'); await wait(600); s = await st(); ok(s.run && s.i === 0 && s.n === 5, T + 'Again starts a new round', s);
    await p.click('#prRunBack'); await wait(100); s = await st(); ok(s.home && !s.run && await p.evaluate(() => !$('#prSetup').hidden && $('#prHeadTitle').textContent === 'Name the svara'), T + 'Back goes to this practice\'s settings', s);
    // Stop with nothing answered: settings; with answers: the result
    await p.click('#prStart'); await wait(600); await p.click('#prStop'); await wait(100); s = await st(); ok(s.home && !s.sum, T + 'Stop before any answer goes to the settings', s);
    await p.click('#prStart'); await wait(600); s = await st(); await ans(s.cur.tok); await wait(200); await p.click('#prStop'); await wait(150); s = await st(); ok(s.sum && await p.evaluate(() => /^1 \/ 1$/.test($('#prSumBig').textContent)), T + 'Stop after an answer shows the result so far', s);
    await p.click('#prDone'); await wait(100);
    // leaving the tab ends the round without a stray sound or timer
    await p.click('#prStart'); await wait(600); s = await st(); await ans(s.cur.tok); await p.evaluate(() => go('laya')); await wait(400);
    ok(await p.evaluate(() => pr && pr.phase === 'done' && !!pr.ear), T + 'leaving the Raga tab closes the round');
    await p.evaluate(() => go('raga')); await wait(300); await p.evaluate(() => { if (pr) { prLeaveRound(); } prStage = 'pick'; prRenderHome(); });

    // ---- Name the svara has no Octaves row and plays the middle octave only; In or off tune shows the octave by dots and words ----
    await prefs({ round: 10, oct: 'lmu', notes: 'raga', mode: 'name' }); await open('name');
    const nm = await p.evaluate(() => ({ octRow: $('#prOctSd').closest('.pr-row').hidden, octs: [...new Set(prPool().map(c => c.oct))] }));
    ok(nm.octRow && nm.octs.length === 1 && nm.octs[0] === 0, T + 'Name the svara: no Octaves row, only the middle octave is played', nm);
    await p.evaluate(() => { prStage = 'pick'; prRenderHome(); }); await open('call');
    ok(await p.evaluate(() => !$('#prOctSd').closest('.pr-row').hidden), T + 'Svara call still has its Octaves row');
    await prefs({ round: 10, oct: 'lmu', notes: 'raga', mode: 'tune' }); await open('tune'); await p.click('#prStart'); await p.waitForFunction(() => pr && pr.cur, null, { timeout: 5000 }); await wait(200);
    let dotsOk = true, octSeen = new Set(), info = [];
    for (let q = 0; q < 10; q++) {
      if (!(await p.evaluate(() => !!(pr && pr.cur && pr.phase === 'ask')))) break;
      const r = await p.evaluate(() => { const c = pr.cur.c; return { oct: c.oct, up: $('#prDotsUp').textContent.length, dn: $('#prDotsDown').textContent.length, full: $('#prFull').textContent }; });
      octSeen.add(r.oct); info.push(r);
      if (r.up !== Math.max(0, r.oct) || r.dn !== Math.max(0, -r.oct) || (r.oct > 0) !== /higher octave/.test(r.full) || (r.oct < 0) !== /lower octave/.test(r.full)) dotsOk = false;
      await p.evaluate(() => etAnswer('in')); await wait(200); await p.evaluate(() => { if (pr && pr.phase === 'wrong') $('#prSkip').click(); }); await wait(1400);
    }
    ok(dotsOk && octSeen.size >= 2, T + 'In or off tune: dots above/below and the words higher/lower octave match the note (octaves seen ' + [...octSeen] + ')', info);
    await p.evaluate(() => { if (pr) prStopRound(); }); await wait(300);
    // ---- the range is the same for Voice and Violin: lower Ma up to upper Pa ----
    const rg = await p.evaluate(() => { const out = {}; for (const m of ['violin', 'voice']) { tuMode = m; prPrefs().mode = 'tune'; prPrefs().oct = 'lmu'; prPrefs().notes = 'all'; const ix = prPool().map(c => c.idx); out[m] = [Math.min(...ix), Math.max(...ix), ix.length]; } return out; });
    ok(JSON.stringify(rg.violin) === JSON.stringify(rg.voice) && rg.voice[0] === -7 && rg.voice[1] === 19, T + 'ear training range is lower Ma to upper Pa for Voice and Violin alike', rg);
    await p.evaluate(() => { tuMode = 'voice'; });
    // ---- the Tanpura plays softly under the round, at the same level each time, and goes back after ----
    await prefs({ round: 5, oct: 'm', notes: 'all' }); await open('name');
    const tp0 = await p.evaluate(() => ({ vol: $('#tpVol').value, on: tpPlaying }));
    await p.evaluate(() => { LOG.length = 0; }); await p.click('#prStart'); await p.waitForFunction(() => pr && pr.cur, null, { timeout: 5000 }); await wait(600);
    lg = await p.evaluate(() => LOG.slice()); s = await st();
    const tp1 = await p.evaluate(() => ({ vol: $('#tpVol').value, on: tpPlaying, dock: $('#pvTpVol') ? $('#pvTpVol').value : null }));
    ok(lg.length === 1 && lg[0].tok === s.cur.tok && tp1.on && tp1.vol === '15' && tp1.dock === '15', T + 'Tanpura starts by itself at a soft 15%; no Sa note is played first', { lg, tp1 });
    await p.evaluate(() => { const v = $('#tpVol'); v.value = '40'; v.dispatchEvent(new Event('input', { bubbles: true })); }); await wait(100);
    await p.evaluate(() => prStopRound()); await wait(400);
    const tp2 = await p.evaluate(() => ({ vol: $('#tpVol').value, on: tpPlaying, saved: JSON.stringify(tpPrefs()).includes('"vol":40') }));
    ok(tp2.vol === tp0.vol && tp2.on === tp0.on && !tp2.saved, T + 'after the round the Tanpura stops and its own volume is back (' + tp0.vol + '), the round change not kept', { tp0, tp2 });
    await open('name'); await p.click('#prStart'); await p.waitForFunction(() => pr && pr.cur, null, { timeout: 5000 }); await wait(400);
    ok(await p.evaluate(() => $('#tpVol').value === '15'), T + 'next round starts at the same soft level again');
    await p.evaluate(() => prStopRound()); await wait(300);
    await prefs({ round: 5, oct: 'm', notes: 'all' }); await open('name');
    await p.evaluate(() => { tpStart(); }); await wait(300); const tp3 = await p.evaluate(() => $('#tpVol').value);
    await p.click('#prStart'); await p.waitForFunction(() => pr && pr.cur, null, { timeout: 5000 }); await wait(300); await p.evaluate(() => prStopRound()); await wait(400);
    ok(await p.evaluate(v => tpPlaying && $('#tpVol').value === v, tp3), T + 'a Tanpura you started yourself keeps playing, at its own volume again', tp3);
    await p.evaluate(() => { if (tpPlaying) tpStop(true); }); await wait(200); await open('name');
    await p.evaluate(() => { LOG.length = 0; }); await p.click('#prStart'); await p.waitForFunction(() => pr && pr.cur, null, { timeout: 5000 }); await wait(200);
    const r4 = await p.evaluate(() => ({ n: $$('#etAns .et-b').length, cols: getComputedStyle($('.et-grid')).gridTemplateColumns.split(' ').length, sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, last: $('#etAns .et-b:last-child').getBoundingClientRect().bottom, dock: $('#prDock').getBoundingClientRect().top }));
    ok(r4.n === 12 && r4.cols === 4 && r4.sw <= w && r4.last <= r4.dock, T + 'all 12 notes: four across, three rows, clear of the bottom bar', r4);
    if (out) await p.screenshot({ path: `${out}/${w}_${h}_name_12.png` });
    await p.click('#prStop'); await wait(100); await p.evaluate(() => { if (pr) prLeaveRound(); prStage = 'pick'; prRenderHome(); });

    // ---- In or off tune ----
    await prefs({ round: 10, oct: 'm', notes: 'raga', diff: 'medium' }); await open('tune');
    await p.evaluate(() => { LOG.length = 0; }); await p.click('#prStart'); await p.waitForFunction(() => pr && pr.cur, null, { timeout: 5000 }); await wait(200);
    const plan = await p.evaluate(() => pr.plan.map(x => x.sign)); const offs = plan.filter(x => x !== 0);
    let run = 0, maxRun = 0, prev = null; plan.forEach(x => { const o = x !== 0; run = o === prev ? run + 1 : 1; prev = o; maxRun = Math.max(maxRun, run); });
    ok(plan.length === 10 && offs.length === 5 && offs.filter(x => x > 0).length >= 2 && offs.filter(x => x < 0).length >= 2 && maxRun <= 3, T + 'half the notes are off, both ways, never more than 3 alike in a row', plan);
    const r5 = await p.evaluate(() => ({ gum: window.__gum, tuOn, big: $('#prBig').textContent, ask: $('#prAsk').textContent, btns: $$('#etAns .et-b').map(b => b.dataset.ans), note: $('#etAns .et-note').textContent, sh: document.documentElement.scrollHeight }));
    ok(r5.gum === 0 && !r5.tuOn && JSON.stringify(r5.btns) === '["in","off"]' && /30 cents/.test(r5.note) && r5.ask === 'Is this note in tune?' && r5.sh <= h, T + 'In or off tune: two buttons, no microphone, the difference shown, one screen', r5);
    if (out) await p.screenshot({ path: `${out}/${w}_${h}_tune_ask.png` });
    // answer everything right: the off notes come closer 30, 24, 19, 15, 12 and each is really played that far off
    const seen = []; let played = [];
    for (let k = 0; k < 10; k++) {
      s = await st(); await p.waitForFunction(() => pr.phase === 'ask', null, { timeout: 4000 });
      s = await st(); lg = await p.evaluate(() => LOG.slice(-1)[0]); played.push({ off: s.cur.off, det: s.cur.det, logged: lg.det });
      if (s.cur.off) seen.push(s.cur.shown);
      await ans(s.cur.off ? 'off' : 'in'); await wait(1300);
    }
    ok(JSON.stringify(seen) === '[30,24,19,15,12]', T + 'each off note you find makes the next closer (80%)', seen);
    ok(played.every(x => x.logged === x.det) && played.filter(x => x.off).every(x => Math.abs(x.logged) >= 12) && played.filter(x => !x.off).every(x => x.logged === 0), T + 'the note is played exactly that many cents off, and in-tune notes at 0', played);
    s = await st(); const sum2 = await p.evaluate(() => ({ big: $('#prSumBig').textContent, ctx: $('#prSumCtx').textContent, rows: $$('#prRows .rs-row').length, tip: $('#prTip').textContent, minHeard: pr.minHeard }));
    ok(s.sum && sum2.big === '10 / 10' && /closest off note you found: 12 cents/.test(sum2.ctx) && sum2.minHeard === 12 && sum2.rows >= 3, T + 'result: 10 / 10 and the closest off note found', sum2);
    if (out) await p.screenshot({ path: `${out}/${w}_${h}_tune_result.png`, fullPage: true });
    // all wrong on off notes: it gets further, but never past 50 cents; in-tune answers do not move it
    await p.evaluate(() => { prLeaveRound(); }); await open('tune'); await p.click('#prStart'); await p.waitForFunction(() => pr && pr.cur, null, { timeout: 5000 });
    const seen2 = [];
    for (let k = 0; k < 10; k++) {
      await p.waitForFunction(() => pr.phase === 'ask', null, { timeout: 4000 }); s = await st();
      if (s.cur.off) seen2.push(s.cur.shown);
      await ans(s.cur.off ? 'in' : 'off'); await p.click('#prSkip'); await wait(60);
    }
    ok(JSON.stringify(seen2) === '[30,38,48,60,70]', T + 'each miss makes the next off note further (125%), up to 70 cents', seen2);
    s = await st(); ok(s.sum && await p.evaluate(() => /^0 \/ 10$/.test($('#prSumBig').textContent) && /in-tune|off-tune/.test($('#prTip').textContent)), T + 'all wrong: 0 / 10 and a tip about what was missed');
    // easy and hard start differently, the number is kept
    await p.evaluate(() => { prLeaveRound(); }); await prefs({ diff: 'hard' }); await open('tune'); await p.click('#prStart'); await p.waitForFunction(() => pr && pr.cur, null, { timeout: 5000 });
    ok(await p.evaluate(() => pr.diff === 15), T + 'Hard starts at 15 cents'); await p.click('#prStop'); await p.evaluate(() => { if (pr) prLeaveRound(); });
    await prefs({ diff: 'easy' }); await open('tune'); await p.click('#prStart'); await p.waitForFunction(() => pr && pr.cur, null, { timeout: 5000 });
    ok(await p.evaluate(() => pr.diff === 50), T + 'Easy starts at 50 cents'); await p.click('#prStop'); await p.evaluate(() => { if (pr) prLeaveRound(); });
    await prefs({ diff: 'beginner' }); await open('tune'); await p.click('#prStart'); await p.waitForFunction(() => pr && pr.cur, null, { timeout: 5000 });
    ok(await p.evaluate(() => pr.diff === 70), T + 'Beginner starts at 70 cents');
    // Compare: a quiet link while asking; it plays the exact note, then the note being judged, and does not answer the question
    const cm = await p.evaluate(() => { const b = $('#etAns .et-cmp'); return { has: !!b, txt: b && b.textContent.trim(), fs: b && getComputedStyle(b).fontSize, under: b && b.getBoundingClientRect().top >= $('#etAns .et-two').getBoundingClientRect().bottom }; });
    s = await st();
    await p.evaluate(() => { LOG.length = 0; }); await p.click('#etAns .et-cmp'); await wait(300); lg = await p.evaluate(() => LOG.slice()); s = await st();
    ok(cm.has && cm.under && /Compare/.test(cm.txt) && lg.length === 2 && lg[0].det === 0 && lg[1].det === s.cur.det && lg[1].when - lg[0].when >= 1.7 + 0.2 && (await p.evaluate(() => $('#prAsk').textContent)) === 'Is this note in tune?', T + 'Compare is a button under the answers and plays exact note then the judged note, no answer given', { cm, lg });
    ok(await p.evaluate(() => pr.phase === 'ask' && pr.results.length === 0), T + 'Compare does not count as an answer');
    await p.click('#prStop'); await p.evaluate(() => { if (pr) prLeaveRound(); });

    // ---- the pitch really moves ----
    const pitch = await p.evaluate(async () => {
      const ctx = getSharedAudioCtx(); const res = {};
      prPrefs().sound = 'violin'; etPlayNote({ tok: 'P', oct: 0 }, 0, false); const a = window.tuLastNote.hz; etPlayNote({ tok: 'P', oct: 0 }, 30, false); const b = window.tuLastNote.hz; etPlayNote({ tok: 'P', oct: 0 }, -30, false); const c2 = window.tuLastNote.hz;
      res.violin = [b / a, c2 / a];
      tuMode = 'voice'; prPrefs().sound = 'pianosyn';
      const oscs = []; const oc = ctx.createOscillator.bind(ctx); ctx.createOscillator = () => { const o = oc(); oscs.push(o); return o; };
      const first = () => { oscs.length = 0; etPlayNote({ tok: 'P', oct: 0 }, 0, false); return oscs[0].frequency.value; };
      const f0 = first(); oscs.length = 0; etPlayNote({ tok: 'P', oct: 0 }, 30, false); const f30 = oscs[0].frequency.value; ctx.createOscillator = oc;
      res.syn = f30 / f0;
      prPrefs().sound = 'piano'; await tuLoadSound('piano');
      etPlayNote({ tok: 'P', oct: 0 }, 0, false); const r0 = window.tuLastNote.rate; etPlayNote({ tok: 'P', oct: 0 }, 30, false); const r30 = window.tuLastNote.rate; res.piano = r30 / r0; res.voice = window.tuLastNote.voice;
      prPrefs().sound = 'piano'; return res;
    });
    const want = Math.pow(2, 30 / 1200), near = v => Math.abs(v - want) < 0.0004;
    ok(near(pitch.violin[0]) && near(1 / pitch.violin[1]), T + 'Violin sound: 30 cents off is 30 cents (ratio ' + pitch.violin[0].toFixed(5) + ')', pitch);
    ok(near(pitch.syn), T + 'Piano (synthesized): 30 cents off is 30 cents', pitch);
    ok(pitch.voice === 'piano' && near(pitch.piano), T + 'Piano (recorded): 30 cents off is 30 cents', pitch);
    ok(errs.length === 0, T + 'no page errors', errs);
    await c.close();
  }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
