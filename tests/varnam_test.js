const { chromium } = require('playwright');
const port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) bad++; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const w of [360, 393]) {
    const c = await b.newContext({ viewport: { width: w, height: 740 }, hasTouch: true }); const p = await c.newPage();
    p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); });
    await p.goto('http://localhost:' + port + '/index.html'); await p.waitForTimeout(400);
    await p.click('.tab[data-tab="abhyasa"]'); await p.waitForTimeout(300);
    const r = await p.evaluate(() => {
      const out = []; for (let n = 1; n <= 5; n++) {
        abOpenLesson('varnam', n); const P = abPrefs(), B0 = abBuild(), res = { n, lines: B0.lines, per: B0.per, tala: B0.beats.length, seq: B0.seq.length, sah: B0.sah.length, bad: [] };
        P.vpart = 'both'; P.mode = 'turn';
        for (const sp of ['1', '2', '3', 'tri']) for (const part of ['p', 'u', 'both']) {
          P.vsp = sp; P.vpart = part; const B = abBuild(), parts = abVParts(B), pl = abPlan(B, 'turn', { parts, vtri: sp === 'tri', ps: B.ps, bpm: 100, loops: 1 });
          const cyc = pl.beats.length / 16, evenParts = parts.every(x => (x.l1 - x.l0 + 1) % 2 === 0);   // 2nd speed is 4 svaras a beat: an odd number of lines ends half a cycle in
          if (Math.abs(cyc - Math.round(cyc)) > 1e-9 && ((sp === '1' || sp === '3') || evenParts)) res.bad.push(sp + '/' + part + ': ' + cyc + ' cycles');
          if (Math.abs(pl.end - pl.beats.length * 0.6) > 0.7) res.bad.push(sp + '/' + part + ' end ' + pl.end);
        }
        P.vsp = 'tri'; P.vpart = 'both'; const B = abBuild(), parts = abVParts(B); res.parts = parts.map(x => x.name + ':' + (x.l1 - x.l0 + 1));
        res.tishra = parts.map(x => { const t = abVTishra((x.l1 - x.l0 + 1) * 32, x.m ? (x.m.l1 - x.m.l0 + 1) * 32 : 0, false, 16); return t.w + 'x' + (t.k ? '+' + t.k : ''); });
        const pl3 = abPlan(B, 'turn', { parts, vtri: true, ps: B.ps, bpm: 100, loops: 3 });
        res.order = pl3.ev.filter((e, i, a) => i === 0 || e.pt !== a[i - 1].pt || e.round !== a[i - 1].round).map(e => e.pt + '.' + e.round).join(' ');
        P.vsp = '1'; out.push(res);
      } return out; });
    for (const x of r) {
      ok(x.lines === x.seq / 32 && x.per === 32 && x.tala === 16 && x.sah === x.seq, w + ' varnam ' + x.n + ': 32 svaras to a line, Adi 2 kalai, words line up', x);
      ok(x.parts.length === 2 && !x.bad.length, w + ' varnam ' + x.n + ': every speed, part and Trikalam ends on a whole tala cycle (Tishra rounds ' + x.tishra + ')', x.bad);
      ok(x.order === '0.0 0.1 0.2 1.0 1.1 1.2', w + ' varnam ' + x.n + ': Repeat 3 plays Poorvanga 3 times, then Uttaranga 3 times', x.order);
    }
    ok(r[1].tishra[0] === '1x', w + ': Ninnu Kori Poorvanga needs one Tishra round');
    ok(r[4].tishra[0] === '1x+1' && r[0].tishra[1] === '1x+1', w + ': where Tishra falls short only the last section is sung once more', [r[4].tishra, r[0].tishra]);
    await p.evaluate(() => { abOpenLesson('varnam', 2); abPrefs().vsp = '1'; abPrefs().vpart = 'p'; abOpenPractice(); }); await p.waitForTimeout(400);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#abNotes .ab-bxs')].length === 12), w + ': 12 lines on the practice page, no sideways scroll');
    ok(await p.evaluate(() => [...document.querySelectorAll('#abNotes .ab-s')].length === 12 * 32), w + ': 384 svaras shown, once, as written');
    await p.evaluate(() => { abExitPractice(); abSyncRunUI(); abPrefs().vsp = '3'; abRenderLesson(); });
    ok(await p.evaluate(() => [...document.querySelectorAll('#abMode button')].map(x => x.textContent).join() === 'Listen and Play along'), w + ': in Tishra only Listen and Play along', await p.evaluate(() => [...document.querySelectorAll('#abMode button')].map(x => x.textContent).join()));
    await c.close();
  }
  ok(!errs.length, 'no page errors ' + errs.join(';')); await b.close(); process.exit(bad ? 1 : 0);
})();
