// Abhyasa: up-and-down plays the upper Sa twice, the Find a lesson box, svara labels, Violin only on the practice page,
// the same short bar everywhere, the lit scale note follows the sound. Run: NODE_PATH=$(npm root -g) node tests/ab_find_scale_test.js 8765
const { chromium } = require('playwright');
const port = process.argv[2] || '8765', URL = 'http://localhost:' + port + '/index.html';
let bad = 0; const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' ' + JSON.stringify(x))); if (!c) bad++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch(); const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(URL); await wait(2000);
  await page.evaluate(() => { document.querySelectorAll('button').forEach(b => { if (b.textContent.trim() === 'OK' && b.offsetParent) b.click(); }); document.querySelector('.nav [data-tab="abhyasa"]').click(); }); await wait(400);
  // find box
  await page.click('#abFind'); await wait(200);
  ok(await page.evaluate(() => document.querySelectorAll('.ab-fi').length) === new Set([...await page.$$eval('#abHome .ab-n', e => e.map(x => x.dataset.t + x.dataset.n))]).size, 'tapping the box lists every lesson');
  await page.fill('#abFind', 'zzz'); ok(await page.evaluate(() => !!document.querySelector('.ab-fno')), 'no match says so');
  await page.fill('#abFind', 'sarali 4'); const m = await page.evaluate(() => [...document.querySelectorAll('.ab-fi')].map(x => x.textContent));
  ok(m.includes('Sarali varisai 4') && !m.includes('Sarali varisai 5'), 'typing narrows the list', m);
  await page.click('.ab-fi'); await wait(500);
  ok(await page.evaluate(() => !document.querySelector('#abLesson').hidden && document.querySelector('#abLessonTitle').textContent === 'Sarali varisai 4'), 'tapping a lesson opens it');
  // settings page
  ok(await page.evaluate(() => getComputedStyle(document.getElementById('abVbBtn')).display) === 'none', 'no Violin button on the settings page');
  ok(await page.evaluate(() => [...document.querySelectorAll('#abSetup .ab-grp h3')].map(h => h.textContent).join('|')) === 'Raga and Sa|Speed|Tempo|Repeat|When the song repeats|How you practise|Sound|Advanced', 'headed groups, Tempo apart from Speed (and the repeat card for songs)');
  // scale: up and down plays the upper Sa twice
  const seq = await page.evaluate(() => { const rec = []; const o = window.tuNoteTo; window.tuNoteTo = (t, ...a) => { rec.push(t); return o(t, ...a); }; abScaleStart('both'); const r = rec.slice(); abScaleStop(); window.tuNoteTo = o; return r.join(' '); });
  ok(/S' S' /.test(seq), 'up and down: upper Sa heard again as coming down starts', seq);
  await page.evaluate(() => abScaleStart('both')); await wait(900);
  ok(await page.evaluate(() => !!document.querySelector('#abScale .now')), 'a scale note is lit while it plays');
  await page.evaluate(() => abScaleStop());
  // practice page
  await page.click('#abPlay'); await wait(700);
  const h1 = await page.evaluate(() => Math.round(document.getElementById('abBar').getBoundingClientRect().height));
  ok(await page.evaluate(() => getComputedStyle(document.getElementById('abVbBtn')).display) !== 'none', 'Violin button shows on the practice page');
  await page.click('#abVbBtn'); await wait(600);
  const h2 = await page.evaluate(() => Math.round(document.getElementById('abBar').getBoundingClientRect().height));
  ok(h1 === h2 && h1 < 125, 'bar is the same short height with the violin board open or closed', { h1, h2 });
  ok(await page.evaluate(() => /^Note 1, /.test(document.querySelector('#abRunTrk .rn-s').getAttribute('aria-label') || '')), 'svara buttons have labels');
  ok(errs.length === 0, 'no page errors', errs);
  await browser.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
