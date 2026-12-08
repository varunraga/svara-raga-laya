// Works out the seamless loop point of every studio recording once, with the app's own
// tpFindStudioLoop, and stores it in audio/manifest.json so phones don't have to.
// Run: python3 -m http.server 8765 &  then  node tools/precompute_loops.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const file = path.join(__dirname, '..', 'audio', 'manifest.json');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8765/index.html');
  const out = await page.evaluate(async () => {
    const m = await (await fetch('audio/manifest.json', {cache:'no-store'})).json();
    const ctx = getSharedAudioCtx(); tpCtx = ctx;
    const res = {};
    for (const [key, e] of Object.entries(m.loops)) {
      const raw = await decodeAudioCompat(ctx, await (await fetch('audio/' + e.file)).arrayBuffer());
      res[key] = { info: await tpFindStudioLoop(raw), dur: raw.duration, sr: raw.sampleRate };
    }
    return res;
  });
  if (errs.length) { console.error(errs); process.exit(1); }
  const m = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const [key, r] of Object.entries(out)) {
    m.loops[key].loop = r.info;
    console.log(key.padEnd(6), 'loop', r.info.l + ' s', 'start', r.info.s, 'quality', r.info.q, '(file', r.dur.toFixed(2) + ' s)');
  }
  m.note = 'loop = seamless loop point (start s, length l, blend x, quality q), worked out by tools/precompute_loops.js';
  fs.writeFileSync(file, JSON.stringify(m, null, 1));
  await browser.close();
})();
