// Tanpura (Svara tab) checks: controls, studio and synth playback, seamless joins, switching,
// fine tune, volume, floating bar, remembered settings, offline.
// Run: python3 -m http.server 8765 &  then  node tests/tanpura_test.js [screenshotDir]
const until = require('./until');
const { chromium, devices } = require('playwright');
const URL = 'http://localhost:8765/index.html';
const out = process.argv[2] || '/tmp/srl_tp';
require('fs').mkdirSync(out, { recursive: true });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

// Level of the sound flowing through a bus (RMS over ~0.3 s).
const levelJS = `async (bus) => {
  const an = tpCtx.createAnalyser(); an.fftSize = 4096; (bus==='studio'?tpStudioBus:tpSynthBus).connect(an);
  const b = new Float32Array(an.fftSize); let m = 0;
  for (let i=0;i<6;i++){ await new Promise(r=>setTimeout(r,50)); an.getFloatTimeDomainData(b); let s=0; for(const v of b) s+=v*v; m=Math.max(m,Math.sqrt(s/b.length)); }
  (bus==='studio'?tpStudioBus:tpSynthBus).disconnect(an); return m; }`;

async function run(name, ctxOpts, full) {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL); await page.waitForLoadState('networkidle');
  await page.click('.tab[data-tab="svara"]');

  const chips = await page.$$eval('#tpScaleChips .tp-chip', bs => bs.map(b => b.textContent));
  ok(chips.length === 12 && chips[0] === 'A#6½' && chips[2] === 'C1' && chips[11] === 'A6', name + ': 12 scale buttons with kattai (' + chips.join(' ') + ')');
  ok(await page.evaluate(() => $('#tpPitch').value === 'C' && $('#tpTuning').value === 'pa' && $('#tpSource').value === 'studio'), name + ': default C · Pa · Studio');
  await page.screenshot({ path: `${out}/${name}_idle.png`, fullPage: true });

  // Play studio
  await page.click('#tpPlay');
  await page.waitForFunction(() => tpVoice && tpVoice.kind === 'loop' && tpVoice.key === 'studio|C_pa', null, { timeout: 20000 });
  ok(true, name + ': studio C Pa loop plays');
  const lv = await page.evaluate(`(${levelJS})('studio')`);
  ok(lv > 0.01, name + ': studio sound is audible (level ' + lv.toFixed(3) + ')');
  ok(await page.evaluate(() => $('#tpPlay').textContent.includes('Stop tanpura') && $('#tpNow').classList.contains('on')), name + ': button shows Stop, now-playing on');
  ok(await page.evaluate(() => navigator.mediaSession && navigator.mediaSession.metadata && navigator.mediaSession.metadata.title === 'Tanpura · C · Pa'), name + ': lock-screen title set');
  await page.screenshot({ path: `${out}/${name}_playing.png`, fullPage: true });

  // Switch scale while playing
  await page.click('[data-tpscale="D#"]');
  await page.waitForFunction(() => tpVoice && tpVoice.key === 'studio|D#_pa', null, { timeout: 20000 });
  ok(true, name + ': switches to D# while playing');
  // Fine tune
  await page.click('#tpMore summary');
  await page.click('#tpFineUp');
  const det = await page.evaluate(async () => { await new Promise(r => setTimeout(r, 300)); return tpVoice.src.detune.value; });
  ok(Math.abs(det - 5) < 0.5, name + ': fine tune +5 re-pitches the loop (detune ' + det.toFixed(2) + ')');
  ok(await page.evaluate(() => $('#tpFineNum').textContent === '+5'), name + ': fine tune shows +5');
  await page.screenshot({ path: `${out}/${name}_more.png`, fullPage: true });
  await page.click('#tpFineReset');

  // Volume
  await page.evaluate(() => { $('#tpVol').value = 30; $('#tpVol').dispatchEvent(new Event('input')); });
  const g = await page.evaluate(async () => { await new Promise(r => setTimeout(r, 400)); return tpVolSrc() === 'studio' ? tpStudioBus.gain.value / TP_STUDIO_LEVEL : tpSynthBus.gain.value; });
  ok(Math.abs(g - 0.09) < 0.01, name + ': volume 30% sets gain ' + g.toFixed(3));
  await page.evaluate(() => { $('#tpVol').value = 70; $('#tpVol').dispatchEvent(new Event('input')); });

  // Sa tuning: synth only. With Studio chosen, Sa is blocked; Synth on Sa, then Studio -> Studio Pa at once
  ok(await page.evaluate(() => $('#tpStringSeg [data-v="sa"]').disabled), name + ': Sa is blocked while Studio is chosen');
  await page.click('#tpStringSeg [data-v="sa"]', { force: true });
  ok(await page.evaluate(() => $('#tpTuning').value === 'pa'), name + ': tapping the blocked Sa does nothing');
  await page.click('#tpSourceSeg [data-v="synth"]');
  ok(await page.evaluate(() => !$('#tpStringSeg [data-v="sa"]').disabled), name + ': Sa can be chosen with Synth');
  await page.click('#tpStringSeg [data-v="sa"]');
  await page.waitForFunction(() => tpVoice && tpVoice.cfg.kind === 'synth' && tpVoice.cfg.tuning === 'sa', null, { timeout: 10000 });
  ok(true, name + ': synth plays for Sa');
  ok(await page.evaluate(() => !$('#tpSourceSeg [data-v="studio"]').disabled), name + ': Studio can still be tapped while on Sa');
  await page.screenshot({ path: `${out}/${name}_sa_synth.png`, fullPage: true });
  await page.click('#tpSourceSeg [data-v="studio"]');
  await page.waitForFunction(() => tpVoice && tpVoice.cfg.kind === 'studio' && tpVoice.cfg.tuning === 'pa', null, { timeout: 20000 });
  ok(await page.evaluate(() => $('#tpTuning').value === 'pa' && $('#tpStringSeg [data-v="pa"]').classList.contains('on') && $('#tpStringSeg [data-v="sa"]').disabled && /^Studio: a recorded tanpura/.test($('#tpSrcNote').textContent)), name + ': Studio from Sa goes straight to Studio Pa, Sa blocked');
  await page.screenshot({ path: `${out}/${name}_sa_to_studio.png`, fullPage: true });

  // Synth: live first, then seamless handover to a rendered loop
  await page.click('#tpSourceSeg [data-v="synth"]');
  ok(await page.evaluate(() => $('#tpTempoField').style.display !== 'none'), name + ': tempo shows for synth');
  await page.waitForFunction(() => tpVoice && tpVoice.kind === 'loop' && tpVoice.cfg.kind === 'synth', null, { timeout: 60000 });
  ok(true, name + ': synth live engine handed over to its loop');
  const ls = await page.evaluate(`(${levelJS})('synth')`);
  ok(ls > 0.005, name + ': synth sound is audible (level ' + ls.toFixed(3) + ')');
  const stored = await page.evaluate(async () => { await new Promise(r => setTimeout(r, 500)); return (await (await caches.open(TP_LOOP_STORE)).keys()).length; });
  ok(stored >= 1, name + ': synth loop kept for next time (' + stored + ')');
  await page.click('#tpSourceSeg [data-v="studio"]');
  await page.waitForFunction(() => tpVoice && tpVoice.key === 'studio|D#_pa', null, { timeout: 20000 });

  // Floating bar on another tab (Raga and Laya have their own Tanpura strip, so it shows on Abhyasa)
  await page.click('.tab[data-tab="abhyasa"]');
  ok(await page.isVisible('#tpFloatBar'), name + ': floating bar on another tab');
  await page.screenshot({ path: `${out}/${name}_floatbar.png` });
  await page.click('#tpFloatStop');
  ok(await page.evaluate(() => !tpPlaying) && !(await page.isVisible('#tpFloatBar')), name + ': Stop from floating bar');
  await page.click('.tab[data-tab="svara"]');

  // Phone pauses the audio -> resumes by itself
  await page.click('#tpPlay');
  await page.waitForFunction(() => tpVoice && tpVoice.kind === 'loop', null, { timeout: 20000 });
  await page.evaluate(() => tpCtx.suspend());
  await page.waitForFunction(() => tpCtx.state === 'running', null, { timeout: 6000 });
  ok(true, name + ': resumes by itself after the phone pauses audio');
  await page.click('#tpPlay');
  ok(await page.evaluate(() => !tpPlaying && $('#tpPlay').textContent.includes('Play tanpura')), name + ': stops');

  // Remembered settings
  await page.reload(); await page.waitForLoadState('networkidle');
  ok(await page.evaluate(() => $('#tpPitch').value === 'D#' && $('#tpSource').value === 'studio'), name + ': remembers D# after reopening');

  if (full) {
    // Every studio loop: loads, and its join is as smooth as the rest of the loop
    const seams = await page.evaluate(async () => {
      await loadStudioManifest(); tpCtx = tpCtx || getSharedAudioCtx();
      const res = [];
      for (const key of Object.keys(studioManifest.loops)) {
        const [sc, tu] = key.split('_');
        const okLoad = await tpEnsureStudioLoaded(sc, tu);
        const b = tpStudioBufferFor(sc, tu);
        if (!okLoad || !b) { res.push({ key, ok: false }); continue; }
        // compare the jump across the join with jumps inside the loop (stereo, all samples)
        let worst = 0, seam = 0;
        for (let ch = 0; ch < b.numberOfChannels; ch++) {
          const d = b.getChannelData(ch), n = d.length;
          const diffs = []; for (let i = 1; i < n; i += 7) diffs.push(Math.abs(d[i] - d[i - 1]));
          diffs.sort((a, c) => a - c); worst = Math.max(worst, diffs[Math.floor(diffs.length * 0.999)]);
          seam = Math.max(seam, Math.abs(d[0] - d[n - 1]));
        }
        // loudness just before and after the join (50 ms each side)
        const d0 = b.getChannelData(0), n = d0.length, w = Math.round(b.sampleRate * 0.05);
        const rms = (a, z) => { let s = 0; for (let i = a; i < z; i++) s += d0[i] * d0[i]; return Math.sqrt(s / (z - a)); };
        res.push({ key, ok: true, len: +(b.duration).toFixed(2), seam, worst, before: rms(n - w, n), after: rms(0, w) });
      }
      return res;
    });
    for (const s of seams) {
      const smooth = s.ok && s.seam <= s.worst * 1.05 && Math.abs(20 * Math.log10((s.after + 1e-6) / (s.before + 1e-6))) < 3;
      ok(smooth, `${name}: ${s.key} loop ${s.len}s, join step ${s.ok ? s.seam.toFixed(4) : '-'} vs normal ${s.ok ? s.worst.toFixed(4) : '-'}, level ${s.ok ? (20 * Math.log10((s.after + 1e-6) / (s.before + 1e-6))).toFixed(1) : '-'} dB`);
    }
    // Offline
    await page.evaluate(() => navigator.serviceWorker.ready);
    await until(page, async () => (await offlineStatus()).ready === 24, 60000);
    await ctx.setOffline(true);
    await page.reload(); await page.waitForLoadState('domcontentloaded');
    await page.click('[data-tpscale="G"]');
    await page.click('#tpStringSeg [data-v="ma"]');
    await page.click('#tpPlay');
    await page.waitForFunction(() => tpVoice && tpVoice.key === 'studio|G_ma', null, { timeout: 20000 });
    ok(true, name + ': studio G Ma plays offline');
    await page.click('#tpPlay');
    await ctx.setOffline(false);
    // Dark screenshot
    await page.click('#btnTheme'); await page.click('#tpPlay');
    await page.waitForFunction(() => tpVoice && tpVoice.kind === 'loop', null, { timeout: 20000 });
    await page.screenshot({ path: `${out}/${name}_playing_dark.png`, fullPage: true });
    await page.click('#tpPlay'); await page.click('#btnTheme');
  }
  ok(errors.length === 0, name + ': no page errors ' + (errors.length ? JSON.stringify(errors.slice(0, 5)) : ''));
  await browser.close();
}
(async () => {
  await run('phone', { ...devices['Pixel 7'] }, true);
  await run('laptop', { viewport: { width: 1366, height: 900 } }, false);
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
  process.exit(fails ? 1 : 0);
})();
