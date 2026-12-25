// Search: the app's own tabs and pages open by name ("svara tab", "laya tab", "tuner page", "settings tab").  node tests/search_tabs_test.js <port>
const { chromium } = require('playwright'); let bad = 0; const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) bad = 1; };
const port = process.argv[2] || '8765';
(async () => { const b = await chromium.launch();
 const c = await b.newContext({ viewport: { width: 393, height: 852 } }), p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
 await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_whats_seen', '2026-12-25h'); });
 await p.goto('http://localhost:' + port + '/index.html'); await p.waitForTimeout(900);
 const tab = () => p.evaluate(() => document.querySelector('.tab[aria-selected="true"]').dataset.tab);
 const ask = async q => { await p.evaluate(() => { if (!SR.open) srOpen(); }); await p.fill('#srIn', q); await p.waitForTimeout(150); return p.evaluate(() => { const m = srMatch(SR.q); return { sure: m.sure, top: m.list.slice(0, 3).map(i => i.g + ':' + i.t) }; }); };
 for (const [q, want, t] of [['open svara tab', 'svara', 'nav:Svara tab'], ['raga tab', 'raga', 'nav:Raga tab'], ['laya tab', 'laya', 'nav:Laya tab'], ['abhyasa tab', 'abhyasa', 'nav:Abhyasa tab'], ['go to the swara page', 'svara', 'nav:Svara tab'], ['tala tab', 'laya', 'nav:Laya tab'], ['lessons tab', 'abhyasa', 'nav:Abhyasa tab']]) {
  await p.evaluate(() => { if (SR.open) srClose(); go('laya'); go('svara'); go('abhyasa'); });
  const r = await ask(q); ok(r.top[0] === t && r.sure, '"' + q + '" puts ' + t + ' first and sure', r);
  await p.evaluate(() => srPick(SR.res[0].id)); await p.waitForTimeout(300); ok(await tab() === want, '"' + q + '" opens the ' + want + ' tab', await tab()); }
 let r = await ask('tuner page'); ok(r.top[0] === 'nav:Tuner page', 'tuner page first', r); await p.evaluate(() => srPick(SR.res[0].id)); await p.waitForTimeout(300);
 ok(await tab() === 'raga' && await p.evaluate(() => document.querySelector('#tuViewSeg button[data-view="tuner"]').getAttribute('aria-pressed') === 'true'), 'tuner page opens the Tuner in the Raga tab');
 r = await ask('sadhana tab'); await p.evaluate(() => srPick(SR.res[0].id)); await p.waitForTimeout(300);
 ok(await p.evaluate(() => document.querySelector('#tuViewSeg button[data-view="practice"]').getAttribute('aria-pressed') === 'true'), 'sadhana tab opens Sadhana', r);
 r = await ask('settings tab'); ok(r.top[0] === 'set:Settings' && r.sure, 'settings tab puts Settings first', r); await p.evaluate(() => srPick(SR.res[0].id)); await p.waitForTimeout(400);
 ok(await p.evaluate(() => document.getElementById('mdSettings').classList.contains('show') || !!document.querySelector('.modal-bg.show')), 'settings tab opens Settings');
 await p.evaluate(() => closeModal('mdSettings'));
 // other searches keep working
 for (const [q, g0] of [['svara call', 'pra'], ['tanpura', 'tool'], ['kalyani', 'rag'], ['tishra', 'tal'], ['sarali', 'les']]) { await p.evaluate(() => { if (SR.open) srClose(); }); const x = await ask(q); ok(x.top[0].startsWith(g0 + ':') || x.top.some(t => t.startsWith(g0 + ':')), '"' + q + '" still finds its ' + g0 + ' result', x); }
 await p.evaluate(() => { if (SR.open) srClose(); srOpen(); }); await p.fill('#srIn', 'svara tab'); await p.waitForTimeout(250); await p.screenshot({ path: '/tmp/gs/srl-svara-tab.png' });
 await p.evaluate(() => { srBack(); }); await p.waitForTimeout(250); await p.screenshot({ path: '/tmp/gs/srl-home.png' });
 ok(errs.length === 0, 'no page errors', errs);
 await b.close(); process.exit(bad); })();
