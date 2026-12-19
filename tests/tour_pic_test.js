// The welcome tour never shows the previous picture (the app icon) in a banner slot while the banner is still loading.
const {chromium, devices} = require('playwright'); const port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if(!c) bad++; };
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({...devices['Pixel 7'], serviceWorkers:'block'}); const p = await c.newPage();
  await p.goto(`http://localhost:${port}/index.html?tour=1`);
  await p.route('**/img/banner-*', async r => { await new Promise(x => setTimeout(x, 4000)); r.continue(); });
  await p.waitForSelector('#tour.show');
  await p.click('#trNext');
  const early = await p.evaluate(() => { const i = document.getElementById('trPic'); return {op: getComputedStyle(i).opacity, src: i.getAttribute('src')}; });
  ok(early.op === '0' && /banner-svara3/.test(early.src), 'banner loading: picture hidden (tan box), opacity ' + early.op);
  await p.waitForFunction(() => getComputedStyle(document.getElementById('trPic')).opacity === '1', null, {timeout: 15000});
  ok(true, 'banner shown once loaded');
  await p.click('#trNext'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => getComputedStyle(document.getElementById('trPic')).opacity) === '1', 'next banner already preloaded, no blank step');
  await b.close(); console.log(bad ? 'FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
