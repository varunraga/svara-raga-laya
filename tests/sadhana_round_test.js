// Sadhana rounds in full screen: Note and Violin board fit one screen for every practice, the svara asked is always in the big circle,
// Play only never gives the answer away, the Tanpura shares the bottom bar, and Back goes round -> settings -> list -> Svara tab.
// Run: node tests/sadhana_round_test.js 8765 [screenshotDir]
const { chromium } = require('playwright');
const SETUP = require('./testmic'), port = process.argv[2] || 8765, out = process.argv[3]; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  ' + JSON.stringify(x))); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [w, h] of [[393, 852], [360, 740], [360, 640], [430, 932]]) {
    const T = w + 'x' + h + ': ', c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true }), p = await c.newPage(), errs = [], wait = ms => p.waitForTimeout(ms);
    p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); });
    await p.addInitScript(require('./autoready'));
    await p.goto('http://localhost:' + port + '/index.html'); await wait(400);
    await p.click('.tab[data-tab="raga"]'); await p.click('#tuViewSeg button[data-view="practice"]');
    await p.evaluate(() => { tuPrefs().raga = 'janya-mohanam'; tuLoadRaga(); tuRender(); }); await p.evaluate(SETUP); await wait(300);
    const begin = async (m, call, view) => { await p.evaluate(([m, call, view]) => { if ($('#prHome').hidden) prLeaveRound(); const q = prPrefs(); q.mode = m; q.call = call; q.view = view; if (m === 'hold') { q.holdPick = ['P']; q.holdN = 1; q.hoct = 'm'; } prStage = 'setup'; prRenderHome(); }, [m, call, view]); await p.click('#prStart'); await wait(450); };
    const play = d => p.evaluate(d => { const c = pr.cur.c; window.T.tone(window.T.at(c.oct * 1200 + TU_POS_CENTS[TU_TOKEN_POS[c.tok]] + d)); }, d);
    const quiet = async () => { await p.evaluate(() => window.T.off()); await wait(350); };
    for (const m of ['call', 'walk', 'hold']) for (const v of ['note', 'board']) {
      await begin(m, 'show', v); if (m === 'hold') { await play(0); await wait(900); }
      const r = await p.evaluate(() => { const q = s => $(s).getBoundingClientRect(), vis = s => q(s).height > 0;
        return { sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, big: $('#prBig').textContent, want: prName(pr.cur.c), orb: Math.round(q('.pr-orb').width), nav: vis('.nav'), bar: vis('.appbar'), board: vis('#vbPrHost .vb-svg'), gauge: vis('#prGauge'), trace: vis('#prTrace'), dockB: q('#prDock').bottom, tpIn: $('#tuTp').parentNode.id, cur: vbPr.cur, idx: pr.cur.c.idx, svg: Math.round(q('#vbPrHost .vb-svg').height) }; });
      ok(r.sh <= h && r.sw <= w && r.dockB <= h, T + m + ' ' + v + ': fits one screen, nothing to scroll', r);
      ok(r.big === r.want && r.orb >= (v === 'board' ? (h < 690 ? 74 : 86) : h < 690 ? 80 : 100) && !r.nav && !r.bar, T + m + ' ' + v + ': the svara asked is in the big circle, no title or tab bar', r);
      ok(v === 'board' ? r.board && !r.gauge && !r.trace && r.cur === r.idx && r.svg >= 140 : !r.board && (m === 'hold' ? r.trace : r.gauge), T + m + ' ' + v + ': shows ' + (v === 'board' ? 'the board with the svara lit' : m === 'hold' ? 'the pitch line' : 'the gauge'), r);
      ok(r.tpIn === 'prDock', T + m + ' ' + v + ': the Tanpura is in the bottom bar');
      if (v === 'board') {   // every svara that can be asked stays inside the close-up
        const out1 = await p.evaluate(async () => { const bad = []; for (const c of (pr.kind === 'hold' ? [] : prPool().concat([{ tok: 'P', oct: 1, idx: 19 }]))) { vbSet(vbPr, c.idx, null, null, null); await new Promise(r => setTimeout(r, 1300)); const g = $('#vbPrHost .vb-hit[data-s="' + c.idx + '"] text').getBoundingClientRect(), s = vbPr.svg.getBoundingClientRect(); if (g.top < s.top + 20 || g.bottom > s.bottom) bad.push(c.idx); } vbPr.fk = ''; return bad; });
        ok(out1.length === 0, T + m + ' board: each svara asked can be seen on the close-up', out1);
      }
      if (out) await p.screenshot({ path: `${out}/${w}_${h}_${m}_${v}.png` });
      await quiet();
    }
    // Hold: the ring fills
    await begin('hold', 'show', 'board'); await play(0); await wait(2500);
    ok(await p.evaluate(() => parseFloat($('#prRingFg').style.strokeDasharray) > 10 && !$('#prRing').hasAttribute('hidden') && /^In tune/.test($('#prYou').textContent) && $('#prCard').dataset.say === 'you'), T + 'Hold a note: the ring fills and the line says In tune'); await quiet();
    // which way to go, in the Tuner's words
    await begin('call', 'show', 'board'); await play(-9); await p.waitForFunction(() => /A little flat/.test($('#prYou').textContent), null, { timeout: 1500 }).catch(() => {});
    ok(await p.evaluate(() => /A little flat\. Play a bit higher/.test($('#prYou').textContent) && $('#prYou').classList.contains('tu-near')), T + 'flat: says A little flat. Play a bit higher', await p.evaluate(() => $('#prYou').textContent));
    await wait(900); ok(await p.evaluate(() => pr.results.length === 1), T + 'held steady it counts'); await quiet();
    // Play only: nothing gives the svara away, on the board either
    await begin('call', 'play', 'board'); await wait(1300);
    ok(await p.evaluate(() => $('#prBig').textContent === '?' && $('#prFull').textContent === '' && vbPr.cur === null), T + 'Play only: a question mark and nothing lit on the board');
    await p.evaluate(() => $('#vbPrHost .vb-hit[data-s="7"]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
    ok(await p.evaluate(() => vbPr.cur === null), T + 'Play only: tapping a dot only sounds it'); await wait(1300);
    await play(0); await p.waitForFunction(() => pr.phase === 'right', null, { timeout: 4000 }).catch(() => {});
    ok(await p.evaluate(() => pr.phase === 'right' && $('#prBig').textContent === prName(pr.cur.c) && vbPr.cur === pr.cur.c.idx), T + 'once answered, the name and its place show'); await quiet();
    // the switch and its memory
    await p.click('#prSw [data-pv="note"]'); await wait(200);
    ok(await p.evaluate(() => $('#prGauge').getBoundingClientRect().height > 60 && prPrefs().view === 'note' && $('#prSw [data-pv="note"]').getAttribute('aria-pressed') === 'true'), T + 'Note / Violin board switches during a round and is remembered');
    // Voice
    await p.evaluate(() => prLeaveRound()); await p.click('#tuModeSeg [data-mode="voice"]'); await begin('call', 'show', 'board');
    ok(await p.evaluate(() => $('#prAsk').textContent === 'Sing this' && getComputedStyle($('#prSw')).display === 'none' && $('#vbPrHost').getBoundingClientRect().height === 0 && $('#prGauge').getBoundingClientRect().height > 60), T + 'Voice: says Sing this, with no Violin board switch and no board (the note and gauge show)');
    await p.evaluate(() => prLeaveRound()); await p.click('#tuModeSeg [data-mode="violin"]');
    // Back, level by level
    await begin('call', 'show', 'note'); const seq = [];
    const where = () => p.evaluate(() => !$('#prRun').hidden ? 'round' : !$('#prSum').hidden ? 'result' : document.querySelector('.pane.on').dataset.pane !== 'raga' ? document.querySelector('.pane.on').dataset.pane : prStage);
    seq.push(await where()); for (let i = 0; i < 3; i++) { await p.goBack(); await wait(250); seq.push(await where()); }
    ok(seq.join() === 'round,setup,pick,svara', T + 'Back: round, its settings, the list, the Svara tab', seq);
    ok(await p.evaluate(() => $('.nav').getBoundingClientRect().height > 0 && !document.body.classList.contains('tf-full') && !document.querySelector('#tuHost').classList.contains('prf')), T + 'the title and tab bars are back');
    // Stop shows the result, and Back from the result goes to the settings
    await p.click('.tab[data-tab="raga"]'); await p.evaluate(() => tuStart(window.T.dest.stream)); await wait(300); await begin('call', 'show', 'note'); await p.click('#prSkip'); await wait(100); await p.click('#prStop'); await wait(200);
    ok(await where() === 'result' && await p.evaluate(() => $('.nav').getBoundingClientRect().height > 0), T + 'Stop shows the result, with the tab bar');
    await p.goBack(); await wait(250); ok(await where() === 'setup', T + 'Back from the result: its settings', await where());
    await begin('call', 'show', 'note'); await p.click('#prRunBack'); await wait(200); ok(await where() === 'setup' && await p.evaluate(() => $('#tuTp').getBoundingClientRect().height === 0), T + 'the Sadhana button at the top does the same');
    // a long raga name and a long walk
    await p.evaluate(() => { tuPrefs().raga = 'janya-begada'; tuLoadRaga(); tuRender(); }); await begin('walk', 'show', 'board');
    const lw = await p.evaluate(() => ({ n: $$('#prLine .pr-step').length, rows: new Set($$('#prLine .pr-step').map(e => Math.round(e.getBoundingClientRect().top))).size, sh: document.documentElement.scrollHeight }));
    ok(lw.n === 16 && lw.rows === 2 && lw.sh <= h, T + 'a 16-note walk takes two rows and still fits', lw);
    if (out) await p.screenshot({ path: `${out}/${w}_${h}_walk16.png` });
    await p.click('#prSw [data-pv="note"]'); await wait(300);
    if (out) await p.screenshot({ path: `${out}/${w}_${h}_walk16n.png` });
    ok(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight), T + 'and in the Note view', await p.evaluate(() => document.documentElement.scrollHeight));
    ok(errs.length === 0, T + 'no page errors', errs); await c.close();
  }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
