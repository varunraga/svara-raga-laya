// Batch 1 checks: Svara banner, icons, contrast, swipe between tabs, Tala remembers its setup,
// Enter saves, deleted patterns purged, second copy restores lost data, Share pattern links.
// Run: python3 -m http.server 8765 &  then  node tests/batch1_test.js [screenshotDir]
const until = require('./until');
const { chromium, devices } = require('playwright');
const fs = require('fs');
const URL = 'http://localhost:8765/index.html';
const out = process.argv[2] || '/tmp/srl_b1';
fs.mkdirSync(out, { recursive: true });
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };

async function swipe(page, x1, x2, y, steps = 8, ms = 180) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y }] });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x1 + (x2 - x1) * i / steps, y: y + (typeof x2 === 'object' ? 0 : 0) }] });
    await page.waitForTimeout(ms / steps);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(350);
  await cdp.detach();
}
async function vswipe(page, x, y1, y2) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y1 }] });
  for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + i * 3, y: y1 + (y2 - y1) * i / 8 }] }); await page.waitForTimeout(20); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(350); await cdp.detach();
}
const tab = page => page.evaluate(() => document.querySelector('.pane.on').dataset.pane);

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL); await page.waitForLoadState('networkidle');

  // 16, 13, 12
  ok(await page.evaluate(() => { const i = document.querySelector('#paneSvara .banner'); return i.complete && i.naturalWidth > 0 && /banner-svara4-/.test(i.currentSrc); }), 'Svara banner is the new full-picture banner');
  await page.screenshot({ path: `${out}/svara_banner.png` });
  const man = await page.evaluate(async () => (await (await fetch('manifest.webmanifest')).json()).icons.map(i => i.src));
  ok(man.every(s => s.endsWith('.webp') && s.includes('srl-')), 'app icons are the new SRL icons, in WebP', man);
  ok(await page.evaluate(() => { const l = document.querySelector('.logo'); return l.complete && l.naturalWidth > 0 && /srl-app-logo/.test(l.src) && /srl-app-apple-touch/.test(document.querySelector('link[rel=apple-touch-icon]').href) && /srl-app-favicon/.test(document.querySelector('link[rel=icon]').href); }), 'title-bar logo, iPhone icon and browser-tab icon are the crest');
  const iconBytes = await page.evaluate(async (srcs) => { let t = 0; for (const s of srcs.concat(['icons/srl-app-apple-touch-v4.png', 'icons/srl-app-favicon-32-v4.png', 'icons/srl-app-favicon-48-v4.png'])) { const r = await fetch(s); t += (await r.arrayBuffer()).byteLength; } return t; }, man);
  ok(iconBytes < 220 * 1024, 'all icons together ' + Math.round(iconBytes / 1024) + ' KB (was 1,075 KB before WebP)');
  ok(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--mut').trim().toUpperCase() === '#3B3934'), 'helper text is darker in light mode (darker still since 10 Dec)');

  // 17: swipe between tabs
  await page.evaluate(() => go('svara'));
  await swipe(page, 300, 80, 262); ok(await tab(page) === 'raga', 'swipe left: Svara -> Raga');
  await swipe(page, 300, 80, 262); ok(await tab(page) === 'laya', 'swipe left: Raga -> Laya');
  await swipe(page, 300, 80, 262); ok(await tab(page) === 'abhyasa', 'swipe left: Laya -> Abhyasa');
  await swipe(page, 300, 80, 262); ok(await tab(page) === 'abhyasa', 'swipe left on the last tab stays on Abhyasa');
  await swipe(page, 80, 300, 262); ok(await tab(page) === 'laya', 'swipe right: Abhyasa -> Laya');
  await swipe(page, 80, 300, 262); ok(await tab(page) === 'raga', 'swipe right: Laya -> Raga');
  await swipe(page, 120, 160, 262, 8, 600); ok(await tab(page) === 'raga', 'a short slow sideways drag does not switch');
  await swipe(page, 10, 300, 262); ok(await tab(page) === 'raga', 'a swipe starting at the screen edge is left to the phone (back gesture)');
  await swipe(page, 80, 300, 262); ok(await tab(page) === 'svara', 'swipe right: Raga -> Svara');
  await vswipe(page, 200, 600, 250); ok(await tab(page) === 'svara', 'scrolling up and down never switches tabs');
  const vol = await page.evaluate(() => { const r = $('#tpVol').getBoundingClientRect(); window.scrollTo(0, r.top + scrollY - 300); const r2 = $('#tpVol').getBoundingClientRect(); return { y: r2.top + r2.height / 2, v: $('#tpVol').value }; });
  await swipe(page, 300, 80, vol.y); ok(await tab(page) === 'svara', 'dragging the volume slider does not switch tabs');
  ok(await page.evaluate(() => !document.querySelector('.pane.on').style.transform), 'page is back in place after swipes');

  // 5, 10, 14: Tala remembers, Enter saves, purge
  await page.evaluate(() => go('laya'));
  await page.evaluate(() => { const s = $('#talaPresetSel'); s.value = 'rupakam'; s.dispatchEvent(new Event('change', { bubbles: true })); talaSetBpm(95); $('#talaVol').value = 30; $('#talaVol').dispatchEvent(new Event('input')); talaSetTickSound('manjira'); });
  await page.evaluate(() => $('#talaSaveBtn').click()); await page.fill('#talaSaveName', 'Rupakam slow'); await page.press('#talaSaveName', 'Enter');
  ok(await page.evaluate(() => S.talaPatterns.length === 1 && S.talaPatterns[0].name === 'Rupakam slow' && !$('#mdTalaSave').classList.contains('show')), 'Enter in the name box saves');
  await page.evaluate(() => talaSetBpm(102));
  await page.waitForTimeout(900);
  await page.reload(); await page.waitForLoadState('networkidle'); await page.waitForTimeout(400);
  const back = await page.evaluate(() => ({ preset: $('#talaPresetSel').value, bpm: +$('#talaTempo').value, vol: +$('#talaVol').value, tick: talaTickSound, loaded: !!talaLoadedId, name: talaPatternName(), toast: $('#toast').classList.contains('show') ? $('#toast').textContent : '' }));
  ok(back.preset === 'rupakam' && back.bpm === 102 && back.vol === 30 && back.tick === 'manjira' && back.loaded, 'Tala comes back as it was left (Rupakam, 102 BPM, 30%, Manjira, loaded pattern)', back);
  ok(!/Manjira/.test(back.toast), 'no "Loading Manjira" message when reopening');

  // 9: the second copy restores lost data (storage cleared), but never brings back what was deleted
  await page.waitForTimeout(1200);
  await page.evaluate(() => localStorage.removeItem('srl_state'));
  await page.reload(); await page.waitForLoadState('networkidle');
  await until(page, () => (S.talaPatterns || []).some(p => p.name === 'Rupakam slow'), 10000);
  ok(true, 'saved patterns come back after the main storage was cleared');
  await page.evaluate(() => go('laya'));
  await page.click('.tala-saved-chip [data-tsc="del"]');
  await page.waitForTimeout(1300);
  await page.reload(); await page.waitForLoadState('networkidle'); await page.waitForTimeout(1500);
  const after = await page.evaluate(() => ({ n: S.talaPatterns.length, deleted: S.talaPatterns.filter(p => p.deletedAt).length }));
  ok(after.n === 0, 'a deleted pattern is purged on reopening and not brought back', after);

  // Share link: make one, open it in a fresh browser (a student's phone)
  await page.evaluate(() => { const s = $('#talaPresetSel'); s.value = 'khandaChapu'; s.dispatchEvent(new Event('change', { bubbles: true })); talaSetBpm(70); });
  await page.evaluate(() => $('#talaSaveBtn').click()); await page.fill('#talaSaveName', 'Chapu <b>for</b> Ravi'); await page.press('#talaSaveName', 'Enter');
  await page.evaluate(() => go('laya'));
  ok(await page.isVisible('.tala-saved-chip [data-tsc="share"]'), 'each saved pattern has a Share button');
  const link = await page.evaluate(() => talaShareLink(S.talaPatterns.find(p => !p.deletedAt)));
  ok(/#tala=[A-Za-z0-9_-]+$/.test(link) && link.length < 400, 'share link is short (' + link.length + ' characters)');
  await page.evaluate(() => { window.__shared = null; navigator.share = d => { window.__shared = d; return Promise.resolve(); }; });
  await page.click('.tala-saved-chip [data-tsc="share"]');
  ok(await page.evaluate(() => window.__shared && /Chapu/.test(window.__shared.text) && /#tala=/.test(window.__shared.url)), 'Share opens the phone share sheet with the link');
  const ctx2 = await browser.newContext({ ...devices['Pixel 7'] });
  const p2 = await ctx2.newPage(); const e2 = []; p2.on('pageerror', e => e2.push(e.message));
  await p2.goto(link.replace(/^https?:\/\/[^/]+/, 'http://localhost:8765')); await p2.waitForLoadState('networkidle');
  await until(p2, () => document.querySelector('#mdTalaImport').classList.contains('show'), 5000);
  const info = await p2.evaluate(() => ({ name: $('#talaImportName').textContent, info: $('#talaImportInfo').textContent, tab: document.querySelector('.pane.on').dataset.pane, bold: !!$('#talaImportName b') }));
  ok(info.name === 'Chapu <b>for</b> Ravi' && !info.bold && /Khanda Chapu/.test(info.info) && /70 BPM/.test(info.info) && info.tab === 'laya', 'link opens on the Laya tab with the pattern details (name shown as plain text)', info);
  const covered = await p2.evaluate(() => { const r = $('#talaImportAdd').getBoundingClientRect(); const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(el && el.closest('#mdTalaImport')); });
  const covered2 = await p2.evaluate(() => { const r = $('#talaImportName').getBoundingClientRect(); const el = document.elementFromPoint(r.left + 10, r.top + r.height / 2); return !(el && el.closest('#mdTalaImport')); });
  ok(!covered && !covered2, 'nothing (Play bar, floating bars) covers the pop-up box');
  await p2.screenshot({ path: `${out}/share_import.png` });
  await p2.click('#talaImportAdd');
  const got = await p2.evaluate(() => ({ n: S.talaPatterns.length, name: S.talaPatterns[0] && S.talaPatterns[0].name, type: talaType, chapu: talaChapuPreset, bpm: +$('#talaTempo').value, hash: location.hash }));
  ok(got.n === 1 && got.type === 'chapu' && got.chapu === 'khanda' && got.bpm === 70 && got.hash === '', 'Add to my patterns saves it, loads it, and clears the link', got);
  await p2.goto('http://localhost:8765/index.html#tala=bm90LWpzb24'); await p2.waitForTimeout(600);
  ok(await p2.evaluate(() => /could not be read/.test($('#toast').textContent) && !$('#mdTalaImport').classList.contains('show')), 'a broken link shows a message and adds nothing');
  ok(e2.length === 0, 'no errors on the second phone ' + JSON.stringify(e2));
  await ctx2.close();

  ok(errors.length === 0, 'no page errors ' + (errors.length ? JSON.stringify(errors.slice(0, 4)) : ''));
  await browser.close();
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
  process.exit(fails ? 1 : 0);
})();
