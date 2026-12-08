// Svara Raga Laya service worker. Bump CACHE_NAME on every release.
const CACHE_NAME = 'srl-2026-12-08f';
const SHELL = [
 "./",
 "index.html",
 "manifest.webmanifest",
 "audio/manifest.json",
 "img/logo-128.png",
 "img/hand-back.webp",
 "img/hand-palm.webp",
 "audio/manjira-backhand.mp3",
 "audio/manjira-other.mp3",
 "img/banner-svara-720.webp",
 "img/banner-svara-1280.webp",
 "img/banner-raga-720.webp",
 "img/banner-raga-1280.webp",
 "img/banner-laya-720.webp",
 "img/banner-laya-1280.webp",
 "icons/icon-192.png",
 "icons/icon-512.png",
 "icons/icon-512-maskable.png",
 "icons/apple-touch-icon.png",
 "icons/favicon-32.png",
 "icons/favicon-48.png"
];
const AUDIO = [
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

self.addEventListener('install', e=>{
  e.waitUntil((async()=>{
    const c = await caches.open(CACHE_NAME);
    await c.addAll(SHELL);
    // Audio is big but immutable; fetch it one by one so one failure doesn't block install.
    for(const f of AUDIO){ try{ await c.add(f); }catch(err){} }
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e=>{
  e.waitUntil((async()=>{
    for(const k of await caches.keys()){ if(k.startsWith('srl-') && k!==CACHE_NAME) await caches.delete(k); }
    await self.clients.claim();
    for(const cl of await self.clients.matchAll()) cl.postMessage({type:'srl-cached'});
  })());
});

self.addEventListener('fetch', e=>{
  const req = e.request;
  if(req.method!=='GET') return;
  const url = new URL(req.url);
  if(url.origin!==location.origin) return;
  const path = url.pathname;
  // Audio, images, icons: cache first (they never change under the same name).
  if(/\/(audio|img|icons)\//.test(path) && !path.endsWith('manifest.json')){
    e.respondWith((async()=>{
      const hit = await caches.match(req, {ignoreSearch:true});
      if(hit) return hit;
      const res = await fetch(req);
      if(res.ok && !req.headers.has('range')){ const c = await caches.open(CACHE_NAME); c.put(req, res.clone()); }
      return res;
    })());
    return;
  }
  // App shell and the audio list: network first, cache when offline.
  // 'no-cache' makes the browser ask the server every time (cheap if unchanged),
  // so a new release shows the next time the app is opened while online.
  e.respondWith((async()=>{
    try{
      const res = await fetch(new Request(req.url, {cache:'no-cache', credentials:'same-origin'}));
      if(res.ok){ const c = await caches.open(CACHE_NAME); c.put(req, res.clone()); }
      return res;
    }catch(err){
      const hit = await caches.match(req, {ignoreSearch:true}) || (req.mode==='navigate' && await caches.match('index.html'));
      if(hit) return hit;
      throw err;
    }
  })());
});
