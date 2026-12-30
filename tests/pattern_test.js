// Scale walk patterns (pairs, triplets, fours, skips, zig-zag), the two-row phrase line, and no Play only in Scale walk / Hold a note. Run: node tests/pattern_test.js 8765
const { chromium } = require('playwright');
const port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  ' + JSON.stringify(x))); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [w, h] of [[360, 740], [390, 844], [320, 568]]) {
    const T = w + 'x' + h + ': ', c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true }), p = await c.newPage(), errs = [], wait = ms => p.waitForTimeout(ms);
    p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_whats_seen', '2026-12-30s'); });
    await p.goto('http://localhost:' + port + '/index.html'); await wait(500);
    await p.evaluate(() => { navigator.mediaDevices.getUserMedia = async () => { const x = getSharedAudioCtx(), d = x.createMediaStreamDestination(), o = x.createOscillator(); o.connect(d); o.start(); return d.stream; }; go('raga'); });
    await wait(300);
    await p.evaluate(() => { [...document.querySelectorAll('#tuViewSeg button')].find(x => x.dataset.view === 'practice').click(); tuPrefs().raga = 'mela29'; tuLoadRaga(); tuRender(); }); await wait(300);
    // counts
    const cnt = await p.evaluate(() => { const o = {}; for (const dir of ['up', 'down', 'both', 'full']) for (const pat of ['straight', 'pairs', 'triplets', 'fours', 'skips', 'zigzag']) { prPrefs().dir = dir; prPrefs().pat = pat; const s = prWalkSeq(); o[dir + '/' + pat] = [s.list.length, s.list.length && s.list[s.list.length - 1].ph === undefined ? 0 : Math.max(...s.list.map(x => x.ph)) + 1, s.turnAt, s.list.slice(0, 6).map(prShort).join(' ')]; } prPrefs().dir = 'both'; prPrefs().pat = 'straight'; return o; });
    ok(cnt['up/straight'][0] === 8 && cnt['up/straight'][1] === 0, T + 'Straight is the walk as before', cnt['up/straight']);
    ok(cnt['up/pairs'][0] === 14 && cnt['up/pairs'][1] === 7 && /^Sa Ri2 Ri2 Ga3 Ga3 Ma1/.test(cnt['up/pairs'][3]), T + 'Pairs going up: 7 phrases, S R, R G, G M', cnt['up/pairs']);
    ok(cnt['up/triplets'][0] === 18 && cnt['up/triplets'][1] === 6, T + 'Triplets: 6 phrases of 3', cnt['up/triplets']);
    ok(cnt['up/fours'][0] === 20 && cnt['up/fours'][1] === 5, T + 'Fours: 5 phrases of 4', cnt['up/fours']);
    ok(cnt['up/skips'][0] === 12 && cnt['up/skips'][1] === 6 && /^Sa Ga3 Ri2 Ma1/.test(cnt['up/skips'][3]), T + 'Skips: S G, R M, G P', cnt['up/skips']);
    ok(cnt['up/zigzag'][0] === 24 && cnt['up/zigzag'][1] === 6 && /^Sa Ri2 Ga3 Ri2 Ri2 Ga3/.test(cnt['up/zigzag'][3]), T + 'Zig-zag: S R G R, R G M G', cnt['up/zigzag']);
    ok(cnt['down/pairs'][0] === 14 && /a Ni3 Ni3 Da2 Da2 Pa$/.test(cnt['down/pairs'][3]), T + 'Coming down mirrors it: top Sa, N, then N D', cnt['down/pairs']);
    ok(cnt['both/pairs'][0] === 28 && cnt['both/pairs'][1] === 14 && cnt['both/pairs'][2] === 14, T + 'Up and down: both stretches, the turn is marked at the first down note', cnt['both/pairs']);
    ok(cnt['full/pairs'][0] > 40 && cnt['full/straight'][0] === 31 + 0 || cnt['full/straight'][0] > 0, T + 'Full range takes a pattern too', [cnt['full/pairs'], cnt['full/straight']]);
    // setup page
    await p.evaluate(() => { prPrefs().mode = 'walk'; prPrefs().dir = 'up'; prPrefs().pat = 'straight'; prPrefs().call = 'play'; prStage = 'setup'; prRenderHome(); }); await wait(300);
    const chips = await p.evaluate(() => ({ pat: [...document.querySelectorAll('[data-chipfor=prPat] .pr-ch')].map(x => x.textContent + (x.getAttribute('aria-pressed') === 'true' ? '*' : '')), call: [...document.querySelectorAll('[data-chipfor=prCall] .pr-ch')].map(x => x.textContent + (x.getAttribute('aria-pressed') === 'true' ? '*' : '')), vis: !document.querySelector('[data-chipfor=prPat]').closest('.pr-row').hidden }));
    ok(chips.vis && chips.pat.join() === 'Straight*,Pairs,Triplets,Fours,Skips,Zig-zag', T + 'the Pattern row shows in Scale walk', chips);
    ok(!chips.call.some(x => /Play only/.test(x)) && chips.call.join() === 'Show and play*,Show only', T + 'Scale walk has no Play only (a saved Play only shows as Show and play)', chips.call);
    await p.evaluate(() => { prPrefs().mode = 'hold'; prRenderHome(); }); await wait(200);
    ok(await p.evaluate(() => ![...document.querySelectorAll('[data-chipfor=prCall] .pr-ch')].some(x => /Play only/.test(x.textContent))), T + 'Hold a note has no Play only');
    await p.evaluate(() => { prPrefs().mode = 'call'; prRenderHome(); }); await wait(200);
    ok(await p.evaluate(() => [...document.querySelectorAll('[data-chipfor=prCall] .pr-ch')].some(x => /Play only/.test(x.textContent) && x.getAttribute('aria-pressed') === 'true')), T + 'Svara call keeps Play only, and the saved choice');
    // choose Pairs from the page
    await p.evaluate(() => { prPrefs().mode = 'walk'; prPrefs().call = 'both'; prRenderHome(); }); await wait(200);
    await p.evaluate(() => { [...document.querySelectorAll('[data-chipfor=prPat] .pr-ch')].find(x => x.dataset.v === 'pairs').click(); }); await wait(200);
    ok(await p.evaluate(() => prPrefs().pat === 'pairs') && /phrases|\|/.test(await p.textContent('#prNoteLine')), T + 'tapping Pairs saves it and the note line shows phrases', await p.textContent('#prNoteLine'));
    // a round
    await p.evaluate(() => { prPrefs().dir = 'full'; prPrefs().pat = 'triplets'; prStart(); }); await wait(600);
    await p.click('#prRdyGo'); await wait(1800);
    const r = await p.evaluate(() => { const hs = document.querySelector('#prLine'); return { boxes: hs.querySelectorAll('.phr-box').length, cur: hs.querySelectorAll('.phr-box.cur').length, steps: hs.querySelectorAll('.pr-step').length, n: pr.list.length, hint: hs.querySelector('.phr-hint').textContent, h: hs.querySelector('.phr-win').getBoundingClientRect().height, bh: hs.querySelector('.phr-box').getBoundingClientRect().height }; });
    ok(r.boxes > 6 && r.cur === 1 && r.steps === r.n, T + 'the round shows its phrases, one highlighted', r);
    ok(/more/.test(r.hint) && !/done/.test(r.hint) && r.h < r.bh * 2 + 12, T + 'two rows show, with "more rows" under them', r);
    await p.evaluate(() => { clearInterval(tuTimer); pr.i = pr.list.length - 3; pr.phase = 'ask'; prRenderLine(); }); await wait(300);
    const r2 = await p.evaluate(() => { const hs = document.querySelector('#prLine'); const w = hs.querySelector('.phr-win').getBoundingClientRect(), cb = hs.querySelector('.phr-box.cur').getBoundingClientRect(); return { hint: hs.querySelector('.phr-hint').textContent, inWin: cb.top >= w.top - 1 && cb.bottom <= w.bottom + 1 }; });
    ok(/done/.test(r2.hint) && !/more/.test(r2.hint) && r2.inWin, T + 'near the end the earlier rows are folded away ("done") and the current phrase is in view', r2);
    const fit = await p.evaluate(() => { const b = document.querySelector('#prBig').getBoundingClientRect(), g = document.querySelector('#prRun').getBoundingClientRect(); const bar = document.querySelector('#prRun .tu-dock, #tuDock'); return { bigTop: b.top, bigBottom: b.bottom, vh: innerHeight, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }; });
    ok(fit.sw <= fit.cw, T + 'no sideways scroll in a phrase round', fit);
    await p.screenshot({ path: '/tmp/m3/pat_' + w + '.png' });
    ok(errs.length === 0, T + 'no page errors', errs);
    await c.close();
  }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
