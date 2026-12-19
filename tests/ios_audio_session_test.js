// iPhone-only code: audio session calls, 16 px boxes (simulated), and that Android/desktop are never touched.
// usage: node tests/ios_audio_session_test.js <port>
const {chromium, devices} = require('playwright');
const port = process.argv[2] || 8765, URL = `http://localhost:${port}/index.html`;
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if(!c) bad++; };
const STUB = () => { window.__asLog = []; let t = 'auto';
  Object.defineProperty(navigator, 'audioSession', {get: () => ({get type(){ return t; }, set type(v){ t = v; window.__asLog.push(v); }})}); };
(async () => {
  const b = await chromium.launch({args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream']});
  // ---- iPhone ----
  let c = await b.newContext({...devices['iPhone 13'], permissions: ['microphone'], serviceWorkers: 'block'});
  await c.addInitScript(STUB);
  let p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForTimeout(1200);
  ok(JSON.stringify(await p.evaluate(() => window.__asLog)) === '["playback"]', 'iPhone: the session is set to playback at start');
  await p.click('.tab[data-tab=raga]'); await p.waitForTimeout(400);
  await p.evaluate(() => window.__asLog.length = 0); await p.evaluate(() => { window.__asLog.push('playback'); });
  await p.evaluate(() => tuStart()); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => tuOn), 'iPhone: the tuner started with the (fake) microphone');
  let log = await p.evaluate(() => window.__asLog);
  ok(log.join() === 'playback,play-and-record', 'iPhone: play-and-record is set before the microphone opens (' + log.join() + ')');
  await p.evaluate(() => tuStop()); await p.waitForTimeout(300);
  log = await p.evaluate(() => window.__asLog);
  ok(log.join() === 'playback,play-and-record,playback', 'iPhone: back to playback when the tuner stops (' + log.join() + ')');
  // microphone refused: session goes back to playback
  await p.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); });
  await p.evaluate(() => window.__asLog.length = 0);
  await p.evaluate(() => tuStart()); await p.waitForTimeout(400);
  log = await p.evaluate(() => window.__asLog);
  ok(log.join() === 'play-and-record,playback', 'iPhone: a refused microphone puts the session back to playback (' + log.join() + ')');
  ok(errs.length === 0, 'iPhone: no page errors ' + errs.join('|'));
  await c.close();
  // ---- Android: never touched ----
  c = await b.newContext({...devices['Pixel 7'], permissions: ['microphone'], serviceWorkers: 'block'});
  await c.addInitScript(STUB);
  p = await c.newPage(); await p.goto(URL); await p.waitForTimeout(1200);
  await p.click('.tab[data-tab=raga]'); await p.evaluate(() => tuStart()); await p.waitForTimeout(1500); await p.evaluate(() => tuStop()); await p.waitForTimeout(300);
  ok((await p.evaluate(() => window.__asLog)).length === 0, 'Android: the audio session is never touched');
  ok(await p.evaluate(() => IS_IOS === false), 'Android: IS_IOS is false');
  await c.close();
  // ---- iPadOS (desktop-style user agent) counts as iOS ----
  c = await b.newContext({viewport: {width: 820, height: 1180}, hasTouch: true, serviceWorkers: 'block',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'});
  await c.addInitScript(() => { Object.defineProperty(navigator, 'platform', {get: () => 'MacIntel'}); Object.defineProperty(navigator, 'maxTouchPoints', {get: () => 5}); });
  await c.addInitScript(STUB);
  p = await c.newPage(); await p.goto(URL); await p.waitForTimeout(800);
  ok(await p.evaluate(() => IS_IOS === true), 'iPad with a Mac-style user agent is treated as iOS');
  await c.close();
  // ---- the iOS CSS block, switched on by replacing its @supports line (Chromium does not know it) ----
  c = await b.newContext({...devices['iPhone 13'], serviceWorkers: 'block'});
  p = await c.newPage();
  await p.route('**/index.html', async r => { const res = await r.fetch(); let t = await res.text(); t = t.replace('@supports (-webkit-touch-callout:none){', '@media all{'); r.fulfill({response: res, body: t}); });
  await p.goto(URL); await p.waitForTimeout(1000);
  const sizes = await p.evaluate(() => ['talaRampLo','talaRampHi','talaRampRounds','talaRampBy','abRagaSearch','tuRagaSearch','tuEdName','talaSaveName'].map(id => [id, parseFloat(getComputedStyle(document.getElementById(id)).fontSize)]));
  ok(sizes.every(s => s[1] >= 16), 'iOS CSS: the 8 small boxes are 16 px ' + JSON.stringify(sizes.filter(s => s[1] < 16)));
  const ta = await p.evaluate(() => getComputedStyle(document.querySelector('.tab')).touchAction);
  ok(ta === 'manipulation', 'iOS CSS: touch-action manipulation on buttons (' + ta + ')');
  // the box that was "created later" gets 16 px when touched
  await p.evaluate(() => { const i = document.createElement('input'); i.type = 'text'; i.id = 'zz'; i.style.cssText = 'font-size:13px;position:fixed;top:10px;left:10px;z-index:999;width:100px;height:30px'; document.body.appendChild(i); });
  await p.dispatchEvent('#zz', 'pointerdown');
  ok(await p.evaluate(() => getComputedStyle(document.getElementById('zz')).fontSize) === '16px', 'a box made later is set to 16 px when touched (iPhone only)');
  await c.close();
  await b.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
