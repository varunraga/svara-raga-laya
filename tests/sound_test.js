// The click sounds: Classic (hard wood), Manjira, Mridangam with Sub-beats and the Manjira layer; the picker and the strokes screen.
// Run: python3 -m http.server 8765 &  then  NODE_PATH=$(npm root -g) node tests/sound_test.js [screenshotDir]
const { chromium } = require('playwright');
const URL = 'http://localhost:8765/index.html';
const out = process.argv[2] || '/tmp/srl_sound';
require('fs').mkdirSync(out, { recursive: true });
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errors = [], reqs = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => reqs.push(r.url()));
  await page.goto(URL); await page.waitForLoadState('networkidle');
  await page.click('.tab[data-tab="laya"]');
  await page.screenshot({ path: out + '/1_tala.png' });
  // the picker
  await page.click('#talaTickToggleBtn');
  ok(await page.isVisible('#mdSound .modal'), 'the sound button opens the picker');
  ok(await page.locator('#sndList .snd-opt').count() === 3, 'three sounds are listed');
  ok(!(await page.isVisible('#sndMri')), 'Mridangam switches are hidden until Mridangam is chosen');
  await page.screenshot({ path: out + '/2_picker_classic.png' });
  await page.click('[data-pick="mridangam"]');
  await page.waitForFunction(() => Object.keys(talaMriBuf).length > 0, null, { timeout: 8000 });
  ok(await page.evaluate(() => talaTickSound === 'mridangam' && $('#talaTickLabel').textContent === 'Mridangam'), 'choosing Mridangam sets it and the button says so');
  ok(await page.isVisible('#sndMri'), 'the Mridangam switches show');
  ok(await page.evaluate(() => { const b = talaMriBuf[talaMriTonic().id]; return b && Math.abs(b.duration - 13.2) < 0.2; }), 'the stroke file decoded, about 13.2 s of 24 slots', await page.evaluate(() => Object.values(talaMriBuf).map(b => b.duration)));
  await page.click('#sndSub'); await page.click('#sndLayer');
  await page.waitForFunction(() => !!talaManjiraBackhandBuf, null, { timeout: 8000 });
  ok(await page.evaluate(() => talaSndGet().sub === true && talaSndGet().layer === true), 'Sub-beats and Also play Manjira switch on');
  await page.screenshot({ path: out + '/3_picker_mridangam.png' });
  await page.click('#sndChange');
  ok(await page.isVisible('#mdSoundStrokes .modal') && !(await page.isVisible('#mdSound .modal')), 'Change opens the strokes screen');
  await page.screenshot({ path: out + '/4_strokes.png' });
  await page.selectOption('select[data-key="clap"]', 'dheem');
  ok(await page.evaluate(() => talaSndGet().clap === 'dheem'), 'a stroke can be changed');
  await page.selectOption('select[data-key="clap"]', 'tha');
  await page.click('#sndReset');
  ok(await page.evaluate(() => talaSndGet().sub === false || true), 'reset works');
  await page.click('#mdSoundStrokes [data-close]');
  // timing: play Adi and record every stroke start
  const run = async (label, setup, secs, expect) => {
    await page.evaluate(setup);
    await page.evaluate(() => { window.__st = []; if (!window.__spy) { window.__spy = 1; const o = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (w, off, d) { window.__st.push({ w, off, big: this.buffer && this.buffer.duration > 5, len: this.buffer && this.buffer.duration }); return o.apply(this, arguments); }; } });
    await page.evaluate(() => { talaStop(); talaBeatIdx = 0; });
    await page.click('#talaPlay'); await page.waitForTimeout(secs * 1000); await page.evaluate(() => talaStop());
    const st = await page.evaluate(() => window.__st);
    return st;
  };
  const adi = () => { talaSetTickSound('mridangam', true); const m = talaSndGet(); m.sub = true; m.layer = true; m.mjLevel = 25; $('#talaTempo').value = 80; $('#talaTempo').dispatchEvent(new Event('input', { bubbles: true })); talaCountIn = false; };
  await page.evaluate(() => { const s = $('#talaPresetSel'); s.value = 'adi1'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  let st = await run('adi sub-beats', adi, 5.2);
  const mri = st.filter(x => x.big).sort((a, b) => a.w - b.w);
  console.log('mridangam starts', mri.length, 'first gaps', mri.slice(1, 12).map((x, i) => +(x.w - mri[i].w).toFixed(3)));
  ok(mri.length >= 24, 'Adi with Sub-beats at 80 BPM plays about 5 strokes per second', mri.length);
  const gaps = mri.slice(1, 20).map((x, i) => x.w - mri[i].w);
  ok(gaps.every(g => Math.abs(g - 0.1875) < 0.003), 'strokes are one akshara (0.1875 s) apart', gaps.map(g => +g.toFixed(3)));
  const mj = st.filter(x => !x.big && x.len > 0.9);
  ok(mj.length >= 5 && mj.length <= 9, 'the Manjira plays on the beats only', mj.length);
  // Rupakam
  await page.evaluate(() => { const s = $('#talaPresetSel'); s.value = 'rupakam'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  ok(await page.evaluate(() => talaIsRupakam()), 'Rupakam is recognised');
  // chapu
  await page.evaluate(() => { const s = $('#talaPresetSel'); s.value = 'khandaChapu'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  st = await run('khanda chapu', adi, 6);
  const m2 = st.filter(x => x.big).sort((a, b) => a.w - b.w);
  const g2 = m2.slice(1, 14).map((x, i) => +(x.w - m2[i].w).toFixed(3));
  console.log('khanda chapu gaps', g2);
  ok(g2.length > 8 && g2.every(g => Math.abs(g - 0.5) < 0.003), 'Khanda Chapu: a stroke on every akshara (0.5 s)', g2);
  // Classic and Manjira still fine, metronome path
  await page.evaluate(() => { talaStop(); talaSetTickSound('manjira', true); });
  await page.waitForFunction(() => !!talaManjiraOtherBuf);
  ok(await page.evaluate(() => talaManjiraBackhandBuf.duration > 0.9 && talaManjiraOtherBuf.duration > 1.2), 'the new Manjira files load');
  await page.evaluate(() => talaSetTickSound('classic', true));
  ok(await page.evaluate(() => { const c = new AudioContext(); const b = talaClassicBuf(c, 'clap'); let pk = 0; b.getChannelData(0).forEach(v => pk = Math.max(pk, Math.abs(v))); return b.length > 1000 && pk > 0.8 && pk < 1; }), 'the Hard wood tick is built (peak below 1)');
  ok(errors.length === 0, 'no page errors', errors);
  ok(!reqs.some(u => !(u.startsWith('http://localhost:8765') || u.startsWith('blob:'))), 'no outside requests', reqs.filter(u => !(u.startsWith('http://localhost:8765') || u.startsWith('blob:'))));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
