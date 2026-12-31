// The Repeat button on the lesson practice page (violin board on) sits under the status line, never over it or the beat dots.
// NODE_PATH=$(npm root -g) node tests/repeat_overlap_test.js 8765 [dir]
const { chromium } = require('playwright'); const PORT = process.argv[2] || 8765, out = process.argv[3] || '/tmp/srl_rep'; require('fs').mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m, x) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : '  ' + JSON.stringify(x))); };
(async () => {
  const b = await chromium.launch();
  for (const [W, theme] of [[320, 'light'], [360, 'light'], [390, 'dark'], [430, 'light']]) {
    const N = W + ' ' + theme + ': ';
    const c = await b.newContext({ viewport: { width: W, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }), p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_whats_seen', '2099'); localStorage.setItem('srl_inst_no', '1'); });
    await p.goto('http://localhost:' + PORT + '/index.html'); await p.waitForTimeout(2000); await p.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
    await p.evaluate(() => { go('abhyasa'); const x = abFindAll().find(q => /Advanced alankara 35/i.test(q.name)) || abFindAll().find(q => q.t === 'alankara'); abPrefs().loop = 2; abOpenLesson(x.t, x.n); abOpenPractice(); });
    await p.waitForTimeout(600);
    await p.evaluate(() => { if (tuMode !== 'violin') tuSetMode('violin'); document.querySelector('#abVbBtn').click(); }); await p.waitForTimeout(1200);
    await p.evaluate(() => document.querySelector('#abPlay').click()); await p.waitForTimeout(2500);
    const g = await p.evaluate(() => { const r = s => { const e = document.querySelector(s); if (!e || e.hidden || !e.offsetParent) return null; const q = e.getBoundingClientRect(); return { t: Math.round(q.top), b: Math.round(q.bottom), l: Math.round(q.left), r: Math.round(q.right) }; };
      return { rep: r('#abRepBtn'), sub: r('#abPinSub'), dots: r('#abDots'), beat: r('#abPinBeat'), pin: r('.ab-pin'), vb: document.body.classList.contains('ab-vbon') }; });
    ok(g.vb && g.rep, N + 'violin board on and the Repeat button is shown', g);
    if (g.rep) {
      const hit = (a, z) => z && a.l < z.r && a.r > z.l && a.t < z.b && a.b > z.t;
      ok(!hit(g.rep, g.sub) && !hit(g.rep, g.dots) && !hit(g.rep, g.beat), N + 'Repeat does not overlap the status line, the dots or the beat line', g);
      ok(g.rep.b <= g.pin.b + 1 && g.rep.t >= g.pin.t, N + 'Repeat is inside the card', g);
    }
    await p.screenshot({ path: out + '/rep_' + theme + '_' + W + '.png' });
    ok(!errs.length, N + 'no page errors', errs); await c.close();
  }
  await b.close(); console.log('pass ' + pass + ' fail ' + fail); process.exit(fail ? 1 : 0);
})();
