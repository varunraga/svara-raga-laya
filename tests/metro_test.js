// Metronome on the Tanpura tab and the Tanpura volume in the Tala tab.
// Run: python3 -m http.server 8765 &  then  node tests/metro_test.js [screenshotDir]
const { chromium, devices } = require('playwright');
const URL = 'http://localhost:8765/index.html';
const out = process.argv[2] || '/tmp/srl_metro';
require('fs').mkdirSync(out, { recursive: true });
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const gaps = page => page.evaluate(() => { const w = mtVoices.map(v => v.when).sort((a, b) => a - b); const g = []; for (let i = 1; i < w.length; i++) g.push(+(w[i] - w[i - 1]).toFixed(4)); return g; });
const overlap = (a, b) => a && b && !(a.bottom <= b.top || b.bottom <= a.top || a.right <= b.left || b.right <= a.left);

async function run(name, ctxOpts) {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL); await page.waitForLoadState('networkidle');
  await page.click('.tab[data-tab="svara"]');

  ok(await page.isVisible('#mtSec'), name + ': metronome shows on the Tanpura tab');
  const sizes = await page.evaluate(() => ['#mtPlay', '#mtDown', '#mtUp'].map(s => $(s).getBoundingClientRect().height));
  ok(sizes.every(h => h >= 44), name + ': metronome buttons are 44 px', sizes);
  ok(await page.evaluate(() => $('#mtBpm').value === '80' && $('#mtVol').value === '60'), name + ': starts at 80 BPM, volume 60%');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ': no sideways overflow');
  await page.locator('#mtSec').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${out}/${name}_svara.png` });

  // Play at 120: even 0.5 s
  await page.fill('#mtBpm', '120'); await page.press('#mtBpm', 'Enter');
  await page.click('#mtPlay');
  await wait(1500);
  let g = await gaps(page);
  ok(await page.evaluate(() => mtPlaying && $('#mtPlay').classList.contains('on')), name + ': Play starts it');
  ok(g.length >= 2 && g.every(x => Math.abs(x - 0.5) < 0.002), name + ': 120 BPM clicks are 0.5 s apart', g);
  ok(await page.evaluate(() => appWakeLockCount > 0), name + ': keeps the screen awake while playing');

  // Change to 60 while playing: settles at 1 s, no doubled click
  await page.fill('#mtBpm', '60'); await page.press('#mtBpm', 'Enter');
  await page.evaluate(() => { mtVoices = []; });
  await wait(2600);
  g = await gaps(page);
  ok(g.length >= 1 && g.every(x => Math.abs(x - 1) < 0.002), name + ': after changing to 60 BPM clicks are 1 s apart', g);

  // − / + buttons and holding
  await page.click('#mtUp'); ok(await page.evaluate(() => mtBpmVal === 61), name + ': + adds 1');
  await page.click('#mtDown'); ok(await page.evaluate(() => mtBpmVal === 60), name + ': − takes 1');
  const box = await page.locator('#mtUp').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await wait(1100); await page.mouse.up();
  const held = await page.evaluate(() => mtBpmVal);
  ok(held >= 64, name + ': holding + keeps raising it', held);
  await page.evaluate(() => mtSetBpm(300)); ok(await page.evaluate(() => mtBpmVal === 250 && $('#mtUp').disabled), name + ': stops at 250');
  await page.evaluate(() => mtSetBpm(5)); ok(await page.evaluate(() => mtBpmVal === 20 && $('#mtDown').disabled), name + ': stops at 20');
  await page.evaluate(() => mtSetBpm(90));

  // Laptop arrow keys
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('Shift+ArrowUp'); await page.keyboard.press('ArrowDown');
  ok(await page.evaluate(() => mtBpmVal === 95), name + ': ↑ ↓ keys change it (Shift = 5)');

  // Other tabs: floating bar, stacked with the Tanpura bar
  await page.evaluate(() => tpStart());
  await page.click('.tab[data-tab="raga"]'); await wait(450);
  let r = await page.evaluate(() => ['#mtFloatBar', '#tpFloatBar'].map(s => { const e = $(s); return getComputedStyle(e).display === 'none' ? null : e.getBoundingClientRect().toJSON(); }));
  ok(r[0] && r[1] && !overlap(r[0], r[1]), name + ': metronome and Tanpura bars both show on another tab without overlapping', r);
  ok(await page.evaluate(() => /95 BPM/.test($('#mtFloatLabel').textContent)), name + ': metronome bar shows the BPM');
  await page.screenshot({ path: `${out}/${name}_raga_bars.png` });
  await page.click('.tab[data-tab="laya"]'); await wait(450);
  r = await page.evaluate(() => ['#mtFloatBar', '#tpFloatBar', '#talaDock'].map(s => { const e = $(s); return getComputedStyle(e).display === 'none' ? null : e.getBoundingClientRect().toJSON(); }));
  ok(r[0] && (!r[1] || !overlap(r[0], r[1])) && (!r[2] || !overlap(r[0], r[2])) && (!r[1] || !r[2] || !overlap(r[1], r[2])), name + ': on the Tala tab no bars overlap', r);
  await page.screenshot({ path: `${out}/${name}_laya_bars.png` });

  // Tala and metronome take turns
  await page.click('#talaPlay'); await wait(300);
  ok(await page.evaluate(() => talaPlaying && !mtPlaying && tpPlaying), name + ': starting the Tala stops the metronome (Tanpura keeps playing)');
  await page.evaluate(() => mtStart()); await wait(200);
  ok(await page.evaluate(() => mtPlaying && !talaPlaying), name + ': starting the metronome stops the Tala');
  await page.click('#mtFloatStop'); await wait(200);
  ok(await page.evaluate(() => !mtPlaying && mtVoices.length === 0 && getComputedStyle($('#mtFloatBar')).display === 'none'), name + ': Stop on the bar stops it and nothing stays queued');

  // Tanpura volume in the Tala tab's Tanpura strip
  await page.evaluate(() => { if (!talaWithTp) $('#talaWithTp') ? $('#talaWithTp').click() : null; talaTpStripSync(); });
  const stripShown = await page.evaluate(() => getComputedStyle($('#talaTpStrip')).display !== 'none');
  if (!stripShown) await page.evaluate(() => { $('#talaTpStrip').style.display = 'flex'; });
  await page.evaluate(() => { const v = $('#talaTpVol'); v.value = 35; v.dispatchEvent(new Event('input', { bubbles: true })); });
  ok(await page.evaluate(() => $('#tpVol').value === '35' && $('#tpVolVal').textContent === '35%' && $('#talaTpVolVal').textContent === '35%'), name + ': Tala tab volume moves the Tanpura volume');
  await page.evaluate(() => { const v = $('#tpVol'); v.value = 82; v.dispatchEvent(new Event('input', { bubbles: true })); });
  ok(await page.evaluate(() => $('#talaTpVol').value === '82'), name + ': Tanpura tab volume moves the Tala tab slider');
  await page.locator('#talaTpStrip').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${out}/${name}_tala_strip.png` });
  await page.evaluate(() => tpStop());

  // Remembered after reopening
  await page.evaluate(() => { const v = $('#mtVol'); v.value = 45; v.dispatchEvent(new Event('input', { bubbles: true })); persistNow(); });
  await wait(500);
  await page.reload(); await page.waitForLoadState('networkidle');
  ok(await page.evaluate(() => mtBpmVal === 95 && $('#mtBpm').value === '95' && $('#mtVol').value === '45' && $('#talaTpVol').value === '82'), name + ': BPM, volumes remembered after reopening');

  ok(errors.length === 0, name + ': no page errors', errors);
  await browser.close();
}

(async () => {
  await run('phone', { ...devices['Pixel 7'] });
  await run('laptop', { viewport: { width: 1280, height: 800 } });
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
  process.exit(fails ? 1 : 0);
})();
