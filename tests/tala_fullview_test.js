// Tala full-screen view: opens on Play on phone, tablet and laptop; Hand / Circle switch inside it (carries back to the page);
// the circle fills the free height (bigger than the old fixed size) and nothing spills off the screen; Esc and ✕ close it.
// Run: tests/srv.sh (port 8765) then  node tests/tala_fullview_test.js [screenshotDir]
const { chromium, devices } = require('playwright');
const URL = 'http://localhost:8765/index.html';
const out = process.argv[2] || '/tmp/srl_fullview';
require('fs').mkdirSync(out, { recursive: true });
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));

async function run(name, ctxOpts, oldSize) {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL); await page.waitForLoadState('networkidle');
  await page.click('.tab[data-tab="laya"]'); await wait(300);
  await page.evaluate(() => { talaView = 'hand'; talaViewApply(); });
  await page.click('#talaPlay'); await wait(700);
  ok(await page.evaluate(() => talaPvIsOpen && $('#talaPv').classList.contains('open')), name + ': Play opens the full-screen view');
  const sw = await page.evaluate(() => ({ vis: $('#pvViewSw').getBoundingClientRect().height > 30, on: $$('#pvViewSw button.on').map(b => b.dataset.v), hand: $('#talaHandPhoto').getBoundingClientRect().height > 50, circ: $('#talaCircleWrap').getBoundingClientRect().height }));
  ok(sw.vis && sw.on.join() === 'hand' && sw.hand && sw.circ === 0, name + ': the Hand / Circle switch is in full screen, Hand chosen, only the hand shown', sw);
  const hs = await page.evaluate(() => { const m = $('#talaPv .tpv-main'); return m.scrollHeight - m.clientHeight; });
  ok(hs <= 2, name + ': hand view fits without scrolling', hs);
  const hw = await page.evaluate(() => Math.round($('#talaHandPhoto .hand-med').getBoundingClientRect().width));
  console.log('   hand picture', hw, 'px');
  await page.screenshot({ path: `${out}/${name}_hand.png` });
  await page.click('#pvViewSw button[data-v="circle"]'); await wait(500);
  const c = await page.evaluate(() => {
    const w = $('#talaCircleWrap').getBoundingClientRect(), svg = $('#talaCircle').getBoundingClientRect(), main = $('#talaPv .tpv-main');
    const kids = [...main.querySelectorAll(':scope > *')].map(e => e.getBoundingClientRect());
    return { svgW: Math.round(svg.width), handH: $('#talaHandPhoto').getBoundingClientRect().height, on: $$('#pvViewSw button.on').map(b => b.dataset.v).join(),
      page: $$('#talaViewSw button.on').map(b => b.dataset.v).join(), scroll: main.scrollHeight - main.clientHeight, bottom: Math.round(Math.max(...kids.map(k => k.bottom))), mainBottom: Math.round(main.getBoundingClientRect().bottom), vw: innerWidth };
  });
  ok(c.on === 'circle' && c.page === 'circle' && c.handH === 0, name + ': switching to Circle shows the circle, and the page switch follows', c);
  ok(c.svgW > oldSize, name + ': the circle is bigger than before (' + c.svgW + ' px, was ' + oldSize + ')', c);
  ok(c.scroll <= 2 && c.bottom <= c.mainBottom + 1 && c.svgW <= c.vw - 20, name + ': everything fits on the screen without scrolling', c);
  await wait(1500);
  await page.screenshot({ path: `${out}/${name}_circle.png` });
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await wait(200);
  await page.screenshot({ path: `${out}/${name}_circle_dark.png` });
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
  // close: Esc on laptop, ✕ elsewhere; the circle stays chosen on the page and keeps its normal size there
  if (name === 'laptop') await page.keyboard.press('Escape'); else await page.click('#pvClose');
  await wait(400);
  const back = await page.evaluate(() => ({ open: talaPvIsOpen, inStage: !!$('#talaCircleWrap').closest('.tala-stage'), handIn: !!$('#talaHandPhoto').closest('.tala-stage'), styleW: $('#talaCircleWrap').style.width, view: talaView, saved: localStorage.getItem('srl_tala_view') }));
  ok(!back.open && back.inStage && back.handIn && back.styleW === '' && back.view === 'circle' && back.saved === 'circle', name + ': closing puts hand and circle back on the page, Circle remembered', back);
  await page.evaluate(() => talaStop());
  ok(errors.length === 0, name + ': no page errors', errors);
  await browser.close();
}

(async () => {
  // old size: min(340, 88vw, max(200, 100dvh - 540))
  await run('phone', { ...devices['Pixel 7'] }, Math.min(340, 0.88 * 412, Math.max(200, 839 - 540)));
  await run('tablet', { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true }, 340);
  await run('laptop', { viewport: { width: 1366, height: 768 } }, 228);
  await run('bigscreen', { viewport: { width: 1920, height: 1080 } }, 340);
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
  process.exit(fails ? 1 : 0);
})();
