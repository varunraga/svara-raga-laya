// When the media store is renewed, the finger highlight pictures are downloaded again, not copied from the old store.
const {chromium} = require('playwright'); const port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if(!c) bad++; };
(async () => {
  const b = await chromium.launch(); const c = await b.newContext(); const p = await c.newPage();
  const fs = require('fs'); const real = fs.readFileSync(__dirname + '/../sw.js', 'utf8');
  await p.route('**/sw.js', r => r.fulfill({contentType:'text/javascript', body: real.replace("MEDIA_NAME = 'srl-media-v7'", "MEDIA_NAME = 'srl-media-v6'")}));
  await p.goto(`http://localhost:${port}/index.html`);
  await p.waitForFunction(async () => (await caches.keys()).includes('srl-media-v6') && (await (await caches.open('srl-media-v6')).keys()).length > 150, null, {timeout: 60000});
  await p.evaluate(async () => { const c = await caches.open('srl-media-v6'); const u = new URL('img/hand3/g_ring_00.webp', location.href).href; await c.put(u, new Response(new Blob(['stale old picture']))); });
  await p.unroute('**/sw.js');
  await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
  await p.waitForFunction(async () => (await caches.keys()).includes('srl-media-v7') && !(await caches.keys()).includes('srl-media-v6'), null, {timeout: 60000});
  const n = await p.evaluate(async () => { const c = await caches.open('srl-media-v7'); const r = await c.match(new URL('img/hand3/g_ring_00.webp', location.href).href); return r ? (await r.blob()).size : -1; });
  ok(n > 1000, 'highlight picture in the new store is the real file (' + n + ' bytes, not the stale copy)');
  await b.close(); console.log(bad ? 'FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
