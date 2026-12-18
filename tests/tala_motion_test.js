// Tala hand motion + Manjira ring: the hand starts gliding a little before the beat and lands on it,
// sound and beat number arrive together, the Manjira ring is gone by 0.6 s, a Stop/Play never replays old beats.
// Run: python3 -m http.server 8765 &  then  node tests/tala_motion_test.js [screenshotDir]
const { chromium } = require('playwright');
const URL = 'http://localhost:8765/index.html';
const out = process.argv[2] || '/tmp/srl_motion';
require('fs').mkdirSync(out, { recursive: true });
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 420, height: 900 } })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL); await page.waitForLoadState('networkidle');
  await page.click('.tab[data-tab="laya"]');
  // use the Manjira sound and log every sound, glide start and beat-number change on one clock
  await page.evaluate(async () => {
    await talaEnsureManjiraLoaded(true); talaSetTickSound('manjira');
    window.__ev = []; const t = () => performance.now();
    const origPlay = talaManjiraPlay; window.talaManjiraPlay = function (ctx, buf, vol, when, d) { __ev.push(['sound', t() + (when - ctx.currentTime) * 1000]); return origPlay.apply(this, arguments); };   // the sound is set ahead on the audio clock: log the moment it will sound
    const c = $('#talaHandCanvas');
    new MutationObserver(ms => { for (const m of ms) if (m.attributeName === 'class' && /\b(pose|ov)\b/.test(m.target.className)) __ev.push(['pose:' + m.target.className, t()]); }).observe(c.querySelectorAll('.pose')[0].parentNode, { subtree: true, attributes: true, attributeFilter: ['class'] });
    new MutationObserver(() => __ev.push(['num:' + $('#stNum').textContent, t()])).observe($('#stNum'), { childList: true, characterData: true, subtree: true });
  });
  for (const bpm of [60, 120]) {
    await page.evaluate(b => { talaSetBpm(b); __ev.length = 0; }, bpm);
    await page.click('#talaPlay'); if (await page.isVisible('#pvClose')) await page.click('#pvClose');
    await page.waitForTimeout(bpm === 60 ? 9500 : 5000);
    await page.click('#talaPlay'); await page.waitForTimeout(150);
    const ev = await page.evaluate(() => __ev);
    const nums = ev.filter(e => e[0].startsWith('num:') && /^num:\d/.test(e[0]));
    // for each beat-number change after the 1st, find the sound and the last pose change before it
    let leads = [], snd = [];
    for (let i = 2; i < nums.length - 1; i++) {
      const T = nums[i][1];
      const s = ev.filter(e => e[0] === 'sound').reduce((b, e) => Math.abs(e[1] - T) < Math.abs(b - T) ? e[1] : b, 1e12);
      snd.push(s - T);
      const poses = ev.filter(e => e[0].startsWith('pose:') && e[1] < T + 5 && e[1] > T - 600);
      if (poses.length) leads.push(T - poses[poses.length - 1][1]);
    }
    const beat = 60000 / bpm;
    const avg = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
    console.log(`BPM ${bpm}: beats ${nums.length}, sound vs number avg ${avg(snd).toFixed(1)} ms (max ${Math.max(...snd.map(Math.abs)).toFixed(1)}), hand glide starts avg ${avg(leads).toFixed(0)} ms before the beat (n=${leads.length})`);
    ok(nums.length >= 5, `${bpm} BPM: beats played`, nums.length);
    ok(Math.max(...snd.map(Math.abs)) < 40, `${bpm} BPM: sound and beat number arrive together`, snd);
    const want = Math.max(110, Math.min(430, beat * 0.36)) * 0.6;
    ok(leads.length > 2 && Math.abs(avg(leads) - want) < 45, `${bpm} BPM: hand glide starts ~${want.toFixed(0)} ms before the beat`, avg(leads));
    const gl = await page.evaluate(() => getComputedStyle($('#talaHandCanvas')).getPropertyValue('--pms'));
    ok(parseInt(gl) === Math.round(Math.max(110, Math.min(430, beat * 0.36))), `${bpm} BPM: glide time follows tempo`, gl);
  }
  // Manjira: the strike plays as recorded; the recordings fade out by themselves; a new strike cuts the last ring short
  const ring = await page.evaluate(async () => {
    const ctx = talaCtx || (talaCtx = getSharedAudioCtx());
    const rates = ctx.sampleRate, mk = () => new OfflineAudioContext(1, Math.ceil(rates * 1.8), rates);
    const rmsOf = (d, a, b) => { let s = 0, n = 0; for (let i = Math.floor(a * rates); i < Math.floor(b * rates); i++) { s += d[i] * d[i]; n++; } return Math.sqrt(s / n); };
    const off = mk(); talaManjiraLast = null; talaManjiraPlay(off, talaManjiraOtherBuf, 1, 0.05);
    const alone = (await off.startRendering()).getChannelData(0);
    const o2 = mk(); const raw = o2.createBufferSource(); raw.buffer = talaManjiraOtherBuf; raw.connect(o2.destination); raw.start(0.05);
    const rawD = (await o2.startRendering()).getChannelData(0);
    const o3 = mk(); talaManjiraLast = null; talaManjiraPlay(o3, talaManjiraOtherBuf, 1, 0.05); talaManjiraPlay(o3, o3.createBuffer(1, 10, rates), 1, 0.30);
    const cut = (await o3.startRendering()).getChannelData(0);
    return { strikeGain: rmsOf(alone, 0.05, 0.12), strikeRaw: rmsOf(rawD, 0.05, 0.12), tail: rmsOf(alone, 1.55, 1.75), ringAlone: rmsOf(alone, 0.45, 0.6), ringCut: rmsOf(cut, 0.45, 0.6) };
  });
  console.log('ring', JSON.stringify(ring));
  ok(Math.abs(ring.strikeGain - ring.strikeRaw) / ring.strikeRaw < 0.02, 'the strike itself plays unchanged', ring);
  ok(ring.tail < 1e-3, 'the open ring has faded out by itself before 1.55 s', ring);
  ok(ring.ringCut < ring.ringAlone * 0.2, 'a new strike cuts the last ring short', ring);
  // Stop then Play right away: beats queued before Stop must not fire in the new run
  const gaps = await page.evaluate(async () => {
    talaSetBpm(200); talaStart(); await new Promise(r => setTimeout(r, 120)); talaStop(); __ev.length = 0; talaStart();
    await new Promise(r => setTimeout(r, 1700)); talaStop();
    const t = __ev.filter(e => e[0] === 'sound').map(e => e[1]); return t.slice(1).map((x, i) => Math.round(x - t[i]));
  });
  ok(gaps.length >= 3 && Math.min(...gaps) > 250, 'Stop then Play right away: beats stay evenly spaced, no leftovers from the earlier run', gaps);
  // little finger: tint stops at the knuckle like the others (screenshot)
  await page.evaluate(() => { talaSetBpm(40); talaHandShow('little', 3, false); });
  await page.waitForTimeout(600);
  await page.evaluate(() => $('.tala-stage').scrollIntoView({ block: 'start' }));
  const box = await page.locator('#talaHandPhoto').boundingBox();
  await page.screenshot({ path: out + '/little.png', clip: box });
  for (const f of ['ring', 'middle', 'index', 'thumb']) { await page.evaluate(f => talaHandShow(f, 3, false), f); await page.waitForTimeout(500); await page.screenshot({ path: out + '/' + f + '.png', clip: box }); }
  ok(errors.length === 0, 'no page errors', errors);
  await browser.close();
  console.log(fails ? 'FAILED ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
