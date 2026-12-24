// Every picture asked for on the Tala page and in the Click sound list is really there (a renamed picture must be renamed everywhere).
// node tests/icon_files_test.js [port]
const { chromium } = require('playwright'); const port = process.argv[2] || 8765; let bad = 0; const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || !x ? '' : '  ' + JSON.stringify(x))); if (!c) bad++; };
(async () => { const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 393, height: 800 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }), p = await c.newPage(), miss = [];
  p.on('response', r => { if (r.status() >= 400 && /localhost/.test(r.url())) miss.push(r.url()); });
  await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_whats_seen', '2099'); });
  await p.goto(`http://localhost:${port}/index.html`); await p.waitForTimeout(2500);
  const raga = await p.evaluate(() => !!document.querySelector('.studio-pill[data-pane=tala]')); await p.evaluate(r => go(r ? 'studio' : 'laya'), raga); await p.waitForTimeout(400); if (raga) await p.click('.studio-pill[data-pane=tala]'); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('#talaTickIconClassic').closest('button').click()); await p.waitForTimeout(800);
  const l = await p.evaluate(() => [...document.querySelectorAll('img')].filter(i => i.offsetWidth && /snd-|tp-icon/.test(i.src)).map(i => [i.src.split('/').pop(), i.naturalWidth]));
  ok(l.filter(x => /^snd-/.test(x[0])).length >= 3 && l.some(x => /tp-icon/.test(x[0])) && l.every(x => x[1] > 0), 'Classic, Manjira, Mridangam and Tanpura pictures all show', l); ok(!miss.length, 'no picture is missing', miss);
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0); })();
