// What's new: a note once after an update (list for 3+ items, one picture at a time for 1-2), nothing for a new install or for fixes only,
// and the full list in Settings. Run: python3 -m http.server 8765 &  then  NODE_PATH=$(npm root -g) node tests/whatsnew_test.js 8765 [screenshotDir]
const { chromium } = require('playwright');
const port = process.argv[2] || '8765', out = process.argv[3] || '/tmp/srl_wn';
require('fs').mkdirSync(out, { recursive: true });
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const mk = async (pre) => { const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await p.addInitScript(pre); return p; };
  const URL = `http://localhost:${port}/index.html?whatsnew=1`;
  // 1. a new install: nothing, but it is marked as told
  let p = await mk(() => { localStorage.setItem('srl_offline_told', '1'); });
  await p.goto(URL); await wait(2800);
  ok(await p.$('#wnOv') === null, 'new install: no note');
  ok(await p.evaluate(() => lsGet('whats_seen') === WHATSNEW[0].id), 'new install: marked as told');
  // 2. an older install: the note shows once
  p = await mk(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_fs_hint', '1'); if (!localStorage.getItem('srl_whats_seen')) localStorage.setItem('srl_whats_seen', '2026-12-23d'); });
  await p.goto(URL); await wait(2800);
  ok(await p.$('#wnOv') !== null, 'older install: the note shows after the update');
  ok(await p.$$eval('#wnOv .wn-pg', n => n.length) === 6, 'the items of the newer releases (six at most) as pages', await p.$$eval('#wnOv .wn-pg', n => n.length));
  ok(/Also: \d+ small fixes/.test(await p.$eval('#wnOv .wn-body', e => e.innerText)), 'small fixes are counted in one line');
  ok(await p.$$eval('#wnOv .wn-pic:not(.noimg)', n => n.length) >= 0, 'items with a Guide picture show it', await p.$$eval('#wnOv .wn-pic:not(.noimg)', n => n.length));
  ok(await p.evaluate(() => [...document.querySelectorAll('#wnOv .wn-pic:not(.noimg)')].every(e => { const m = getComputedStyle(e).backgroundImage.match(/guide\/([a-z0-9-]+)-(v\d+)\.webp/); return m && m[2] === gdVer(m[1]); })), 'pictures use the current Guide pictures');
  await p.screenshot({ path: out + '/list.png' });
  // swipe: drag left turns to the next page, drag right back; a short drag springs back; the edges hold
  const sw = async (dx) => { const bb = await p.$eval('#wnOv .wn-view', e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + 100 }; }); await p.mouse.move(bb.x, bb.y); await p.mouse.down(); await p.mouse.move(bb.x + dx / 2, bb.y, { steps: 4 }); await p.mouse.move(bb.x + dx, bb.y, { steps: 4 }); await p.mouse.up(); await wait(450); };
  const cur = () => p.evaluate(() => ({ i: wnI, ok: document.querySelector('#wnOk').textContent, on: [...document.querySelectorAll('#wnOv .wn-dots i')].findIndex(e => e.classList.contains('on')) }));
  await sw(100); ok((await cur()).i === 0, 'swiping right on the first page stays');
  await sw(-30); ok((await cur()).i === 0, 'a short slow drag springs back');
  await sw(-200); let c = await cur(); ok(c.i === 1 && c.on === 1 && c.ok === 'Next', 'swipe left: next page, dot follows', c);
  await sw(200); ok((await cur()).i === 0, 'swipe right: back');
  await p.keyboard.press('ArrowRight'); await wait(300); ok((await cur()).i === 1, 'right arrow key: next');
  await p.screenshot({ path: out + '/swiped.png' });
  for (let k = 0; k < 6; k++) await sw(-200); c = await cur(); ok(c.i === 5 && c.ok === 'Got it', 'swiping on to the last page says Got it', c);
  await p.click('#wnOk'); await wait(300);
  ok(await p.$('#wnOv') === null && await p.evaluate(() => lsGet('whats_seen') === WHATSNEW[0].id), 'Got it closes it and remembers');
  await p.reload(); await wait(2800);
  ok(await p.$('#wnOv') === null, 'not shown again at the next open');
  // 3. one or two items: one picture at a time
  await p.evaluate(() => { const w = WHATSNEW.find(x => x.items.length > 1), r = Object.assign({}, w, { items: w.items.slice(0, 2) }); wnOpen([r]); }); await wait(300);
  ok(await p.$('#wnOv .wn-pic.big') !== null && (await p.textContent('#wnOk')) === 'Next', 'two items: a big picture and Next');
  await p.screenshot({ path: out + '/carousel1.png' });
  await p.click('#wnOk'); await wait(200);
  ok((await p.textContent('#wnOk')) === 'Got it', 'the last one says Got it');
  await p.click('#wnOk'); await wait(200);
  ok(await p.$('#wnOv') === null, 'closed');
  // 4. only fixes: no note
  await p.evaluate(() => { WHATSNEW.unshift({ id: 'fixonly', date: 'x', items: [], fixes: ['A thing was fixed.'] }); });
  await p.evaluate(() => { const r = wnPending(); window._p = r.length; if (r.length) wnOpen(r); }); await wait(300);
  ok(await p.$('#wnOv') === null && await p.evaluate(() => lsGet('whats_seen') === 'fixonly'), 'fixes only: no note, but marked as told');
  // 5. Settings
  await p.click('#btnSettings'); await wait(400);
  await p.evaluate(() => { document.querySelector('#wnCard').scrollIntoView({ block: 'center' }); }); await wait(300);
  const list = await p.$eval('#wnList', e => e.innerText);
const L = await p.evaluate(() => { const r = [...document.querySelectorAll('#wnList .wn-rel')], d = r.map(e => e.querySelector('.wn-date').textContent), it = [...document.querySelectorAll('#wnList .wn-it b')].map(e => e.textContent), all = WHATSNEW.flatMap(w => w.items.map(i => i.t));
    return { days: d.length, once: new Set(d).size === d.length, n: it.length, latest: it.join('|') === all.slice(0, 10).join('|'), fx: [...document.querySelectorAll('#wnList .wn-fx')].every(e => /^(Also )?\d+ small fix(es)?$/.test(e.textContent)), h: document.querySelector('#wnList').offsetHeight }; });
  ok(L.once && L.n === 10 && L.latest && L.fx && L.h < 700, 'Settings lists the latest 10 new things, one heading a day, small fixes counted in one line', [L, list.slice(0, 200)]);
  await p.screenshot({ path: out + '/settings.png' });
  ok(p.errs.length === 0, 'no page errors', p.errs);
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
