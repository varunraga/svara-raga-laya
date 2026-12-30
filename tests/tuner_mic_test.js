// Fake microphone: Chrome plays tests/audio/fake_mic.wav as the microphone, so the tuner goes through
// the real permission and getUserMedia path. Make the file with: python3 tests/make_fake_mic.py
// Run: python3 -m http.server 8765 &  then  node tests/tuner_mic_test.js
const { chromium, devices } = require('playwright');
const path = require('path');
const WAV = path.resolve(__dirname, 'audio/fake_mic.wav');
if (!require('fs').existsSync(WAV)) require('child_process').execFileSync('python3', [path.resolve(__dirname, 'make_fake_mic.py'), WAV]);   // made on demand, not kept in the repo
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + WAV, '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ ...devices['Pixel 7'], permissions: ['microphone'] });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(require('./noblock'));
  await page.goto('http://localhost:8765/index.html'); await page.waitForLoadState('networkidle');
  await page.click('.tab[data-tab="raga"]'); await page.waitForTimeout(300); await page.evaluate(() => tfOpen('gauge')); await page.waitForTimeout(300);
  await page.click('#tuStart');
  await page.waitForFunction(() => tuOn, null, { timeout: 10000 });
  ok(await page.evaluate(() => $('#tuStart').textContent === 'Stop tuner' && tuOwnStream), 'Tuner on opens the microphone');
  // collect 18 s (the file loops every 8 s)
  const seen = await page.evaluate(() => new Promise(res => { const log = []; const iv = setInterval(() => log.push({ s: tuState.state, n: tuState.note, o: tuState.octave, d: tuState.dev, str: tuState.string, sd: tuState.stringDev, big: $('#tuBig').textContent }), 50); setTimeout(() => { clearInterval(iv); res(log); }, 18000); }));
  const pa = seen.filter(x => x.s === 'note' && x.n === 7 && x.o === 0);
  const ga = seen.filter(x => x.s === 'note' && x.n === 4 && x.o === 1);
  const med = a => { const v = a.slice().sort((p, q) => p - q); return v[v.length >> 1]; };
  ok(pa.length > 40 && Math.abs(med(pa.map(x => x.d)) + 18) < 1.5, 'Pa string 18 cents flat reads about -18', { n: pa.length, med: pa.length && +med(pa.map(x => x.d)).toFixed(2) });
  const names = await page.evaluate(() => TU_STRINGS.map(t => t.name));   // the order depends on the tuning (default Sa Pa Sa Pa)
  ok(pa.length && pa.filter(x => names[x.str] === 'Pa').length / pa.length > 0.95, 'the string helper names the Pa string');
  ok(ga.length > 40 && Math.abs(med(ga.map(x => x.d))) < 1.5 && ga.every(x => x.big === 'Ga3'), 'tara Ga3 with vibrato reads in tune as Ga3', { n: ga.length, med: ga.length && +med(ga.map(x => x.d)).toFixed(2) });
  const wrong = seen.filter(x => x.s === 'note' && !((x.n === 7 && x.o === 0) || (x.n === 4 && x.o === 1)));
  ok(wrong.length <= 3, 'no wrong notes in between (at most a frame or two while a note starts)', wrong.slice(0, 5));
  ok(seen.some(x => x.s === 'listening'), 'room noise alone shows Listening');
  // the phone takes the microphone away (it goes silent): the tuner reconnects it by itself and reads again
  const oldStream = await page.evaluate(() => { window.__old = tuStream; tuStream.getAudioTracks().forEach(t => t.stop()); return true; });
  await page.waitForTimeout(1000);
  const during = await page.evaluate(() => tuState.state);
  await page.waitForFunction(() => tuOn && tuStream && tuStream !== window.__old, null, { timeout: 12000 });
  ok(true, 'when the microphone goes silent, the tuner reconnects it by itself (' + during + ')');
  await page.waitForFunction(() => tuState.state === 'note', null, { timeout: 12000 });
  ok(await page.evaluate(() => tuState.state === 'note' && tuOn), 'and it reads notes again after reconnecting');
  await page.click('#tuStart');
  ok(await page.evaluate(() => !tuOn && $('#tuStart').textContent === 'Start tuner'), 'Tuner off closes the microphone');
  ok(errors.length === 0, 'no page errors', errors);
  await browser.close();
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
})();
