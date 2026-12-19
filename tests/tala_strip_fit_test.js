// The Tanpura row in the Tala tab: the volume slider must stay inside the box on phones from 340 to 430 px wide,
// the Tanpura picture always shows, with the word beside it above 520 px.
// usage: node tests/tala_strip_fit_test.js <port>
const {chromium, devices} = require('playwright');
const port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if(!c) bad++; };
(async () => {
  const b = await chromium.launch();
  for(const w of [900, 521, 520, 430, 412, 411, 410, 393, 375, 360, 340, 320]){
    const c = await b.newContext({...devices['Pixel 7'], viewport: {width: w, height: 800}, serviceWorkers: 'block'}); const p = await c.newPage();
    await p.goto(`http://localhost:${port}/index.html`); await p.waitForTimeout(700);
    await p.click('.tab[data-tab=laya]'); await p.waitForTimeout(300);
    const r = await p.evaluate(() => { const s = document.querySelector('#paneLaya .tala-tpstrip'), S = s.getBoundingClientRect(), V = document.getElementById('talaTpVol').getBoundingClientRect();
      return {inside: V.right <= S.right - 6 && V.left >= S.left, slider: Math.round(V.width), word: getComputedStyle(s.querySelector('.lab-word')).display !== 'none', ico: getComputedStyle(s.querySelector('.lab-ico')).display !== 'none'}; });
    ok(r.inside && r.slider >= 50, `${w} px: slider inside the box, ${r.slider} px long`);
    ok(r.ico && (w > 520 ? r.word : !r.word), `${w} px: picture shown${r.word ? ' with the word' : ' alone'}`);
    await c.close();
  }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
