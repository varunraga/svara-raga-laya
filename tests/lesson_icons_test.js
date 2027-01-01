// The lesson-type and Sadhana icons: pictures used as masks so they take the theme colours; files exist and are in the offline list.
// Run: python3 -m http.server 8765 &  then  NODE_PATH=$(npm root -g) node tests/lesson_icons_test.js 8765
const { chromium } = require('playwright'); const fs = require('fs');
const port = process.argv[2] || '8765'; let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
(async () => {
  const keys = ['sing','call','sarali','jhanti','dhatu','mandra','tara','geetham','swarajathi','nottu','varnam','alankara'];
  const sw = fs.readFileSync(__dirname + '/../sw.js', 'utf8');
  const ver = k => /^(mandra|tara|geetham)$/.test(k) ? 1 : 2;   // the others were drawn again with thicker lines
  for (const k of keys) { ok(fs.existsSync(__dirname + '/../img/ic-' + k + '-v' + ver(k) + '.webp') && fs.statSync(__dirname + '/../img/ic-' + k + '-v' + ver(k) + '.webp').size < 6000, k + ': small file exists'); ok(sw.includes('"img/ic-' + k + '-v' + ver(k) + '.webp"'), k + ': in the offline list'); }
  const b = await chromium.launch(); const errs = [];
  for (const [th, lt] of [['light', ''], ['light', 'plum'], ['dark', '']]) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_fs_hint', '1'); });
    await p.goto('http://localhost:' + port + '/index.html'); await p.waitForTimeout(500);
    await p.evaluate(([th, lt]) => { document.documentElement.dataset.theme = th; if (lt) document.documentElement.dataset.lt = lt; }, [th, lt]);
    await p.click('.tab[data-tab="abhyasa"]'); await p.waitForTimeout(400);
    const r = await p.evaluate(() => { const ic = [...document.querySelectorAll('#abHome .ab-th .pr-ic .ic-mk')]; const svg = [...document.querySelectorAll('#abHome .ab-th .pr-ic svg')].length;
      return { n: ic.length, svg, colour: ic.every(e => getComputedStyle(e).backgroundColor === getComputedStyle(e.parentElement).color), masked: ic.every(e => (getComputedStyle(e).maskImage || getComputedStyle(e).webkitMaskImage).includes('ic-')) }; });
    ok(r.n === 10, th + ' ' + lt + ': ten lesson types use the new icons', r); ok(r.svg === 1, 'Daily routine keeps its line icon', r.svg);
    ok(r.colour && r.masked, th + ' ' + lt + ': icons follow the circle colour and are masked');
    await p.click('.tab[data-tab="raga"]'); await p.waitForTimeout(300); await p.click('#tuViewSeg button:nth-child(2)'); await p.waitForTimeout(300);
    ok(await p.$$eval('.pr-mode[data-pmode="call"] .ic-mk, .pr-mode[data-pmode="sing"] .ic-mk', n => n.length) === 2, 'Svara call and Sing the phrase use the new icons');
    await p.click('.pr-mode[data-pmode="sing"]'); await p.waitForTimeout(300);
    ok(await p.$$eval('#prHeadIc .ic-mk', n => n.length) === 1, 'the Sing the phrase page heading uses it too');
    if (!lt && th === 'light') { await p.click('#btnSearch'); await p.fill('#srIn', 'sarali'); await p.waitForTimeout(500);
      ok(await p.$$eval('#srY .sr .si .ic-mk', n => n.length) >= 2, 'search results for Sarali show the Sarali icon'); }
    await c.close();
  }
  ok(errs.length === 0, 'no page errors', errs); await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
