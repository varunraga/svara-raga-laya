// The service worker saves every file in its MEDIA list when it installs (recordings, pictures, icons), so the app works offline. Catches a broken fillMedia.
// Run: python3 -m http.server 8765 & node tests/sw_media_fill_test.js 8765
const { chromium } = require('playwright'); const port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const sw = await (await fetch(`http://localhost:${port}/sw.js`)).text();
  const list = [...sw.match(/const MEDIA = \[([\s\S]*?)\n\];/)[1].matchAll(/"([^"]+)"/g)].map(m => m[1]);
  const media = /const MEDIA_NAME = '([^']+)'/.exec(sw)[1];
  const b = await chromium.launch(), p = await (await b.newContext()).newPage();
  await p.goto(`http://localhost:${port}/index.html`);
  const got = await p.evaluate(async ([name, n]) => { const c = await caches.open(name); for (let i = 0; i < 240; i++) { const ks = await c.keys(); if (ks.length >= n) return ks.map(k => k.url.replace(location.origin + '/', '')); await new Promise(f => setTimeout(f, 500)); } return (await c.keys()).map(k => k.url.replace(location.origin + '/', '')); }, [media, list.length]);
  const missing = list.filter(f => !got.includes(f));
  ok(list.length > 200, 'the MEDIA list has the app\'s files (' + list.length + ')');
  ok(missing.length === 0, 'every listed file is saved after install (' + got.length + ' of ' + list.length + ' saved)' + (missing.length ? ', missing e.g. ' + missing.slice(0, 3).join(', ') : ''));
  ok(!sw.includes('img/hand3/') || sw.includes('/img/hand3/'), 'no photo hand pictures are listed');
  await b.close(); console.log(bad ? 'FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
