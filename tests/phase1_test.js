// Phase 1 checks: shell, tabs, themes, settings, service worker and offline reload.
// Run: tests/srv.sh &  then  node tests/phase1_test.js [screenshotDir]
const until = require('./until');
const { chromium, devices } = require('playwright');
const URL = 'http://localhost:8765/index.html';
const out = process.argv[2] || '/tmp/srl_shots';
require('fs').mkdirSync(out, { recursive: true });

let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

async function run(name, ctxOpts) {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(URL);
  await page.waitForLoadState('networkidle');
  ok(await page.evaluate(() => document.compatMode) === 'CSS1Compat', name + ': standards mode');
  ok(await page.isVisible('#paneSvara .banner'), name + ': banner on Svara tab');
  ok(await page.evaluate(() => { const l = document.querySelector('.logo'); return l.complete && l.naturalWidth > 0; }), name + ': logo shows in title bar');
  const bh = await page.evaluate(() => document.querySelector('#paneSvara .banner').getBoundingClientRect().height);
  ok(bh > 90 && bh <= 215, name + ': banner height ' + Math.round(bh) + ' px');
  const bannerOk = await page.evaluate(() => { const i = document.querySelector('.banner'); return i.complete && i.naturalWidth > 0; });
  ok(bannerOk, name + ': banner image loaded');
  await page.screenshot({ path: `${out}/${name}_svara_light.png` });

  for (const t of ['raga', 'laya', 'svara']) {
    await page.click(`.tab[data-tab="${t}"]`);
    const vis = await page.evaluate(t => document.querySelector(`.pane[data-pane="${t}"]`).classList.contains('on'), t);
    ok(vis, `${name}: ${t} tab shows its pane`);
    ok(await page.evaluate(t => { const i = document.querySelector(`.pane[data-pane="${t}"] .banner`); return !!i && i.complete && i.naturalWidth > 0 && i.src.includes('banner-' + t); }, t), `${name}: ${t} tab has its own banner`);
    if (t !== 'svara') await page.screenshot({ path: `${out}/${name}_${t}_light.png` });
  }
  await page.click('.tab[data-tab="laya"]');
  await page.reload(); await page.waitForLoadState('networkidle');
  ok(await page.evaluate(() => document.querySelector('.pane.on').dataset.pane) === 'laya', name + ': remembers last tab');
  await page.click('.tab[data-tab="svara"]');

  // Theme button in the title bar
  const before = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.click('#btnTheme');
  const after = await page.evaluate(() => document.documentElement.dataset.theme);
  ok(before !== after, name + ': theme button switches ' + before + ' -> ' + after);
  await page.screenshot({ path: `${out}/${name}_themebtn_${after}.png` });
  await page.click('#btnTheme');
  // Theme
  await page.click('#btnSettings');
  ok(await page.isVisible('#mdSettings .modal'), name + ': settings opens');
  await page.click('[data-theme-pick="dark"]');
  ok(await page.evaluate(() => document.documentElement.dataset.theme) === 'dark', name + ': dark theme applies');
  await page.screenshot({ path: `${out}/${name}_settings_dark.png` });
  await page.click('#mdSettings [data-close]');
  ok(!(await page.isVisible('#mdSettings .modal')), name + ': settings closes');
  await page.screenshot({ path: `${out}/${name}_svara_dark.png` });
  await page.click('.tab[data-tab="raga"]');
  await page.screenshot({ path: `${out}/${name}_raga_dark.png` });
  await page.click('#btnSettings'); await page.click('[data-theme-pick="auto"]'); await page.click('#mdSettings [data-close]');

  // Storage keys are all prefixed
  const keys = await page.evaluate(() => { S.meta.test = 1; persist(); return Object.keys(localStorage); });
  ok(keys.every(k => k.startsWith('srl_')), name + ': all storage keys start with srl_ (' + keys.join(',') + ')');

  // Shared audio context unlocks on tap
  await page.click('.tab[data-tab="svara"]');
  ok(await page.evaluate(() => !!sharedAudioCtx && sharedAudioCtx.state === 'running'), name + ': audio context running after tap');

  // Service worker + offline
  await page.evaluate(() => navigator.serviceWorker.ready);
  await until(page, async () => { const k = await caches.keys(); const m = k.find(x => x.startsWith('srl-media-'));
    if (!m) return false; const c = await caches.open(m); return (await c.keys()).length >= 41; }, 60000);
  const st = await page.evaluate(() => offlineStatus());
  ok(st.ready === 24 && st.total === 24, `${name}: all studio loops cached (${st.ready}/${st.total})`);
  await page.click('#btnSettings');
  await page.waitForFunction(() => /Ready offline/.test(document.querySelector('#offlineStatus').textContent));
  await page.screenshot({ path: `${out}/${name}_settings_light.png` });
  await page.click('#mdSettings [data-close]');

  await ctx.setOffline(true);
  await page.reload(); await page.waitForLoadState('domcontentloaded');
  ok(await page.isVisible('.nav'), name + ': app opens offline');
  const audioOffline = await page.evaluate(async () => { const r = await fetch('audio/C_pa.mp3'); const b = await r.arrayBuffer(); return b.byteLength; });
  ok(audioOffline > 100000, name + ': studio loop loads offline (' + audioOffline + ' bytes)');
  const decoded = await page.evaluate(async () => { const r = await fetch('audio/D_ma.m4a'); const b = await r.arrayBuffer();
    const buf = await getSharedAudioCtx().decodeAudioData(b); return buf.duration; });
  ok(decoded > 13, name + ': m4a loop decodes offline (' + decoded.toFixed(1) + ' s)');
  await page.screenshot({ path: `${out}/${name}_offline.png` });
  await ctx.setOffline(false);

  ok(errors.length === 0, name + ': no page errors ' + (errors.length ? JSON.stringify(errors) : ''));
  await browser.close();
}

(async () => {
  await run('phone', { ...devices['Pixel 7'] });
  await run('laptop', { viewport: { width: 1366, height: 900 } });
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
  process.exit(fails ? 1 : 0);
})();
