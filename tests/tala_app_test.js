// Tala checks for what is new in this app: saved patterns on the device, real Tanpura together,
// Manjira sounds from files, Play bar / floating bar, keyboard, offline.
// Run: python3 -m http.server 8765 &  then  node tests/tala_app_test.js [screenshotDir]
const until = require('./until');
const { chromium, devices } = require('playwright');
const URL = 'http://localhost:8765/index.html';
const out = process.argv[2] || '/tmp/srl_tala';
require('fs').mkdirSync(out, { recursive: true });
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };

async function run(name, ctxOpts, full) {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  await page.addInitScript(()=>{ try{ localStorage.setItem('srl_tala_countin','0'); }catch(e){} });   // these checks are about the tala itself; count-in is tested in count_in_test.js
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL); await page.waitForLoadState('networkidle');
  await page.click('.tab[data-tab="laya"]');
  await page.screenshot({ path: `${out}/${name}_top.png` });

  // Save, then it survives reopening
  ok(!(await page.isVisible('#talaSaveBtn')), name + ': Save this pattern is hidden for a ready-made tala');
  await page.click('#talaBuildFold summary'); await page.click('#talaAddLaghu');
  ok(await page.isVisible('#talaSaveBtn'), name + ': Save this pattern shows once the pattern is your own');
  await page.click('#talaSaveBtn');
  ok(await page.isVisible('#mdTalaSave .modal'), name + ': Save opens the name box');
  await page.click('#talaSaveConfirm');
  ok(await page.evaluate(() => $('#mdTalaSave').classList.contains('show') && /required/.test($('#toast').textContent)), name + ': an empty name is refused');
  await page.fill('#talaSaveName', 'Adi practice');
  await page.click('#talaSaveConfirm');
  ok(await page.evaluate(() => S.talaPatterns.length === 1 && S.talaPatterns[0].name === 'Adi practice' && S.talaPatterns[0].bpm === 80), name + ': pattern saved with its tempo');
  ok(await page.evaluate(() => /Adi practice/.test($('#talaSavedRow').textContent) && /Loaded/.test($('#talaSavedRow').textContent)), name + ': shows in Saved patterns as Loaded');
  await page.reload(); await page.waitForLoadState('networkidle');
  ok(await page.evaluate(() => S.talaPatterns.length === 1 && /Adi practice/.test($('#talaSavedRow').textContent)), name + ': still there after reopening the app');
  ok(await page.evaluate(() => Object.keys(localStorage).every(k => k.startsWith('srl_'))), name + ': every storage key starts with srl_');

  // Load, rename, update (with Undo), delete (with Undo)
  await page.click('.tab[data-tab="laya"]');
  await page.evaluate(() => { const s = $('#talaPresetSel'); s.value = 'khandaChapu'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.click('.tala-saved-chip:has(.tsc-name:text-is("Adi practice")) [data-tsc="load"]');
  ok(await page.evaluate(() => talaType === 'suladi' && talaAngas.length === 4 && $('#talaPresetSel').value === ''), name + ': Load brings the pattern back');
  await page.click('.tala-saved-chip:has(.tsc-name:text-is("Adi practice")) [data-tsc="ren"]');
  await page.fill('#talaSaveName', 'Adi slow');
  await page.click('#talaSaveConfirm');
  ok(await page.evaluate(() => S.talaPatterns[0].name === 'Adi slow' && /Adi slow/.test($('#talaSavedRow').textContent)), name + ': Rename');
  await page.evaluate(() => talaSetBpm(66));
  await page.click('#talaLoadedLine [data-tupd]');
  ok(await page.evaluate(() => S.talaPatterns[0].bpm === 66 && /Undo/.test($('#toast').textContent)), name + ': Update this pattern saves the new tempo, with Undo');
  await page.click('#toast .toast-undo');
  ok(await page.evaluate(() => S.talaPatterns[0].bpm === 80), name + ': Undo restores the old tempo');
  await page.click('.tala-saved-chip:has(.tsc-name:text-is("Adi slow")) [data-tsc="del"]');
  ok(await page.evaluate(() => !/Adi slow/.test($('#talaSavedRow').textContent)), name + ': Delete hides it');
  await page.click('#toast .toast-undo');
  ok(await page.evaluate(() => /Adi slow/.test($('#talaSavedRow').textContent)), name + ': Undo brings it back');

  // Play: real Tanpura together, on the one shared audio clock
  await page.evaluate(() => { talaSetBpm(120); });
  ok(await page.isVisible('#talaTpStrip') && await page.isVisible('#talaTpPlay'), name + ': Tanpura row is always there with its own Play');
  await page.click('#talaTpPlay');
  ok(await page.evaluate(() => tpPlaying && talaTpFromHere && $('#talaTpPlay').classList.contains('on')), name + ': its Play button starts the Tanpura');
  await page.click('#talaPlay'); if (await page.isVisible('#pvClose')) await page.click('#pvClose');
  await page.waitForFunction(() => talaPlaying && tpPlaying && tpVoice, null, { timeout: 15000 });
  ok(await page.evaluate(() => talaCtx === tpCtx && talaCtx === sharedAudioCtx), name + ': tala and tanpura share one audio clock');
  const before = await page.evaluate(() => $('#tpPitch').value);
  await page.click('#talaTpUp');
  ok(await page.evaluate(b => $('#tpPitch').value !== b && $('#talaTpScale').textContent === $('#tpPitch').value, before), name + ': ▲ raises the Tanpura scale');
  await page.waitForTimeout(1200);
  ok(await page.evaluate(() => /^Beat \d+ \u00b7 /.test($('#talaBeatLabel').textContent)), name + ': beats are counted');
  await page.screenshot({ path: `${out}/${name}_playing_hand.png` });
  // Play bar while the Play button is scrolled away
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(400);
  const dock = await page.evaluate(() => getComputedStyle($('#talaDock')).display);
  ok(dock === 'flex', name + ': small Play bar shows when Play is scrolled away (' + dock + ')');
  // Tanpura bar and Tala Play bar must not overlap on the Laya tab
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(400);
  const ov = await page.evaluate(() => { const a = $('#tpFloatBar').getBoundingClientRect(), d = $('#talaDock').getBoundingClientRect(); return {tp:[a.top,a.bottom], dock:[d.top,d.bottom]}; });
  ok(ov.tp[1] <= ov.dock[0] + 1 || ov.dock[1] <= ov.tp[0] + 1, name + ': Tanpura bar and Play bar do not overlap', ov);
  // Floating bars on another tab
  await page.click('.tab[data-tab="svara"]'); await page.waitForTimeout(500);
  ok(await page.isVisible('#talaFloatBar') && !(await page.isVisible('#tpFloatBar')), name + ': on the Tanpura tab only the Tala bar shows');
  await page.click('.tab[data-tab="raga"]'); await page.waitForTimeout(500);
  const bars = await page.evaluate(() => [$('#tpFloatBar').getBoundingClientRect(), $('#talaFloatBar').getBoundingClientRect()].map(r => ({ top: r.top, bottom: r.bottom })));
  ok(bars[0].bottom <= bars[1].top + 1 || bars[1].bottom <= bars[0].top + 1, name + ': on the Raga tab both bars show without overlapping', bars);
  await page.screenshot({ path: `${out}/${name}_floatbars.png` });
  await page.click('#talaFloatStop');
  ok(await page.evaluate(() => !talaPlaying && !tpPlaying), name + ': Stop on the Tala bar stops the tala and the Tanpura it started');
  await page.click('.tab[data-tab="laya"]');

  // Manjira sounds load from files
  await page.click('#talaTickToggleBtn'); await page.click('#sndList [data-pick="manjira"]');   // the sound button now opens a pop-up with the three sounds
  await page.waitForFunction(() => talaManjiraBackhandBuf && talaManjiraOtherBuf, null, { timeout: 10000 });
  ok(await page.evaluate(() => talaTickSound === 'manjira' && talaManjiraBackhandBuf.duration > 0.1), name + ': Manjira sounds load');
  await page.click('#sndList [data-pick="classic"]'); await page.evaluate(() => { const m = document.querySelector('#mdSound'); if(m && m.classList.contains('show')) closeModal('mdSound'); });

  // Keyboard: Space plays and stops, arrows change tempo (laptop)
  if (!full) {
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.keyboard.press('ArrowUp');
    ok(await page.evaluate(() => +$('#talaTempo').value === 121), name + ': Arrow Up adds 1 BPM');
    await page.keyboard.press('Space'); await page.waitForTimeout(300);
    ok(await page.evaluate(() => talaPlaying), name + ': Space plays');
    await page.keyboard.press('Space');
    ok(await page.evaluate(() => !talaPlaying), name + ': Space stops');
  }

  // Circle view, dark
  await page.click('#btnTheme');
  await page.click('#talaViewSw [data-v="circle"]');
  await page.click('#talaPlay'); if (await page.isVisible('#pvClose')) await page.click('#pvClose'); await page.waitForTimeout(1000);
  await page.evaluate(() => $('.tala-stage').scrollIntoView({ block: 'start' })); await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${name}_circle_dark.png` });
  await page.click('#talaPlay');
  await page.click('#talaViewSw [data-v="hand"]');
  await page.click('#btnTheme');

  if (full) {
    // Offline: hand pictures and Manjira come from the app's saved copy
    await page.evaluate(() => navigator.serviceWorker.ready);
    const HAND = ['img/hand4/h_00.webp', 'img/hand4/h_01.webp', 'img/hand4/h_02.webp'];   // the hand is drawn from the h_* frames now
    await until(page, async (files) => { for (const f of files) if (!(await caches.match(f))) return false; return !!(await caches.match('audio/manjira-open-v2.mp3')); }, 60000, HAND);
    await ctx.setOffline(true);
    await page.reload(); await page.waitForLoadState('domcontentloaded');
    await page.click('.tab[data-tab="laya"]');
    await page.waitForTimeout(800);
    const img = await page.evaluate(() => { const k = document.querySelector('#talaHandCanvas canvas'); if (!k) return { n: 0, ok: false }; const d = k.getContext('2d').getImageData(0, 0, k.width, k.height).data; let n = 0; for (let i = 3; i < d.length; i += 4 * 97) if (d[i] > 0) n++; return { n, ok: n > 50 }; });
    ok(img.ok, name + ': the hand picture is drawn offline', img);
    await page.click('#talaTickToggleBtn'); await page.click('#sndList [data-pick="manjira"]'); await page.evaluate(() => closeModal('mdSound'));
    await page.waitForFunction(() => talaManjiraBackhandBuf && talaManjiraOtherBuf, null, { timeout: 10000 });
    ok(true, name + ': Manjira loads offline');
    await page.click('#talaPlay'); if (await page.isVisible('#pvClose')) await page.click('#pvClose'); await page.waitForTimeout(800);
    ok(await page.evaluate(() => talaPlaying), name + ': tala plays offline');
    await page.click('#talaPlay');
    await ctx.setOffline(false);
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
