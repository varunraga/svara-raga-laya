// Kattai help, Studio/Synth line, microphone-refused card, Violin board label and arrow tap areas, IN TUNE colour. Run: node tests/audit_fixes_test.js 8765
const { chromium } = require('playwright');
const port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  ' + JSON.stringify(x))); if (!c) bad++; };
(async () => {
  const b = await chromium.launch();
  for (const [w, h, th] of [[390, 844, 'light'], [360, 740, 'dark'], [320, 568, 'light']]) {
    const T = w + 'x' + h + ' ' + th + ': ', c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true }), p = await c.newPage(), errs = [], wait = ms => p.waitForTimeout(ms);
    p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_whats_seen', '2026-12-31a'); });
    await p.goto('http://localhost:' + port + '/index.html'); await wait(500);
    if (th === 'dark') await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
    // kattai
    ok(!(await p.isVisible('#tpKcard')) && await p.isVisible('#tpKq'), T + 'the kattai button shows, the card is closed');
    await p.click('#tpKq'); await wait(150);
    const k = await p.evaluate(() => ({ t: $('#tpKcard').textContent, ex: $('#tpKq').getAttribute('aria-expanded'), sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    ok(await p.isVisible('#tpKcard') && /1 to 7/.test(k.t) && /C# is 1\u00bd kattai/.test(k.t) && k.ex === 'true' && k.sw <= k.cw, T + 'tapping it opens the explanation', k);
    await p.click('#tpKq'); await wait(100); ok(!(await p.isVisible('#tpKcard')), T + 'tapping again closes it');
    // studio / synth line
    const note = await p.evaluate(() => $('#tpSrcNote').textContent);
    ok(/^Studio: a recorded tanpura/.test(note) && /Synth: a generated sound/.test(note), T + 'the Studio and Synth line says what each is', note);
    // mic refused
    await p.evaluate(() => { go('raga'); window.__gum = 0; navigator.mediaDevices.getUserMedia = () => { window.__gum++; return Promise.reject(new DOMException('no', 'NotAllowedError')); }; tfOpen('gauge'); tuReadyDone = true; tuReadySync(); }); await wait(300);
    await p.evaluate(() => tuStart()); await wait(500);
    ok(await p.isVisible('#micCard') && /microphone is off/i.test(await p.textContent('#micCard')), T + 'a refused microphone shows the card');
    await wait(3200); ok(await p.isVisible('#micCard'), T + 'the card stays (a toast would be gone)');
    await p.click('#micCardGo'); await wait(500);
    ok(await p.evaluate(() => window.__gum) === 2 && await p.isVisible('#micCard'), T + 'Try again asks for the microphone again', await p.evaluate(() => window.__gum));
    await p.click('#micCardX'); await wait(150); ok(!(await p.isVisible('#micCard')), T + 'Close removes the card');
    await p.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('busy', 'NotReadableError')); tuStart(); }); await wait(400);
    ok(!(await p.isVisible('#micCard')), T + 'other microphone errors still use the short message');
    // IN TUNE colour (light)
    if (th === 'light') { const col = await p.evaluate(() => { const t = $('#tuZlOk'); t.classList.add('on'); const s = getComputedStyle(t); return s.fill + ' ' + s.fontWeight; }); ok(/rgb\(31, 106, 53\)/.test(col), T + 'IN TUNE is the deeper green', col); }
    // violin board
    await p.evaluate(() => { tuMode = 'violin'; tfOpen('board'); tuReadyDone = true; tuReadySync(); tuRender(); }); await wait(900);
    const v = await p.evaluate(() => { const svg = [...document.querySelectorAll('svg')].find(s => s.querySelector('g[role=button]')); const gs = [...svg.querySelectorAll('g[role=button]')]; const lab = [...svg.querySelectorAll('text')].filter(t => /octave (lower|higher)/.test(t.textContent)).map(t => +t.getAttribute('font-size')); const ys = gs.map(g => { const cs = [...g.querySelectorAll('circle')].map(x => +x.getAttribute('r')); return { y: +g.querySelector('circle').getAttribute('cy'), r: Math.max(...cs) }; }); return { lab, ys }; });
    ok(v.lab.length > 0 && v.lab.every(f => f >= 12.5), T + 'the octave label is at least 12.5', v);
    ok(v.ys.length === 2 && v.ys.every(a => a.r >= 22) && v.ys[1].y - v.ys[0].y >= 44, T + 'both arrows have a 44 px tap area that do not overlap', v);
    const hit = await p.evaluate(() => { const g = document.querySelector('svg g[role=button]'); const r = g.querySelector('circle').getBoundingClientRect(); return r.width; });
    ok(hit >= 30, T + 'the tap circle is real size on screen', hit);
    ok(errs.length === 0, T + 'no page errors', errs);
    await c.close();
  }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
