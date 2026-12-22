// The Guide, the ? buttons, About in Settings and the welcome tour.  Run: python3 -m http.server 8765 &  then  node tests/guide_test.js [dir]
const { chromium } = require('playwright');
const URL = 'http://localhost:8765/index.html';
const out = process.argv[2] || '/tmp/srl_guide'; require('fs').mkdirSync(out, { recursive: true });
let fails = 0; const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const vis = sel => page.$eval(sel, e => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0).catch(() => false);
  const shot = n => page.screenshot({ path: `${out}/${n}.png` });
  // tour is skipped in automatic browsers
  await page.goto(URL); await page.waitForLoadState('networkidle'); await wait(1200);
  ok(!(await page.$eval('#tour', e => e.classList.contains('show'))), 'no welcome tour in an automatic browser');
  // header ? opens the Guide home
  ok(await vis('#btnGuide'), 'the ? button is in the header');
  await page.click('#btnGuide'); await wait(300);
  ok(await page.$eval('#guide', e => e.classList.contains('show')), 'header ? opens the Guide');
  const tiles = await page.$$eval('#gdBody [data-sec] b', a => a.map(x => x.textContent));
  ok(tiles.join('|') === 'Quick start|Svara|Raga|Laya|Abhyasa|Settings and tips|About', 'Guide home lists the sections', tiles);
  await shot('home');
  await page.click('.gd-t2[data-sec="raga"]'); await wait(400);
  ok(await page.$eval('#gdTitle', e => e.textContent) === 'Raga', 'a section opens');
  const imgs = await page.$$eval('#gdBody img.gd-img', a => a.map(i => i.getAttribute('src')));
  ok(imgs.length >= 4, 'Raga section has pictures', imgs);
  await page.evaluate(() => document.querySelectorAll('#gdBody img').forEach(i => i.loading = 'eager')); await wait(800);
  ok(await page.$$eval('#gdBody img.gd-img', a => a.every(i => i.complete && i.naturalWidth > 0)), 'all pictures load');
  await shot('raga');
  await page.evaluate(() => { document.querySelector('#gdScroll').scrollTop = 1400; }); await wait(300); await shot('raga_mid');
  // chips jump between sections
  await page.click('.gd-strip button[data-sec="laya"]'); await wait(300);
  ok(await page.$eval('#gdTitle', e => e.textContent) === 'Laya', 'section chips jump to another section');
  // Back: section -> home -> close
  await page.click('#gdBack'); await wait(150);
  ok(await page.$eval('#gdTitle', e => e.textContent) === 'Guide', 'Back goes from a section to the Guide home');
  await page.click('#gdBack'); await wait(150);
  ok(!(await page.$eval('#guide', e => e.classList.contains('show'))), 'Back on the home closes the Guide');
  // per-tab ? opens that tab's section
  for (const [t, title] of [['svara', 'Svara'], ['raga', 'Raga'], ['laya', 'Laya'], ['abhyasa', 'Abhyasa']]) {
    await page.click(`.tab[data-tab="${t}"]`); await wait(250);
    ok(await vis(`#pane${t[0].toUpperCase() + t.slice(1)} .gq`), `${t}: the ? on the tab picture shows`);
    await page.click(`#pane${t[0].toUpperCase() + t.slice(1)} .gq`); await wait(250);
    ok(await page.$eval('#gdTitle', e => e.textContent) === title, `${t}: its ? opens the ${title} section`);
    await page.click('#gdClose'); await wait(150);
  }
  // Try it
  await page.click('.tab[data-tab="svara"]'); await page.click('#btnGuide'); await page.click('.gd-t2[data-sec="raga"]');
  await page.click('[data-try="2.0"]'); await wait(500);
  ok(!(await page.$eval('#guide', e => e.classList.contains('show'))) && await page.$eval('#paneRaga', e => e.classList.contains('on')), '"Open the Tuner" closes the Guide and goes to the Raga tab');
  await page.click('#btnGuide'); await page.click('.gd-t2[data-sec="raga"]'); await page.click('.gd-try:has-text("Open Sadhana")'); await wait(500);
  ok(await page.$eval('#tuViewSeg button:nth-child(2)', e => e.getAttribute('aria-pressed') === 'true' || e.classList.contains('on') || e.getAttribute('aria-selected') === 'true'), '"Open Sadhana" switches to Sadhana');
  // Android back button closes the Guide
  await page.click('#btnGuide'); await wait(200);
  await page.goBack().catch(() => {}); await wait(400);
  ok(!(await page.$eval('#guide', e => e.classList.contains('show'))), 'the phone Back button closes the Guide');
  // Settings: About
  await page.click('#btnSettings'); await wait(300);
  ok(await page.$eval('#mdSettings', e => /Made by Varun M Kaginagolli/.test(e.textContent)), 'Settings has the About line');
  await page.click('#btnAbout'); await wait(300);
  ok(await page.$eval('#guide', e => e.classList.contains('show')) && !(await page.$eval('#mdSettings', e => e.classList.contains('show'))), '"Open the Guide" in Settings opens the Guide');
  await page.click('.gd-row[data-sec="about"]'); await wait(300);
  ok(await page.evaluate(() => { const t = document.querySelector('#gdBody').textContent; return /Made by Varun M Kaginagolli/.test(t) && t.includes(BUILD); }), 'About page has the name and the current build');
  await shot('about');
  await page.click('#gdTourBtn'); await wait(300);
  ok(await page.$eval('#tour', e => e.classList.contains('show')) && !(await page.$eval('#guide', e => e.classList.contains('show'))), '"Show the welcome tour again" opens the tour');
  // tour walk
  const heads = [];
  for (let i = 0; i < 5; i++) { heads.push(await page.$eval('#trH', e => e.textContent)); await shot('tour' + i); if (i < 4) await page.click('#trNext'); }
  ok(heads.join('|') === 'Welcome to Svara Raga Laya|Svara|Raga|Laya|Abhyasa', 'five tour cards', heads);
  ok(await page.$eval('#trNext', e => e.textContent) === 'Start' && !(await vis('#trSkip')), 'last card says Start and has no Skip');
  await page.click('#trBack'); ok(await page.$eval('#trH', e => e.textContent) === 'Laya', 'Back goes to the previous card');
  await page.click('#trNext'); await page.click('#trNext');
  ok(!(await page.$eval('#tour', e => e.classList.contains('show'))), 'Start closes the tour');
  ok(await page.evaluate(() => localStorage.getItem('srl_tour_seen') === '1'), 'the tour is remembered as seen');
  // first launch for a real person: tour appears once, only after ?tour=1 here
  const p2 = await ctx.newPage(); await p2.goto(URL + '?tour=1'); await p2.waitForLoadState('networkidle'); await wait(1200);
  ok(!(await p2.$eval('#tour', e => e.classList.contains('show'))), 'a tour already seen does not come back');
  await p2.evaluate(() => localStorage.removeItem('srl_tour_seen')); await p2.reload(); await wait(1500);
  ok(await p2.$eval('#tour', e => e.classList.contains('show')), 'first launch shows the tour');
  await p2.click('#trSkip'); await wait(200);
  ok(!(await p2.$eval('#tour', e => e.classList.contains('show'))) && await p2.evaluate(() => localStorage.getItem('srl_tour_seen') === '1'), 'Skip closes it for good');
  // dark theme look
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await page.click('#btnGuide'); await page.click('.gd-t2[data-sec="svara"]'); await wait(500); await shot('dark_svara');
  ok(errors.length === 0, 'no page errors', errors.slice(0, 3));
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
