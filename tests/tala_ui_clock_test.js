// The beat number must change with the sound: measured against the audio clock, with the phone's processor slowed 4x.
// Run: python3 -m http.server 8765 &  then  node tests/tala_ui_clock_test.js 8765
const { chromium } = require('playwright');
const port = process.argv[2] || '8765';
let fails = 0; const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [thr, bpm, lim] of [[1, 60, 60], [4, 60, 150], [4, 120, 150]]) {
    const c = await b.newContext({ viewport: { width: 360, height: 780 } }); const p = await c.newPage(); await p.addInitScript(()=>{ try{ localStorage.setItem('srl_tala_countin','0'); }catch(e){} }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://localhost:' + port + '/index.html'); await p.waitForTimeout(2200);
    await p.evaluate(() => { const t = document.querySelector('.nav [data-tab="laya"]') || null; if (t) t.click(); else if (typeof goStudio === 'function') goStudio('tala'); }); await p.waitForTimeout(1500);
    const cdp = await c.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: thr });
    const r = await p.evaluate(async bpm => {
      talaSetBpm(bpm); const snd = [], num = [];
      const o = talaPlayTick; talaPlayTick = function (ctx, when) { snd.push(performance.now() + (when - ctx.currentTime) * 1000); return o.apply(this, arguments); };
      new MutationObserver(() => num.push(performance.now())).observe(document.querySelector('#stNum'), { childList: true, characterData: true, subtree: true });
      document.querySelector('#talaPlay').click(); await new Promise(r => setTimeout(r, 7000)); document.querySelector('#talaPlay').click();
      const lag = []; for (const n of num.slice(2)) { const s = snd.reduce((a, x) => Math.abs(x - n) < Math.abs(a - n) ? x : a, 1e12); lag.push(n - s); }
      lag.sort((a, b) => a - b); return { n: lag.length, median: Math.round(lag[lag.length >> 1] || 0), max: Math.round(lag[lag.length - 1] || 0) };
    }, bpm);
    ok(r.n >= 4 && r.max <= lim, `cpu x${thr}, ${bpm} BPM: beat number follows the sound (median ${r.median} ms, worst ${r.max} ms, limit ${lim})`, r);
    ok(errs.length === 0, 'no page errors', errs); await c.close();
  }
  await b.close(); console.log(fails ? 'FAILED ' + fails : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
