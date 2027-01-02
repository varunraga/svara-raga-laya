// Svara names: the page with the 12 positions and 16 names, and every way to it (Tuner, Sadhana, Guide, Search).
// Run: python3 -m http.server 8765 &  then  node tests/svara_names_test.js 8765
const { chromium } = require('playwright');
const port = process.argv[2] || '8765'; let bad = 0; const ok = (v, m, x) => { if (!v) { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } else console.log('PASS', m); };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  for (const [name, w, h, theme] of [['phone', 360, 703, 'light'], ['dark', 390, 760, 'dark'], ['small', 320, 568, 'light'], ['laptop', 1280, 800, 'light']]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 900, hasTouch: w < 900, serviceWorkers: 'block' }), p = await c.newPage(), errs = [], T = name + ': '; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { for (const k of ['srl_tour_seen', 'srl_offline_told', 'srl_inst_no']) localStorage.setItem(k, '1'); localStorage.setItem('srl_whats_seen', '2099'); });
    await p.goto('http://localhost:' + port + '/index.html'); await wait(900); const press = s => w < 900 ? p.tap(s) : p.click(s), open = () => p.evaluate(() => document.getElementById('mdNames').classList.contains('show')), shut = async () => { await press('#mdNames [data-close]'); await wait(300); };
    await p.evaluate(th => { document.querySelector('[data-theme-pick=' + th + ']').click(); go('raga'); tuSetView('tuner'); }, theme); await wait(300);
    ok(await p.evaluate(() => { const a = document.getElementById('tuNamesBtn').getBoundingClientRect(), r = document.getElementById('tuRagaBtn').getBoundingClientRect(), g = document.getElementById('tuSecG').getBoundingClientRect(); return a.top >= r.bottom - 1 && a.bottom <= g.top + 8 && a.height >= 44; }), T + 'the link stands under the Raga box');
    ok(await p.evaluate(() => { const a = document.querySelector('#tuNamesBtn span').getBoundingClientRect(), r = document.getElementById('tuModeSeg').getBoundingClientRect(); return Math.abs((a.left + a.right) / 2 - (r.left + r.right) / 2) < 3; }), T + 'in the middle of the row');
    await press('#tuNamesBtn'); await wait(400); ok(await open(), T + 'the Tuner link opens the page');
    const x = await p.evaluate(() => { const m = document.querySelector('#mdNames .modal'), R = [...document.querySelectorAll('#tuNamesTbl tr')].slice(1).map(r => [...r.cells].map(c => c.innerText.trim().replace(/\s+/g, ' '))); const names = R.flatMap(r => r[1].split(' = ')), full = R.flatMap(r => [...r[2].matchAll(/\S+ \S+|\S+/g)].map(z => z[0])); return { R, n: names.length, same: names.every(n => { const k = n[0] + n.slice(2); return full.includes(TU_FULL[k] || TU_FULL[n[0]]); }), side: m.scrollWidth - m.clientWidth, order: R.every((r, i) => { const k = r[1].split(' = ')[0]; return (k[0] + k.slice(2)) === TU_DEFAULT_TOKEN[i]; }) }; });
    ok(x.R.length === 12 && x.n === 16 && x.same && x.order, T + '12 positions, 16 names, the main name first, and the full names are those of the app', x);
    ok(x.R[2][1] === 'Ri2 = Ga1' && x.R[3][1] === 'Ga2 = Ri3' && x.R[9][1] === 'Da2 = Ni1' && x.R[10][1] === 'Ni2 = Da3', T + 'the four shared positions', x.R.map(r => r[1]));
    ok(x.side <= 0, T + 'nothing is cut at the side', x.side);
    await shut(); await p.evaluate(() => tuSetView('practice')); await wait(300);
    ok(await p.evaluate(() => { const a = document.getElementById('prNamesBtn').getBoundingClientRect(), f = document.querySelector('#prPick .pr-modes').getBoundingClientRect(); return a.height > 50 && a.bottom < f.top && document.querySelectorAll('#prPick .pr-mode').length === 7; }), T + 'the card is at the top of Sadhana');
    await press('#prNamesBtn'); await wait(400); ok(await open(), T + 'the Sadhana card opens the page'); await shut();
    await press('#prPick .pr-mode'); await wait(300); ok(!(await p.isVisible('#prNamesBtn')), T + 'inside a Sadhana tool the card is away'); await p.evaluate(() => { go('raga'); tuSetView('tuner'); tfOpen('gauge'); }); await wait(400); ok(!(await p.isVisible('#tuNamesBtn')), T + 'not in the full screen'); await p.evaluate(() => tfClose()); await wait(300);
    await p.evaluate(() => { go('svara'); gdTry({ tab: 'raga', fn: 'names' }); }); await wait(600); ok(await open(), T + 'the Guide button opens it'); await shut();
    if (name === 'phone') for (const q of ['names', 'svarasthana', 'swarasthana']) { await press('#btnSearch'); await wait(300); await p.fill('#srIn', q).catch(async () => { await p.keyboard.type(q); }); await wait(500); ok(await p.evaluate(() => /12 positions, 16 names/.test(document.body.innerText)), 'Search finds it with "' + q + '"'); await p.evaluate(() => [...document.querySelectorAll('button')].find(e => e.offsetHeight && /12 positions, 16 names/.test(e.textContent)).click()); await wait(700); ok(await open(), 'and opens it'); await shut(); }
    ok(!errs.length, T + 'no page errors', errs); await c.close();
  }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
