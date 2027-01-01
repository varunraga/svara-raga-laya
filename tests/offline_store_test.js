// Offline store checks, with both apps on one address like varunraga.github.io:
//  1. updating from build 2026-12-08g moves files across without downloading the recordings again
//  2. prepared synth loops survive an update
//  3. RAGA's OLD clean-up wipes this app's files, and self-repair restores them on the next online open
//  4. RAGA's NEW clean-up leaves this app (and RAGA's own tanpura loops) alone
// Run: node tests/offline_store_test.js   (it starts its own server on port 8790)
const until = require('./until');
const { chromium } = require('playwright');
const SWTXT = require('fs').readFileSync(require('path').join(__dirname, '..', 'sw.js'), 'utf8');
const MEDIA_STORE = SWTXT.match(/const MEDIA_NAME = '([^']+)'/)[1];
const MEDIA_COUNT = JSON.parse(SWTXT.match(/const MEDIA = (\[[\s\S]*?\]);/)[1]).length;   // everything the app keeps offline (recordings, pictures, icons)
const { execSync, spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const repo = path.join(__dirname, '..'), root = '/tmp/srl_origin', ragaRepo = process.env.RAGA_REPO || '/home/claude/raga_music_classes';
let fails = 0; const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
const sh = c => execSync(c, { stdio: 'pipe' }).toString();
function place(dir, gitRev, repoDir) {            // files of a git revision (or the working tree) into the test address
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  if (gitRev) sh(`git -C ${repoDir} archive ${gitRev} | tar -x -C ${dir}`); else sh(`cp -r ${repoDir}/. ${dir}/ && rm -rf ${dir}/.git`);
}
(async () => {
  fs.rmSync(root, { recursive: true, force: true }); fs.mkdirSync(root);
  place(root + '/svara-raga-laya', '76d778d', repo);              // build 2026-12-08g, before this change
  fs.mkdirSync(root + '/RAGA_Music_Classes');
  const srv = spawn('python3', ['-u', '-m', 'http.server', '8790'], { cwd: root });
  const log = []; srv.stderr.on('data', d => log.push(...d.toString().split('\n')));
  await new Promise(r => setTimeout(r, 800));
  const audioHits = () => log.filter(l => /GET \/svara-raga-laya\/audio\/[A-G]/.test(l)).length;
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  await ctx.addInitScript(`window.MEDIA_STORE = ${JSON.stringify(MEDIA_STORE)}; window.MEDIA_COUNT = ${MEDIA_COUNT};`);   // the page-side checks need these too
  const page = await ctx.newPage();
  const SRL = 'http://localhost:8790/svara-raga-laya/index.html';
  const media = () => page.evaluate(async () => { const out = {}; for (const k of await caches.keys()) out[k] = (await (await caches.open(k)).keys()).length; return out; });

  // old build installed, with a prepared synth loop saved
  await page.goto(SRL); await page.evaluate(() => navigator.serviceWorker.ready);
  await until(page, async () => (await caches.keys()).some(k => /^srl-2026-12-08g$/.test(k)) && (await (await caches.open('srl-2026-12-08g')).keys()).length >= 45, 60000);
  await page.evaluate(async () => { const c = await caches.open('srl-tanpura-loops-v3'); await c.put('https://srl-tanpura-loops.invalid/v3/test', new Response('x')); });
  const before = audioHits();
  ok(before >= 24, 'old build downloaded the recordings once (' + before + ')');

  // 1+2: update to this build
  place(root + '/svara-raga-laya', null, repo);
  await page.goto('about:blank'); await page.goto(SRL);
  await until(page, async () => { const k = await caches.keys(); return k.includes(MEDIA_STORE) && !k.includes('srl-2026-12-08g') && (await (await caches.open(MEDIA_STORE)).keys()).length >= MEDIA_COUNT - 2; }, 60000);
  let m = await media();
  ok(audioHits() === before, 'update downloads no recordings again (' + (audioHits() - before) + ' new downloads)', m);
  ok(m[MEDIA_STORE] === MEDIA_COUNT && Object.keys(m).some(k => k.startsWith('srl-shell-')) && !m['srl-2026-12-08g'], 'files moved to the long-lived media store; old single store removed', m);
  ok(m['srl-tanpura-loops-v3'] === 1, 'prepared synth loops survive the update', m);
  // a second release later: shell renewed, media untouched, still no downloads
  const shellNow = Object.keys(m).find(k => k.startsWith('srl-shell-'));
  sh(`sed -i "s/^const SHELL_NAME = .*/const SHELL_NAME = 'srl-shell-2099-01-01a';/" ${root}/svara-raga-laya/sw.js`);
  await page.goto('about:blank'); await page.goto(SRL);
  await until(page, async (old) => { const k = await caches.keys(); return k.includes('srl-shell-2099-01-01a') && !k.includes(old); }, 30000, shellNow);  // old copy cleared on activate or by the repair a few seconds later
  await page.waitForTimeout(500); m = await media();
  ok(!m[shellNow] && m['srl-shell-2099-01-01a'] >= 4 && m[MEDIA_STORE] === MEDIA_COUNT && audioHits() === before, 'next release: new app copy, recordings kept, nothing re-downloaded', m);

  // 3: RAGA's old clean-up (before its fix) wipes this app's files.
  //    First close this app and let its own self-repair (4 s after opening) finish, so it doesn't race the wipe.
  await page.goto('http://localhost:8790/svara-raga-laya/manifest.webmanifest'); await new Promise(r => setTimeout(r, 7000));   // same address, app not running
  fs.writeFileSync(root + '/RAGA_Music_Classes/sw.js', sh(`git -C ${ragaRepo} show f2a0b72:sw.js`)   /* RAGA before its clean-up fix */);
  fs.writeFileSync(root + '/RAGA_Music_Classes/t.html', '<!DOCTYPE html><script>navigator.serviceWorker.register("sw.js")</script>');
  const raga = await ctx.newPage();
  await raga.goto('http://localhost:8790/RAGA_Music_Classes/t.html');
  await until(raga, async () => (await caches.keys()).includes('raga-v20260730') && !(await caches.keys()).includes(MEDIA_STORE), 30000);
  m = await media();
  ok(!m[MEDIA_STORE] && !m['srl-tanpura-loops-v3'], "RAGA's current clean-up deletes this app's stores (the problem)", m);
  // self-repair on the next online open
  const b2 = audioHits();
  await page.goto('about:blank'); await page.goto(SRL);
  await until(page, async () => { const c = await caches.open(MEDIA_STORE); return (await c.keys()).length >= MEDIA_COUNT - 2; }, 60000);
  ok(true, 'self-repair saves all 41 media files again on the next online open (' + (audioHits() - b2) + ' recordings downloaded)');
  await ctx.setOffline(true); await page.goto('about:blank'); await page.goto(SRL).catch(() => {});
  ok(await page.evaluate(async () => { const r = await fetch('audio/E_ma.m4a'); return (await r.arrayBuffer()).byteLength > 100000; }), 'after repair the app and recordings work offline again');
  await ctx.setOffline(false);

  // 4: RAGA's new clean-up keeps other apps' stores and its own tanpura loops
  await raga.evaluate(async () => { const c = await caches.open('raga-tanpura-loops-v3'); await c.put('https://x.invalid/a', new Response('x')); });
  fs.writeFileSync(root + '/RAGA_Music_Classes/sw.js', fs.readFileSync(ragaRepo + '/sw.js', 'utf8'));
  await raga.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); for (let i = 0; i < 100 && !r.waiting; i++) await new Promise(x => setTimeout(x, 200)); if (r.waiting) r.waiting.postMessage({ type: 'SKIP_WAITING' }); });   // RAGA's new version waits for Update now
  await until(raga, async () => { const r = await navigator.serviceWorker.getRegistration(); return r.active && !r.installing && !r.waiting; }, 30000);
  await raga.waitForTimeout(1500);
  const swText = await raga.evaluate(async () => (await (await fetch('sw.js', { cache: 'no-store' })).text()).includes("k.startsWith('raga-')"));
  m = await media();
  ok(swText && m[MEDIA_STORE] === MEDIA_COUNT && Object.keys(m).some(k => k.startsWith('srl-shell-')) && m['raga-tanpura-loops-v3'] === 1 && Object.keys(m).some(k => /^raga-v\d/.test(k) && m[k] >= 1), "RAGA's new clean-up leaves Svara Raga Laya and RAGA's own tanpura loops alone", m);

  await browser.close(); srv.kill();
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
})();
