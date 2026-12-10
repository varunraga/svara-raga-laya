// Long tala (44 real beats, 176 strikes): the full-screen ribbon and moving row, the circle with one arc per anga, the name above the circle,
// the BPM typed in the full-screen bar; and a short tala keeps its boxes.
// Run: python3 -m http.server 8765 &  then  node tests/tala_long_test.js [screenshotDir]
const { chromium, devices } = require('playwright');
const URL = 'http://localhost:8765/index.html';
const out = process.argv[2] || '/tmp/srl_long';
require('fs').mkdirSync(out, { recursive: true });
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL); await page.waitForLoadState('networkidle');
  await page.click('.tab[data-tab="laya"]');
  // build a long tala: 2 Laghu + 2 Dhrutam, sankeerna jaati, kalai 2, mishra nadai
  const n = await page.evaluate(() => {
    talaJaati = 'sankeerna'; $('#talaJaati').value = 'sankeerna'; talaKalai = 2; talaNadai = 'mishra';
    talaAngas = ['laghu', 'laghu', 'dhruta', 'dhruta'].map(t => ({ type: t, kalai: 2, nadai: 'mishra' }));
    talaEdit(); renderTalaSequence(); return talaCurrentBeats().length;
  });
  console.log('beats', n); ok(n > 100, 'long tala built', n);
  await page.evaluate(() => { talaSetBpm(250); talaView = 'circle'; talaViewApply(); });
  await page.waitForTimeout(300);
  await page.locator('#talaCircleWrap').scrollIntoViewIfNeeded();
  await page.screenshot({ path: out + '/circle_idle.png' });
  const idle = await page.evaluate(() => ({ name: $('#tcName').textContent, main: $('#tcMain').textContent, arcs: document.querySelectorAll('#talaCircle .tc-ag').length, segs: document.querySelectorAll('#talaCircle .tc-seg').length, nameH: $('#tcName').getBoundingClientRect().height, nameW: $('#tcName').getBoundingClientRect().width, wrapW: $('#talaCircleWrap').getBoundingClientRect().width }));
  ok(idle.arcs === 4 && idle.segs === 0, 'circle: one arc per anga, no per-beat segments', idle);
  ok(idle.name.length > 5 && idle.nameH < 40, 'circle: name above the circle, at most two lines', idle);
  ok(/beats/.test(idle.main), 'circle: centre shows the beat count', idle.main);
  const textsIn = await page.evaluate(() => [...document.querySelectorAll('#talaCircle text')].map(t => { const b = t.getBBox(); return [t.textContent, Math.round(b.x), Math.round(b.x + b.width)]; }));
  ok(textsIn.every(t => t[1] >= 0 && t[2] <= 400), 'circle: every label sits inside the picture', textsIn);
  // play, open full screen
  await page.click('#talaPlay'); await page.waitForTimeout(300);
  if (!(await page.isVisible('#pvClose'))) await page.evaluate(() => talaPvOpenView());
  await page.waitForTimeout(6500);
  await page.screenshot({ path: out + '/full_circle.png' });
  const prog = await page.evaluate(() => ({ p: [...document.querySelectorAll('#talaCircle .tc-ap')].map(p => !!p.getAttribute('d')), main: $('#tcMain').textContent }));
  ok(prog.p[0] === true, 'circle: first anga fills as it plays', prog);
  await page.evaluate(() => { talaView = 'hand'; talaViewApply(); }); await page.waitForTimeout(300);
  // pause between beats: drive the strip directly for a stable shot
  await page.evaluate(() => { talaStop(); }); await page.waitForTimeout(600);
  await page.evaluate(() => { talaPvOpenView(); talaPvBuildStrip(); talaPvStripActive(28); });
  await page.waitForTimeout(300);
  await page.screenshot({ path: out + '/full_strip.png' });
  const st = await page.evaluate(() => ({ tiles: document.querySelectorAll('#pvWin .tpv-wt').length, now: [...document.querySelectorAll('#pvWin .tpv-wt.now')].map(x => x.textContent), text: $('#pvSt').textContent, boxes: document.querySelectorAll('#pvStrip .tpv-t').length, bars: document.querySelectorAll('#pvStrip .tpv-rs').length, ow: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, fill0: $('#pvStrip .tpv-rs i').style.width }));
  ok(st.boxes === 0 && st.bars === 4, 'strip: bars instead of 44 boxes', st);
  ok(st.tiles === 11 && st.now.join() === '8', 'strip: 11 boxes in the row with beat 8 marked (strike 29 is in beat 8)', st);
  ok(/Laghu 1 · beat 8 of 18/.test(st.text) && /8 of 44/.test(st.text), 'strip: line says where you are', st.text);
  ok(st.ow <= st.cw, 'no sideways overflow', st);
  await page.evaluate(() => talaPvStripActive(170));
  const st2 = await page.evaluate(() => ({ now: [...document.querySelectorAll('#pvWin .tpv-wt')].map(x => x.textContent + (x.classList.contains('next') ? 'n' : '')), text: $('#pvSt').textContent }));
  ok(/Dhrutam 2 · beat 3 of 4/.test(st2.text) && /43 of 44/.test(st2.text), 'strip: later anga is numbered', st2);
  console.log(JSON.stringify(st2.now));
  // BPM typed in the full-screen bar
  const bpm = await page.evaluate(async () => {
    const i = $('#pvBpmIn'); const r = {}; i.focus(); i.value = '100'; i.dispatchEvent(new Event('change', { bubbles: true })); r.set = $('#talaTempo').value;
    i.value = 'abc'; i.dispatchEvent(new Event('change', { bubbles: true })); r.bad = $('#talaTempo').value + '/' + i.value;
    i.value = '999'; i.dispatchEvent(new Event('change', { bubbles: true })); r.max = $('#talaTempo').value;
    $('#pvPlus').click(); r.plus = $('#pvBpmIn').value; return r;
  });
  ok(bpm.set === '100' && bpm.bad === '100/100' && bpm.max === '250', 'BPM box: typing sets it, junk is ignored, capped at 250', bpm);
  ok(bpm.plus === '250', 'BPM box follows the + button', bpm);
  await page.screenshot({ path: out + '/full_bar.png' });
  await page.evaluate(() => { talaPvClose(false); }); await page.waitForTimeout(600);
  // a short tala keeps its boxes
  const short = await page.evaluate(() => { talaAngas = ['laghu', 'dhruta', 'dhruta'].map(t => ({ type: t, kalai: 1, nadai: 'normal' })); talaJaati = 'chatushra'; $('#talaJaati').value = 'chatushra'; talaKalai = 1; talaNadai = 'normal'; talaEdit(); renderTalaSequence(); talaPvOpenView(); talaPvBuildStrip(); talaPvStripActive(2);
    return { boxes: document.querySelectorAll('#pvStrip .tpv-t').length, long: $('#pvStrip').classList.contains('long'), segs: document.querySelectorAll('#talaCircle .tc-seg').length, nums: document.querySelectorAll('#talaCircle .tc-num').length }; });
  ok(short.boxes === 8 && !short.long && short.segs === 8, 'short tala: one box and one segment per beat as before', short);
  await page.screenshot({ path: out + '/short_full.png' });
  ok(errors.length === 0, 'no page errors', errors);
  await browser.close(); console.log(fails ? 'FAILED ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
