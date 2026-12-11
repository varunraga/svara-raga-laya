// Svara Raga Laya service worker.
// Two stores:
//  - srl-shell-<build>: the app page and its small files. New name on every release (bump SHELL_NAME).
//  - srl-media-v<n>: recordings, pictures, icons. They never change under the same file name, so this
//    store is kept across releases and nothing is downloaded again. Bump MEDIA_NAME only if a media file
//    is replaced under the same name.
// Other stores on varunraga.github.io (RAGA's, and this app's prepared synth loops) are never touched.
const SHELL_NAME = 'srl-shell-2026-12-11i';
const MEDIA_NAME = 'srl-media-v6';   // v6: new finger highlight pictures, saved under new names (-v2) so phones fetch them. A picture replaced under the SAME name would never be fetched again: always give it a new name
const SHELL = [
 "./",
 "index.html",
 "manifest.webmanifest",
 "audio/manifest.json"
];
const MEDIA = [
 "audio/violin-a3.mp3",
 "audio/violin-a4.mp3",
 "audio/violin-a5.mp3",
 "audio/violin-a6.mp3",
 "audio/violin-c5.mp3",
 "audio/violin-c6.mp3",
 "audio/violin-e4.mp3",
 "audio/violin-e5.mp3",
 "audio/violin-e6.mp3",
 "audio/violin-g3.mp3",
 "audio/violin-g4.mp3",
 "audio/violin-g5.mp3",
 "audio/piano-a2.mp3",
 "audio/piano-a3.mp3",
 "audio/piano-a4.mp3",
 "audio/piano-a5.mp3",
 "audio/piano-a6.mp3",
 "audio/piano-c2.mp3",
 "audio/piano-c3.mp3",
 "audio/piano-c4.mp3",
 "audio/piano-c5.mp3",
 "audio/piano-c6.mp3",
 "audio/piano-ds2.mp3",
 "audio/piano-ds3.mp3",
 "audio/piano-ds4.mp3",
 "audio/piano-ds5.mp3",
 "audio/piano-ds6.mp3",
 "audio/piano-fs2.mp3",
 "audio/piano-fs3.mp3",
 "audio/piano-fs4.mp3",
 "audio/piano-fs5.mp3",
 "audio/piano-fs6.mp3",
 "img/medal-logo-128.png",
 "img/hand-open.webp",
 "img/hand-clap.webp",
 "img/hand-wave.webp",
 "img/hand-tint-little-v2.webp",
 "img/hand-mark-little-v2.webp",
 "img/hand-tint-ring-v2.webp",
 "img/hand-mark-ring-v2.webp",
 "img/hand-tint-middle-v2.webp",
 "img/hand-mark-middle-v2.webp",
 "img/hand-tint-index-v2.webp",
 "img/hand-mark-index-v2.webp",
 "img/hand-tint-thumb-v2.webp",
 "img/hand-mark-thumb-v2.webp",
 "audio/manjira-backhand.mp3",
 "audio/manjira-other.mp3",
 "img/banner-svara3-720.webp",
 "img/banner-svara3-1280.webp",
 "img/banner-raga2-720.webp",
 "img/banner-raga2-1280.webp",
 "img/banner-laya2-720.webp",
 "img/banner-laya2-1280.webp",
 "img/banner-abhyasa-720.webp",
 "img/banner-abhyasa-1280.webp",
 "icons/medal-192.webp",
 "icons/medal-512.webp",
 "icons/medal-512-maskable.webp",
 "icons/medal-apple-touch.png",
 "icons/medal-favicon-32.png",
 "icons/medal-favicon-48.png",
 "audio/Asharp_pa.m4a",
 "audio/Asharp_ma.m4a",
 "audio/B_pa.m4a",
 "audio/B_ma.m4a",
 "audio/C_pa.mp3",
 "audio/C_ma.mp3",
 "audio/Csharp_pa.m4a",
 "audio/Csharp_ma.m4a",
 "audio/D_pa.m4a",
 "audio/D_ma.m4a",
 "audio/Dsharp_pa.m4a",
 "audio/Dsharp_ma.m4a",
 "audio/E_pa.m4a",
 "audio/E_ma.m4a",
 "audio/F_pa.m4a",
 "audio/F_ma.m4a",
 "audio/Fsharp_pa.m4a",
 "audio/Fsharp_ma.m4a",
 "audio/G_pa.m4a",
 "audio/G_ma.m4a",
 "audio/Gsharp_pa.m4a",
 "audio/Gsharp_ma.m4a",
 "audio/A_pa.m4a",
 "audio/A_ma.m4a"
];

