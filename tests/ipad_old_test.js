// An older iPad (2 GB, iPadOS 15): no color-mix(), no OffscreenCanvas, and only so much memory for canvases (a canvas beyond it stays empty).
// The Tala hand must still move every finger, turn the wave all the way, be round by itself and be ready at once; the "?" has its green.
// NODE_PATH=$(npm root -g) node tests/ipad_old_test.js 8765
const { chromium } = require('playwright'); const PORT = process.argv[2] || 8765; let fail = 0; const ok = (c, m, x) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : '  ' + JSON.stringify(x))); };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const open = async (limitMB, how) => { const c = await b.newContext({ viewport: { width: 768, height: 1024 }, screen: { width: 768, height: 1024 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block', userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Safari/605.1.15' }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.addInitScript(([limit, how]) => { for (const k of ['srl_tour_seen', 'srl_offline_told', 'srl_inst_no']) localStorage.setItem(k, '1'); localStorage.setItem('srl_whats_seen', '2099');
      Object.defineProperty(navigator, 'platform', { value: 'MacIntel' }); Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 }); delete window.OffscreenCanvas; window.OffscreenCanvas = undefined;
      const sup = CSS.supports.bind(CSS); CSS.supports = (...a) => !/color-mix/.test(a.join(' ')) && sup(...a);
      const all = new Set(), px = () => { let n = 0; for (const c of all) n += c.width * c.height * 4; return n / 1e6; }, get = HTMLCanvasElement.prototype.getContext; window.canvasMB = px; window.get0 = get; window.refused = 0; window.peakMB = 0;
      HTMLCanvasElement.prototype.getContext = function (t, o) { if (!all.has(this)) { all.add(this); window.peakMB = Math.max(window.peakMB, px()); if (px() > limit) { window.refused++; if (how === 'null') { all.delete(this); return null; } const dead = get.call(document.createElement('canvas'), '2d', { willReadFrequently: true }); this._dead = dead; } } return this._dead || get.call(this, t, o); };
    }, [limitMB, how]);
    await p.goto('http://localhost:' + PORT + '/index.html'); await p.waitForTimeout(700); return p; };
  for (const [mb, how] of [[512, 'null'], [256, 'empty'], [110, 'empty'], [110, 'null']]) {
    const T = mb + ' MB (' + how + '): ', p = await open(mb, how);
    ok(await p.evaluate(() => IS_IPAD && TALA_HAND_SMALL), T + 'it counts as an iPad');
    const r = await p.evaluate(async () => { go('laya'); const t0 = performance.now(); const beats = ['clap', 'little', 'ring', 'middle', 'index', 'thumb', 'clap', 'wave', 'clap', 'wave'].map((g, i) => ({ gesture: g, beatNo: i, sub: 0, subCount: 1, durationFrac: 1, aks: 4, anga: i < 6 ? 'laghu' : 'dhruta', angaIdx: i < 6 ? 0 : i < 8 ? 1 : 2 }));
      await Promise.race([talaHandEnsure(beats), new Promise(r => setTimeout(r, 25000))]); const ready = Math.round(performance.now() - t0);
      const c = document.createElement('canvas'); c.width = c.height = 300; const x = window.get0.call(c, '2d', { willReadFrequently: true }), out = {}; let lk = null;
      for (let i = 0; i < beats.length; i++) { const seen = new Set(); for (let u = 0; u < 1; u += .02) { const k = talaHandChoose(beats, i, u, .75); lk = talaHandDraw(x, 300, 300, k, lk, u, true, 0); const d = x.getImageData(60, 10, 180, 240).data; let h = 0; for (let j = 0; j < d.length; j += 28) h = (h * 31 + d[j]) | 0; seen.add(h); } out[i + beats[i].gesture] = seen.size; }
      const e = x.getImageData(0, 0, 300, 300).data, at = (X, Y) => e[(Y * 300 + X) * 4 + 3];
      return { ready, out, miss: [...talaHandWant].filter(k => !talaHandFrames[k]).length, n: Object.keys(talaHandFrames).length, mb: Math.round(Object.values(talaHandFrames).reduce((a, c) => a + c.width * c.height * 4 / 1e6, 0)), all: Math.round(canvasMB()), refused, scale: +talaHandScale.toFixed(2), corners: [at(4, 4), at(295, 4), at(4, 295), at(295, 295)], mid: [at(150, 2), at(2, 150), at(150, 297), at(150, 150)] }; });
    console.log('   ', JSON.stringify(r));
    ok(!r.miss, T + 'every picture is there', r.miss); ok(Object.entries(r.out).every(([k, n]) => n >= (/wave/.test(k) ? 14 : 5)), T + 'every finger moves, and the wave turns all the way', r.out);
    ok(r.corners.every(a => a === 0) && r.mid.every(a => a > 240), T + 'the picture is round by itself', [r.corners, r.mid]); ok(mb >= 256 ? !r.refused && r.scale > .8 : r.scale < .8, T + (mb >= 256 ? 'there is room for it at its full size' : 'smaller pictures where there is less room'), [r.refused, r.scale]); ok(r.ready < 8000, T + 'ready in ' + r.ready + ' ms');
    if (mb === 512) {
      ok(await p.evaluate(() => $$('style').every(s => !s.textContent.includes('color-mix')) && getComputedStyle($('#paneLaya .gq')).backgroundColor === 'rgba(13, 59, 43, 0.88)'), 'the "?" has its green', await p.evaluate(() => getComputedStyle($('#paneLaya .gq')).backgroundColor));
      await p.evaluate(() => $('#btnTheme').click()); await p.waitForTimeout(100); ok(await p.evaluate(() => getComputedStyle($('#paneLaya .gq')).backgroundColor === 'rgba(26, 27, 29, 0.88)'), 'and follows the dark theme');
    }
    ok(!p.errs.length, T + 'no page errors', p.errs); await p.context().close();
  }
  await b.close(); console.log(fail ? fail + ' FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
