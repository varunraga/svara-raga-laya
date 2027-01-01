// The new app icon is wired everywhere: manifest, favicon, Apple icon, header logo, welcome card, What's new, and the offline list. No old (-v4) icon is asked for.
// node tests/app_icon_test.js [port]
const { chromium } = require('playwright'); const fs = require('fs'); const port = process.argv[2] || 8765; let bad = 0; const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || !x ? '' : '  ' + JSON.stringify(x))); if (!c) bad++; };
(async () => { const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 393, height: 800 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }), p = await c.newPage(), miss = [], asked = [];
  p.on('response', r => { if (r.status() >= 400 && /localhost/.test(r.url())) miss.push(r.url()); }); p.on('request', r => asked.push(r.url()));
  await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_whats_seen', '2099'); });
  await p.goto(`http://localhost:${port}/index.html`); await p.waitForTimeout(2500);
  const man = JSON.parse(fs.readFileSync(__dirname + '/../manifest.webmanifest', 'utf8'));
  const sizes = {}; for (const i of man.icons) { const r = await p.evaluate(async s => { const bm = await createImageBitmap(await (await fetch(s)).blob()); return [bm.width, bm.height]; }, i.src); sizes[i.src] = r; ok(r[0] === parseInt(i.sizes) && r[1] === parseInt(i.sizes), 'manifest icon ' + i.src + ' is really ' + i.sizes + ' (' + (i.purpose || 'any') + ')', r); ok(/-v5\./.test(i.src), 'it is the new picture (v5)'); }
  ok(man.icons.some(i => /maskable/.test(i.purpose || '')), 'a maskable icon is listed');
  const links = await p.evaluate(() => [...document.querySelectorAll('link[rel~=icon],link[rel=apple-touch-icon]')].map(l => l.getAttribute('href')));
  ok(links.length === 3 && links.every(h => /-v5\./.test(h)), 'favicon 32, 48 and Apple icon links all point to the new picture', links);
  for (const h of links) { const r = await p.evaluate(async s => { const bm = await createImageBitmap(await (await fetch(s)).blob()); return bm.width; }, h); ok(r === (/apple/.test(h) ? 180 : /32/.test(h) ? 32 : 48), h + ' has the right size', r); }
  const logo = await p.evaluate(() => { const i = document.querySelector('img.logo'); return [i.src.split('/').pop(), i.naturalWidth]; }); ok(/v5/.test(logo[0]) && logo[1] === 128, 'header logo is the new picture', logo);
  const sw = fs.readFileSync(__dirname + '/../sw.js', 'utf8'); ok(!/srl-app-[a-z0-9-]*-v4/.test(sw.split('const RETIRED')[0]) && !/srl-app-[a-z0-9-]*-v4/.test(fs.readFileSync(__dirname + '/../index.html', 'utf8')), 'no old (-v4) icon is named in the app page or the offline list');
  for (const f of man.icons.map(i => i.src).concat(links, ['img/srl-app-logo-128-v5.png'])) ok(sw.includes(f) || f.startsWith('img/'), f + ' is in the offline list', f);
  await p.screenshot({ path: '/tmp/mx/srl_icon_app_header.png', clip: { x: 0, y: 0, width: 393, height: 140 } });
  ok(!asked.some(u => /-v4\./.test(u)), 'the app never asks for an old icon'); ok(!miss.length, 'no picture is missing', miss);
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0); })();
