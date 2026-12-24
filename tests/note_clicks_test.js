// The svara sounds must not click when one svara ends and the next begins (every sound, slow to fast).
// Renders real lesson notes and looks for sudden high-pitched bursts away from the note starts.
// Run: python3 -m http.server 8765 &  then  node tests/note_clicks_test.js 8765
const { chromium } = require('playwright');
let bad = 0; const ok = (v, m, x) => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', m, v || x === undefined ? '' : JSON.stringify(x)); };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:' + (process.argv[2] || '8765') + '/index.html'); await p.waitForTimeout(1200);
  const voices = await p.evaluate(async () => { const v = ['pianosyn', 'violin'].concat(Object.keys(TU_SOUNDS)); for (const x of v) if (TU_SOUNDS[x]) await tuLoadSound(x); return [...new Set(v)]; });
  for (const v of voices) for (const step of [0.75, 0.375, 0.19, 0.1]) {
    const r = await p.evaluate(async ([v, step]) => {
      const sr = 48000, toks = ['S', 'R1', 'G3', 'M1', 'P', 'D1', 'N3', "S'"], T = 0.2, len = T + toks.length * step + 1.6, off = new OfflineAudioContext(1, Math.ceil(len * sr), sr), real = window.getSharedAudioCtx;
      window.getSharedAudioCtx = () => off; try { toks.forEach((t, i) => tuNoteTo(t, T + i * step, step * 0.96, off.destination, v)); } finally { window.getSharedAudioCtx = real; }
      const x = (await off.startRendering()).getChannelData(0), h = new Float32Array(x.length);
      // what is left after a 4th-order difference: smooth sound almost vanishes, a jump stands out
      for (let i = 4; i < x.length; i++) h[i] = Math.abs(x[i] - 4 * x[i - 1] + 6 * x[i - 2] - 4 * x[i - 3] + x[i - 4]);
      const W = 48, n = Math.floor(x.length / W), e = []; for (let k = 0; k < n; k++) { let m = 0; for (let i = 0; i < W; i++) m = Math.max(m, h[k * W + i]); e.push(m); }
      const hits = []; let pk = 0; for (const s of x) pk = Math.max(pk, Math.abs(s));
      for (let k = 12; k < n - 12; k++) { const t = k * W / sr, near = toks.some((_, i) => t > T + i * step - 0.006 && t < T + i * step + 0.05); if (near) continue;
        const nb = e.slice(k - 10, k - 2).concat(e.slice(k + 3, k + 11)).sort((a, b) => a - b), md = nb[8]; if (e[k] > 0.0004 && e[k] > 4 * nb[15] && e[k] > 6 * md) hits.push([+t.toFixed(3), +e[k].toFixed(5)]); }
      return { hits: hits.slice(0, 6), n: hits.length, pk: +pk.toFixed(2) };
    }, [v, step]);
    ok(r.n === 0 && r.pk > 0.05, v + ', a svara every ' + step + ' s: no click', r);
  }
  ok(!errs.length, 'no page errors', errs); await b.close(); console.log(bad ? 'FAILED ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
