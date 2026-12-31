// Points found on an iPhone (31 Dec 2026): opening pictures, the app's own back swipe, Stop on one row, Synth label, Repeat under the dots,
// the Violin/Voice chip, the tour before the Start card, the microphone off on Back, skip without sound, and the app's own note not taken for yours.
// NODE_PATH=$(npm root -g) node tests/iphone_points_test.js 8765 [dir]
const { chromium, devices } = require('playwright'); const PORT = process.argv[2] || 8765, out = process.argv[3] || '/tmp/srl_ip'; require('fs').mkdirSync(out, { recursive: true });
const fs = require('fs'), path = require('path'); let pass = 0, fail = 0; const ok = (c, m, x) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : '  ' + JSON.stringify(x))); };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const open = async (dev, extra, q) => { const c = await b.newContext({ ...dev, permissions: ['microphone'], serviceWorkers: 'block' }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_whats_seen', '2099'); localStorage.setItem('srl_inst_no', '1'); }); if (extra) await p.addInitScript(extra);
    await p.goto('http://localhost:' + PORT + '/index.html' + (q || '')); await p.waitForTimeout(1500); return p; };
  const SA = () => Object.defineProperty(navigator, 'standalone', { value: true });
  // --- opening pictures
  const h = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8'), L = [...h.matchAll(/device-width:(\d+)px\) and \(device-height:(\d+)px\) and \(-webkit-device-pixel-ratio:(\d)\)[^>]*href="([^"]+)"/g)];
  const bad = L.filter(m => { const f = path.join(__dirname, '..', m[4]); if (!fs.existsSync(f)) return true; const x = fs.readFileSync(f); return x.readUInt32BE(16) !== m[1] * m[3] || x.readUInt32BE(20) !== m[2] * m[3]; });
  ok(L.length >= 20 && !bad.length, 'every opening picture exists at exactly the size of its screen', bad.map(m => m[4])); ok(['390', '430', '393', '402', '440'].every(w => L.some(m => m[1] === w)), 'recent iPhones are covered (13 Pro 390, 16 Plus 430)');
  // --- the app's own back swipe on the Home Screen of an iPhone
  let p = await open(devices['iPhone 13 Pro'], SA); const cd = await p.context().newCDPSession(p), T = (type, x, y) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const edge = async (to, shot) => { await T('touchStart', 6, 400); for (let i = 1; i <= 8; i++) { await T('touchMove', 6 + (to - 6) * i / 8, 402); await p.waitForTimeout(12); } if (shot) await p.screenshot({ path: out + '/edge.png' }); await T('touchEnd'); await p.waitForTimeout(500); };
  await p.tap('.tab[data-tab="raga"]'); await p.evaluate(() => { tuSetView('practice', true); prPrefs().mode = 'call'; prStage = 'setup'; prRenderHome(); prStart(); }); await p.waitForTimeout(500);
  ok(await p.evaluate(() => NAV_OWN && history.length <= 2 && !(history.state && history.state.srl > 0)), 'Home Screen app: no steps are kept, so iPhone has no old picture to slide in', await p.evaluate(() => [NAV_OWN, history.length, history.state]));
  await edge(30); ok(await p.evaluate(() => !$('#prRun').hidden), 'a short edge swipe does nothing');
  await edge(150, true); ok(await p.evaluate(() => $('#prRun').hidden && prStage === 'setup' && prPrefs().mode === 'call'), 'edge swipe in a round goes straight to its own settings');
  await edge(150); ok(await p.evaluate(() => prStage === 'pick' && tuView === 'practice'), 'again: the list of practices'); await edge(150); ok(await p.evaluate(() => $('.pane.on').dataset.pane === 'svara'), 'again: the tab to the left');
  ok(!p.errs.length, 'no page errors (back swipe)', p.errs); await p.context().close();
  p = await open(devices['Pixel 7']); ok(await p.evaluate(() => !NAV_OWN && !document.querySelector('#navSwipe')), 'Android keeps its own Back'); 
  // --- microphone off on Back, chip, tour order
  await p.evaluate(() => { go('raga'); tuSetView('tuner', true); tfOpen('gauge'); }); await p.evaluate(() => tuStart()); await p.waitForTimeout(400); ok(await p.evaluate(() => tuOn && micTracksOpen === 1), '(the Tuner listens)');
  await p.click('#tfBack'); await p.waitForTimeout(200); ok(await p.evaluate(() => !tuOn && micTracksOpen === 0), 'Back from the Gauge turns the microphone off');
  await p.evaluate(() => tfOpen('gauge')); await p.waitForTimeout(200); ok(await p.evaluate(() => !$('#tuReady').hidden), 'and the Start card is there the next time'); await p.evaluate(() => tfClose());
  await p.evaluate(() => { tuSetView('practice', true); prPrefs().mode = 'dict'; prStage = 'setup'; prRenderHome(); instChipSync(); tuSetView('tuner', true); tfOpen('gauge'); }); ok(await p.evaluate(() => { const e = $('#tfHead .pm-inst'); return !e.hidden && e.getBoundingClientRect().width > 10; }), 'the Violin / Voice chip shows in the Tuner after an ear training page'); await p.evaluate(() => tfClose());
  await p.evaluate(() => { prPrefs().mode = 'call'; prPrefs().call = 'both'; tuSetView('practice', true); prStage = 'setup'; prRenderHome(); prStart(); }); await p.click('#prRdyGo'); await p.waitForTimeout(700); ok(await p.evaluate(() => tuOn), '(the round listens)');
  // --- skip
  await p.evaluate(() => { window.N = 0; const f = tuNoteTo; tuNoteTo = function () { window.N++; return f.apply(this, arguments); }; }); await p.waitForTimeout(100);
  for (const [call, ask] of [['both', 'Skipped'], ['show', 'Skipped'], ['play', 'Skipped. It was']]) { const r = await p.evaluate(c => { prPrefs().call = c; window.N = 0; const i = pr.i; prSkip(); return { i, a: $('#prAsk').textContent, n: window.N, m: $('#prMsg').textContent }; }, call); ok(r.a === ask && r.n === 0 && !/Listen/.test(r.m), 'Skip, ' + call + ': "' + ask + '", nothing is played', r); await p.waitForTimeout(call === 'play' ? 1500 : 900); ok(await p.evaluate(i => pr.i === i + 1 && pr.phase === 'ask', r.i), 'Skip, ' + call + ': the next svara comes'); }
  await p.evaluate(() => prLeaveRound()); await p.waitForTimeout(150); ok(await p.evaluate(() => !tuOn && micTracksOpen === 0), 'leaving a round turns the microphone off');
  ok(!p.errs.length, 'no page errors (Tuner, Sadhana)', p.errs); await p.context().close();
  p = await open(devices['Pixel 7'], null, '?tutour=1'); const seen = await p.evaluate(async () => { go('raga'); tuSetView('tuner', true); let card = 0, tour = 0; tfOpen('gauge'); for (let i = 0; i < 70; i++) { if (!$('#tuReady').hidden && !tour) card++; if (!$('#tuTour').hidden) tour++; await new Promise(r => requestAnimationFrame(r)); } return { card, tour }; }); ok(seen.card === 0 && seen.tour > 0, 'first time: the tour comes, with no flash of the Start card before it', seen);
  await p.click('#ttSkip'); await p.waitForTimeout(200); ok(await p.evaluate(() => !$('#tuReady').hidden), 'the Start card comes after the tour'); await p.context().close();
  // --- the lesson bar, Repeat, Synth: also with much wider letters
  for (const [W, font] of [[390, ''], [390, 'Verdana, "DejaVu Sans"'], [430, 'Verdana, "DejaVu Sans"'], [360, ''], [320, '']]) {
    p = await open({ viewport: { width: W, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); const N = W + (font ? ' wide letters' : '') + ': '; if (font) await p.addStyleTag({ content: `:root{--font:${font}!important}` });
    for (const vb of [false, true]) {
      await p.evaluate(async vb => { go('abhyasa'); abOpenLesson('varnam', 1); abPrefs().mode = 'listen'; abOpenPractice(); if (vb !== document.body.classList.contains('ab-vbon')) $('#abVbBtn').click(); await abPlay(0, 1); }, vb); await p.waitForTimeout(1500);
      const g = await p.evaluate(() => { const r = q => $(q).getBoundingClientRect(), B = r('#abBar'), ids = ['#abTpBtn', '#abVbBtn', '#abPlay', '#abStop'].map(r), d = r('#abDots'), s = r('#abPinSub'), k = r('#abRepBtn'), pin = r('#abPin'), hand = r('.ab-hand'); const mid = ids.map(x => x.top + x.height / 2);
        return { one: Math.max(...mid) - Math.min(...mid) < 4, inside: ids.every(x => x.left >= B.left && x.right <= B.right - 3), apart: ids.slice(1).every((x, i) => x.left >= ids[i].right), gap: k.top - Math.max(d.bottom, s.top > d.bottom ? 0 : s.bottom), sub: s.width, below: pin.bottom - Math.max(k.bottom, hand.bottom), bar: Math.round(B.height), sw: document.documentElement.scrollWidth }; });
      ok(g.one && g.inside && g.apart && g.sw <= W, N + (vb ? 'violin board: ' : '') + 'Tanpura, Violin, Pause and Stop share one row', g); ok(g.gap >= 3 && g.gap <= 14 && g.below < 26 && g.sub > 45, N + (vb ? 'violin board: ' : '') + 'Repeat sits right under the dots, no empty strip', g);
      await p.screenshot({ path: `${out}/bar_${W}${font ? 'w' : ''}${vb ? '_vb' : ''}.png` }); await p.evaluate(() => abPause());
    }
    await p.evaluate(() => { abExitPractice(); go('raga'); tuSetView('practice', true); prPrefs().mode = 'dict'; prStage = 'setup'; prRenderHome(); }); await p.waitForTimeout(300);
    const sy = await p.evaluate(() => { const e = document.querySelector('[data-snd="pianosyn"]'), r = document.createRange(); r.selectNodeContents(e); const a = r.getBoundingClientRect(), b = e.getBoundingClientRect(); return { t: e.textContent.trim(), in: a.left >= b.left && a.right <= b.right, w: b.width }; }); ok(sy.t === 'Synth' && sy.in && sy.w > 0, N + 'Synth fits in its button', sy);
    if (W === 390) { await p.evaluate(() => { go('svara'); srGo.set('#micSet'); }); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/mic_${font ? 'w' : 'n'}.png` }); } ok(!p.errs.length, N + 'no page errors', p.errs); await p.context().close();
  }
  await b.close(); console.log('pass ' + pass + ' fail ' + fail); process.exit(fail ? 1 : 0);
})();
