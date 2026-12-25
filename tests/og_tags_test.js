// The link preview: Open Graph tags are present, use full web addresses, and the poster is a 1200x630 JPEG that exists. Run: node tests/og_tags_test.js 8765
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) bad++; };
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.goto('http://localhost:' + (process.argv[2] || 8765) + '/index.html');
  const m = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('meta[property^="og:"],meta[name^="twitter:"]')].map(e => [e.getAttribute('property') || e.name, e.content])));
  for (const k of ['og:title', 'og:description', 'og:image', 'og:url', 'twitter:card']) ok(!!m[k], k + ' present', m[k]);
  ok(/^https:\/\//.test(m['og:image']) && /^https:\/\//.test(m['og:url']), 'image and url are full https addresses');
  const f = path.join(__dirname, '..', m['og:image'].replace(/^.*svara-raga-laya\//, '')); ok(fs.existsSync(f), 'poster file exists');
  const { width, height } = await p.evaluate(src => new Promise(r => { const i = new Image(); i.onload = () => r({ width: i.naturalWidth, height: i.naturalHeight }); i.src = src; }), 'img/' + path.basename(f));
  ok(width === 1200 && height === 630, 'poster is 1200x630', { width, height }); ok(fs.statSync(f).size < 300000, 'poster under 300 KB', fs.statSync(f).size);
  await b.close(); process.exit(bad ? 1 : 0);
})();
