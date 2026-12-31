// Santatam Pahimam (6th Nottuswaram) and Ninne Kori in Vasantha (4th Varnam, after Evari Bodhana).  NODE_PATH=$(npm root -g) node tests/new_lessons_test.js 8765 [dir]
const { chromium } = require('playwright'); const PORT = process.argv[2] || 8765, out = process.argv[3] || '/tmp/srl_nl'; require('fs').mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m, x) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : '  ' + JSON.stringify(x))); };
(async () => {
  const b = await chromium.launch();
  for (const [W, theme] of [[320, 'light'], [390, 'dark']]) {
    const N = W + ' ' + theme + ': ';
    const c = await b.newContext({ viewport: { width: W, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }), p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_whats_seen', '2099'); localStorage.setItem('srl_inst_no', '1'); });
    await p.goto('http://localhost:' + PORT + '/index.html'); await p.waitForTimeout(2000); await p.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
    const info = await p.evaluate(() => { const o = {}; o.vn = abFindAll().filter(x => x.t === 'varnam').map(x => x.n + ':' + x.name); o.nt = abFindAll().filter(x => x.t === 'nottu').map(x => x.n + ':' + x.name);
      o.cv = abCompOf('varnam', 4); o.cn = abCompOf('nottu', 6);
      const pv = AB_PIECES.varnam[3], pn = AB_PIECES.nottu[5]; o.pv = [pv.id, pv.raga, pv.rid, pv.tala, pv.cells]; o.pn = [pn.id, pn.raga, pn.tala, pn.cells];
      const lines = t => t.split('\n').filter(l => /\|\|$/.test(l.trim())); const cnt = l => l.replace(/\|\|$/, '').split(/\s+/).filter(x => x && x !== '|').length;
      o.vl = lines(pv.text).map(cnt); o.nl = lines(pn.text).map(cnt); o.rp = AB_PIECES.nottu.filter(x => x.tala === 'rupaka').map(x => { const L = lines(x.text); return { id: x.id, cells: x.cells, n: L.length, bad: L.filter(l => cnt(l) !== 6 || l.trim().replace(/\|\|$/, '').split('|').length !== 2 || l.replace(/\|\|$/, '').split('|')[0].trim().split(/\s+/).length !== 2).length }; }); o.rg = !!tuAllRagas().find(r => r.id === pv.rid); return o; });
    if (theme === 'light') {
      ok(JSON.stringify(info.vn) === JSON.stringify(['1:Ninnu Kori', '2:Jalajaksha', '3:Evari Bodhana', '4:Ninne Kori', '5:Sami Ninne Kori', '6:Vanajakshiro']), 'varnam order: the new one is 4th, after Evari Bodhana', info.vn);
      ok(info.nt.length === 6 && info.nt[5] === '6:Santatam Pahimam', 'Santatam Pahimam is the 6th and last Nottuswaram', info.nt);
      ok(info.cv === 'Tachur Singaracharyulu' && info.cn === 'Sri Muttuswami Dikshitar', 'composers', [info.cv, info.cn]);
      ok(info.pv[1] === 'Vasantha' && info.pv[3] === 'adi2' && info.rg, 'Vasantha is a raga of the app', info.pv);
      ok(info.vl.length === 20 && info.vl.every(n => n === 32), 'Vasantha: 15 notation lines and 5 lyric lines, each 32 cells (2 avartanas of 16)', info.vl);
      ok(info.nl.length === 40 && info.nl.every(n => n === 6), 'Santatam: 20 notation lines and 20 lyric lines, each one avartana of 6 cells', info.nl);
      ok(info.rp.every(r => r.cells === undefined && r.n > 0 && r.bad === 0), 'all Rupaka Nottuswarams: one avartana per line, 2 + 4 like Lambodara', info.rp);
    }
    for (const [t, n, nm] of [['nottu', 6, 'Santatam Pahimam'], ['varnam', 4, 'Ninne Kori']]) {
      await p.evaluate(([t, n]) => { go('abhyasa'); abOpenLesson(t, n); }, [t, n]); await p.waitForTimeout(900);
      const g = await p.evaluate(() => ({ h: (document.querySelector('.ab-lhead, #abTitle, .ab-title') || {}).textContent, comp: (document.querySelector('.ab-comp') || {}).textContent, sw: document.documentElement.scrollWidth, iw: innerWidth, cells: document.querySelectorAll('#abNotes .ab-n, .ab-nr .ab-n').length }));
      ok(g.sw <= g.iw && !!g.comp, N + nm + ' opens, shows the composer and does not scroll sideways', g);
      await p.screenshot({ path: `${out}/${t}_${theme}_${W}.png` });
    }
    ok(!errs.length, N + 'no page errors', errs); await c.close();
  }
  await b.close(); console.log('pass ' + pass + ' fail ' + fail); process.exit(fail ? 1 : 0);
})();
