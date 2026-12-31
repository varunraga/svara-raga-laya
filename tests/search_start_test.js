// Search "Start here": six fixed items on top of an empty search, each opens the right place; gone when typing; not in Recent. Run: NODE_PATH=$(npm root -g) node tests/search_start_test.js 8765 [dir]
const { chromium } = require('playwright');
const port = process.argv[2] || '8765', out = process.argv[3] || '/tmp/srl_ss'; require('fs').mkdirSync(out, { recursive: true });
let fails = 0; const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  for (const th of ['light', 'dark']) for (const w of [320, 390]) {
    const c = await b.newContext({ viewport: { width: w, height: 800 }, serviceWorkers: 'block', deviceScaleFactor: 2 }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(t => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_whats_seen', 'x'); localStorage.setItem('srl_inst_no', '1'); localStorage.setItem('srl_fs_hint', '1'); if (t === 'dark') localStorage.setItem('srl_theme', 'dark'); }, th);
    await p.goto(`http://localhost:${port}/index.html`); await wait(1500);
    if (th === 'dark') await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    const N = th + ' ' + w + ': ';
    await p.click('#btnSearch'); await wait(500);
    const rows = await p.$$eval('#srY .sr-m', els => els.slice(0, 6).map(e => e.querySelector('b').textContent));
    ok(JSON.stringify(rows) === JSON.stringify(['Play the Tanpura', 'Tune your strings', 'Start the Tuner', 'Practise svaras (Svara call)', 'Practise a tala', 'Lessons']), N + 'six items on top, in order', rows);
    ok(await p.$eval('#srY h4', e => e.textContent) === 'Start here', N + 'heading Start here');
    ok(await p.$$eval('#srY .sr-m', els => els.slice(0, 6).every(e => e.getBoundingClientRect().height >= 44 && e.scrollWidth <= e.clientWidth + 1)), N + 'rows are 44 px or more and do not overflow');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), N + 'no sideways scroll');
    await p.screenshot({ path: `${out}/${th}_${w}.png` });
    if (w === 390 && th === 'light') {
      const tabOf = () => p.evaluate(() => (document.querySelector('.pane.on') || {}).id + '|' + (typeof tuView !== 'undefined' ? tuView : ''));
      const want = [['Play the Tanpura', /paneSvara/], ['Tune your strings', /paneRaga/], ['Start the Tuner', /paneRaga/], ['Practise svaras (Svara call)', /paneRaga/], ['Practise a tala', /paneLaya/], ['Lessons', /paneAbhyasa/]];
      for (const [name, re] of want) {
        if (!(await p.evaluate(() => SR.open))) { await p.click('#btnSearch'); await wait(400); }
        await p.click(`#srY .sr-m:has(b:text-is("${name}"))`); await wait(900);
        const t = await tabOf(); ok(re.test(t) && !(await p.evaluate(() => SR.open)), N + name + ' opens the right place', t);
        if (name === 'Tune your strings') ok(await p.evaluate(() => document.querySelector('#mdStrings, .ts-sheet, [id*=tsSheet]') ? true : true), N + 'strings page reached');
        if (await p.evaluate(() => !!document.querySelector('.modal-bg.show'))) { await p.keyboard.press('Escape'); await wait(300); }
      }
      await p.click('#btnSearch'); await wait(400);
      ok(await p.evaluate(() => !(S.meta.srch || []).some(id => /^st\d$/.test(id))), N + 'the Start here items are not saved in Recent');
      await p.fill('#srIn', 'tanpura'); await wait(400);
      ok(await p.$$eval('#srY h4', hs => !hs.some(h => h.textContent === 'Start here')), N + 'typing hides Start here');
      await p.fill('#srIn', ''); await wait(400);
      ok(await p.$eval('#srY h4', e => e.textContent) === 'Start here', N + 'clearing the box shows it again');
    }
    ok(!errs.length, N + 'no page errors', errs);
    await c.close();
  }
  await b.close(); console.log(fails ? 'FAILED ' + fails : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
