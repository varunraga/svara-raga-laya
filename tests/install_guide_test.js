// Install guide: tour slide, Guide row and page, "already installed", Settings card position. Run: node tests/install_guide_test.js 8765
const { chromium, devices } = require('playwright');
const port = process.argv[2] || '8765', URL = 'http://localhost:' + port + '/index.html', out = '/tmp/srl_instguide'; require('fs').mkdirSync(out, { recursive: true });
let bad = 0; const ok = (v, m, x) => { if (!v) { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } else console.log('PASS', m); };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
async function open(b, kind, opt = {}) {
  const base = kind === 'ios' ? { ...devices['Pixel 7'], userAgent: IPHONE_UA } : { ...devices['Pixel 7'] };
  const c = await b.newContext(base); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(o => {
    try { localStorage.setItem('srl_whats_seen', '2026-12-23a'); if (!o.tour) localStorage.setItem('srl_tour_seen', '1'); if (o.done) localStorage.setItem('srl_inst_done', '1'); } catch (e) {}
    if (o.standalone) { const mm = window.matchMedia.bind(window); window.matchMedia = q => /standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q); }
  }, opt);
  await p.goto(URL + (opt.tour ? '?tour=1' : '')); await p.waitForTimeout(900); return { c, p, errs };
}
const homeRows = p => p.evaluate(() => [...document.querySelectorAll('#gdBody .gd-row b')].map(x => x.textContent));
(async () => {
  const b = await chromium.launch();
  for (const kind of ['ios', 'android']) {
    // tour
    let { c, p, errs } = await open(b, kind, { tour: true });
    await p.waitForSelector('#tour.show');
    await p.click('#wlGo'); await p.waitForTimeout(800); await p.evaluate(() => spGo(SPOT.length - 1, 1)); await p.waitForTimeout(800);
    ok(await p.textContent('#spNext') === 'Next', kind + ': the install card comes after the last step'); await p.click('#spNext'); await p.waitForTimeout(200);
    const h = await p.textContent('#trH'), t = await p.textContent('#trP');
    ok(/home screen/i.test(h), kind + ': last slide heading', h);
    ok(kind === 'ios' ? /Share/.test(t) : /Install app/.test(t), kind + ': text matches the phone', t);
    ok(await p.evaluate(() => { const i = document.getElementById('trPic'); return i.naturalWidth > 0; }), kind + ': slide picture loads');
    await p.screenshot({ path: out + '/' + kind + '-tour.png' });
    ok(await p.textContent('#trNext') === 'Start', 'last button says Start');
    await p.click('#trNext');
    // guide row + page
    await p.evaluate(() => gdOpen()); await p.waitForTimeout(300);
    let rows = await homeRows(p);
    ok(rows[0] === 'Install on your phone', kind + ': Guide row first in More', rows);
    await p.screenshot({ path: out + '/' + kind + '-guidehome.png' });
    await p.click('#gdBody .gd-row[data-sec="install"]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.querySelectorAll('#gdInst li').length) === (kind === 'ios' ? 6 : 4), kind + ': all its steps');
    const first = await p.textContent('#gdInst li');
    ok(kind === 'ios' ? /Safari/.test(first) : /Chrome/.test(first), kind + ': its own tab opens first', first);
    await p.click('#gdInst [data-inst="' + (kind === 'ios' ? 'android' : 'ios') + '"]');
    ok(await p.evaluate(() => /menu|Chrome|Safari/.test(document.querySelector('#gdInst li').textContent)), 'other tab switches');
    ok(await p.evaluate(() => { const i = document.querySelector('#gdInst img'); return i.naturalWidth > 0; }), 'page picture loads');
    await p.screenshot({ path: out + '/' + kind + '-guidepage.png' });
    // prev/next neighbours
    ok(await p.evaluate(() => /Abhyasa/.test(document.querySelector('.gd-pn').textContent)), 'Previous is Abhyasa');
    // Settings card on top
    await p.click('#gdBack'); await p.click('#gdClose');
    await p.click('#btnSettings'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.querySelector('#mdSettings .set-card') === document.getElementById('instCard')), kind + ': Install card is the first Settings card');
    await p.click('#mdSettings [data-close]');
    // already installed
    await p.evaluate(() => gdOpen()); await p.click('#gdBody .gd-row[data-sec="install"]');
    await p.click('[data-instdone]'); await p.waitForTimeout(200);
    rows = await homeRows(p);
    ok(!rows.includes('Install on your phone'), kind + ': row gone after "already installed"', rows);
    ok(await p.evaluate(() => !!localStorage.getItem('srl_inst_done')), 'remembered');
    await p.click('#gdClose'); await p.click('#btnSettings'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => document.querySelector('#mdSettings .set-card') !== document.getElementById('instCard')), kind + ': Install card back in its own place');
    ok(await p.evaluate(() => trInstCard()) === null, kind + ': no install slide any more');
    ok(errs.length === 0, kind + ': no page errors', errs); await c.close();
    // standalone
    ({ c, p, errs } = await open(b, kind, { standalone: true, tour: true }));
    await p.waitForSelector('#tour.show');
    ok(await p.evaluate(() => trInstCard()) === null, kind + ' installed: no install slide in the tour');
    await p.evaluate(() => tourClose()); await p.evaluate(() => gdOpen());
    ok(!(await homeRows(p)).includes('Install on your phone'), kind + ' installed: no Guide row');
    await p.click('#gdClose'); await p.click('#btnSettings'); await p.waitForTimeout(200);
    const tx = await p.textContent('#instTxt'); ok(/^Installed/.test(tx), kind + ' installed: Settings says Installed', tx);
    ok(errs.length === 0, 'no page errors (installed)', errs); await c.close();
  }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