async function fillShell(){
  const c = await caches.open(SHELL_NAME);
  await Promise.allSettled(SHELL.map(async f=>{ if(!(await c.match(f))) await c.add(new Request(f, {cache:'no-cache'})); }));
}
// Missing media is copied from any older store on the phone first; only what is truly missing is downloaded.
async function fillMedia(){
  const c = await caches.open(MEDIA_NAME);
  let added = 0;
  for(const f of MEDIA){
    if(await c.match(f)) continue;
    try{
      const old = await caches.match(f);
      if(old) await c.put(f, old); else await c.add(f);
      added++;
    }catch(err){}
  }
  return added;
}
async function tellPages(){ for(const cl of await self.clients.matchAll()) cl.postMessage({type:'srl-cached'}); }

self.addEventListener('install', e=>{
  e.waitUntil((async()=>{ await fillShell(); await fillMedia(); self.skipWaiting(); })());
});

// Removes this app's older stores only. Runs on activate and again with the self-repair, because the
// outgoing version can still save one last page into its old store while handing over.
const SHELL_PREFIX = SHELL_NAME.replace(/\d{4}-\d{2}-\d{2}.*$/, '');   // 'srl-shell-', worked out from the name above so it follows every bump
async function clearOld(){
  for(const k of await caches.keys()){
    const oldShell = k.startsWith(SHELL_PREFIX) && k!==SHELL_NAME;
    const oldMedia = k.startsWith('srl-media-') && k!==MEDIA_NAME;
    const legacy = /^srl-\d{4}-\d{2}-\d{2}[a-z]?$/.test(k);   // single store used up to build 2026-12-08g
    if(oldShell || oldMedia || legacy) await caches.delete(k);
  }
  // files the app no longer uses (named one by one, so nothing else in the store is touched)
  const RETIRED = ['audio/flute-clean-c5.m4a', 'audio/flute-fresh-c5.m4a'];   // 2026-12-10: flutes replaced by violin and piano
  try{ const c = await caches.open(MEDIA_NAME); for(const f of RETIRED) await c.delete(new URL(f, self.registration.scope).href); }catch(err){}
}
self.addEventListener('activate', e=>{
  e.waitUntil((async()=>{ await clearOld(); await self.clients.claim(); await tellPages(); })());
});

// Self-repair: each time the app opens online it asks for anything missing to be saved again
// (for example if the phone or another app cleared storage).
self.addEventListener('message', e=>{
  if(!e.data || e.data.type!=='srl-repair') return;
  e.waitUntil((async()=>{ await clearOld(); await fillShell(); const n = await fillMedia(); if(n) await tellPages(); })());
});

self.addEventListener('fetch', e=>{
  const req = e.request;
  if(req.method!=='GET') return;
  const url = new URL(req.url);
  if(url.origin!==location.origin) return;
  const path = url.pathname;
  // Recordings, pictures, icons: from the phone first.
  if(/\/(audio|img|icons)\//.test(path) && !path.endsWith('manifest.json')){
    e.respondWith((async()=>{
      const hit = await caches.match(req, {ignoreSearch:true});
      if(hit) return hit;
      const res = await fetch(req);
      if(res.ok && res.status===200 && !req.headers.has('range')){ const c = await caches.open(MEDIA_NAME); c.put(req, res.clone()); }
      return res;
    })());
    return;
  }
  // App page and the audio list: ask the server each time (cheap if unchanged) so a new release
  // shows the next time the app is opened online; use the saved copy when offline.
  e.respondWith((async()=>{
    try{
      const res = await fetch(new Request(req.url, {cache:'no-cache', credentials:'same-origin'}));
      if(res.ok){ const c = await caches.open(SHELL_NAME); c.put(req, res.clone()); }
      return res;
    }catch(err){
      const hit = await caches.match(req, {ignoreSearch:true}) || (req.mode==='navigate' && await caches.match('index.html'));
      if(hit) return hit;
      throw err;
    }
  })());
});
