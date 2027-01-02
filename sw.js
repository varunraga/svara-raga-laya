// Svara Raga Laya service worker.
// Two stores:
//  - srl-shell-<build>: the app page and its small files. New name on every release (bump SHELL_NAME).
//  - srl-media-v<n>: recordings, pictures, icons. They never change under the same file name, so this
//    store is kept across releases and nothing is downloaded again. Bump MEDIA_NAME only if a media file
//    is replaced under the same name.
// Other stores on varunraga.github.io (RAGA's, and this app's prepared synth loops) are never touched.
const SHELL_NAME = 'srl-shell-2027-01-02j';
const MEDIA_NAME = 'srl-media-v7';   // (the raised-palm pictures were replaced under the same names pr_NN, so they now have new names pq_NN: phones fetch them; the store is kept) (Tanpura pictures added in 2026-12-20i; new files need no bump) v7: the finger highlight pictures were replaced under the same names (g_*_NN.webp), so the store was renewed; Tanpura picture added. v6: new finger highlight pictures, saved under new names (-v2) so phones fetch them. A picture replaced under the SAME name would never be fetched again: always give it a new name
const SHELL = [
 "./",
 "index.html",
 "manifest.webmanifest",
 "audio/manifest.json"
];
const MEDIA = [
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
 "img/srl-app-logo-128-v5.png",
 "img/snd-classic-v1.webp",
 "img/tp-icon-v2.webp",
 "img/tp-art-192-v2.webp",
 "img/tp-art-512-v2.webp",
 "img/ts-pegs-v1.webp",
 "img/ts-fine-v1.webp",
 "img/routine-done-v1.webp",
 "img/guide-top-v1.webp",
 "img/ic-piano-v1.webp",
 "img/ic-voice-v1.webp",
 "img/ic-mic-v1.webp",
 "img/ic-violin-v1.webp",
 "img/ic-gauge-v1.webp",
 "img/ic-synth-v1.webp",
 "img/ic-sing-v2.webp",
 "img/ic-call-v2.webp",
 "img/ic-alankara-v2.webp",
 "img/pv-call-v1.webp",
 "img/pv-sing-v1.webp",
 "img/pv-walk-v2.webp",
 "img/pv-name-v1.webp",
 "img/pv-hold-v1.webp",
 "img/pv-tune-v2.webp",
 "img/pv-dict-v1.webp",
 "img/ic-sarali-v2.webp",
 "img/ic-jhanti-v2.webp",
 "img/ic-dhatu-v2.webp",
 "img/ic-mandra-v1.webp",
 "img/ic-tara-v1.webp",
 "img/ic-geetham-v1.webp",
 "img/ic-swarajathi-v2.webp",
 "img/ic-nottu-v2.webp",
 "img/ic-varnam-v2.webp",
 "img/ic-tanpura-v1.webp",
 "img/ic-tuner-v1.webp",
 "img/ic-strings-v1.webp",
 "img/ic-tala-v1.webp",
 "img/ic-lesson-v1.webp",
 "img/ic-palm-v1.webp",
 "img/ic-raga-v1.webp",
 "img/ic-scale-v1.webp",
 "img/ic-sadhana-v1.webp",
 "img/ic-metro-v1.webp",
 "img/ic-helpers-v1.webp",
 "img/ic-svnames-v1.webp",
 "img/mt-art-192-v1.webp",
 "img/vsw-hand-v2.webp",
 "img/vsw-circle-v1.webp",
 "img/snd-manjira-v2.webp",
 "img/snd-mridangam-v1.webp",
 "img/hand5/f_index.webp",
 "img/hand5/f_little.webp",
 "img/hand5/f_middle.webp",
 "img/hand5/f_ring.webp",
 "img/hand5/f_thumb.webp",
 "img/hand5/g_00.webp",
 "img/hand5/g_01.webp",
 "img/hand5/g_02.webp",
 "img/hand5/g_03.webp",
 "img/hand5/g_04.webp",
 "img/hand5/g_05.webp",
 "img/hand5/g_06.webp",
 "img/hand5/g_07.webp",
 "img/hand5/g_08.webp",
 "img/hand5/g_09.webp",
 "img/hand5/g_10.webp",
 "img/hand5/g_11.webp",
 "img/hand5/h_00.webp",
 "img/hand5/h_01.webp",
 "img/hand5/h_02.webp",
 "img/hand5/h_03.webp",
 "img/hand5/h_04.webp",
 "img/hand5/h_05.webp",
 "img/hand5/h_06.webp",
 "img/hand5/h_07.webp",
 "img/hand5/h_08.webp",
 "img/hand5/h_09.webp",
 "img/hand5/h_10.webp",
 "img/hand5/h_11.webp",
 "img/hand5/pb_00.webp",
 "img/hand5/pb_01.webp",
 "img/hand5/pb_02.webp",
 "img/hand5/pb_03.webp",
 "img/hand5/pb_04.webp",
 "img/hand5/pb_05.webp",
 "img/hand5/pb_06.webp",
 "img/hand5/pb_07.webp",
 "img/hand5/plate.webp",
 "img/hand5/pq_00.webp",
 "img/hand5/pq_01.webp",
 "img/hand5/pq_02.webp",
 "img/hand5/pq_03.webp",
 "img/hand5/pq_04.webp",
 "img/hand5/pq_05.webp",
 "img/hand5/s_00.webp",
 "img/hand5/s_01.webp",
 "img/hand5/s_02.webp",
 "img/hand5/wd_00.webp",
 "img/hand5/wd_01.webp",
 "img/hand5/wd_02.webp",
 "img/hand5/wd_03.webp",
 "img/hand5/wd_04.webp",
 "img/hand5/wd_05.webp",
 "img/hand5/wd_06.webp",
 "img/hand5/wd_07.webp",
 "img/hand5/wd_08.webp",
 "img/hand5/wd_09.webp",
 "img/hand5/wd_10.webp",
 "img/hand5/wd_11.webp",
 "img/hand5/wd_12.webp",
 "img/hand5/wd_13.webp",
 "img/hand5/wd_14.webp",
 "img/hand5/wd_15.webp",
 "img/hand5/wd_16.webp",
 "img/hand5/wd_17.webp",
 "img/hand5/wd_18.webp",
 "img/hand5/wd_19.webp",
 "img/hand5/wd_20.webp",
 "img/hand5/wd_21.webp",
 "img/hand5/wd_22.webp",
 "img/hand5/wd_23.webp",
 "img/hand5/wu_01.webp",
 "img/hand5/wu_02.webp",
 "img/hand5/wu_03.webp",
 "img/hand5/wu_04.webp",
 "img/hand5/wu_05.webp",
 "img/hand5/wu_06.webp",
 "img/hand5/wu_07.webp",
 "img/hand5/wu_08.webp",
 "img/hand5/wu_09.webp",
 "img/hand5/wu_10.webp",
 "img/hand5/wu_11.webp",
 "img/hand5/wu_12.webp",
 "img/hand5/wu_13.webp",
 "img/hand5/wu_14.webp",
 "img/hand5/wu_15.webp",
 "img/hand5/wu_16.webp",
 "img/hand5/wu_17.webp",
 "img/hand5/wu_18.webp",
 "img/hand5/wu_19.webp",
 "img/hand5/wu_20.webp",
 "img/hand5/wu_21.webp",
 "img/hand5/wu_22.webp",
 "audio/manjira-closed-v2.mp3",
 "audio/manjira-open-v2.mp3",
 "audio/mridangam-b-v1.mp3",
 "audio/mridangam-c-v1.mp3",
 "audio/mridangam-csh-v1.mp3",
 "audio/mridangam-d-v1.mp3",
 "audio/mridangam-dsh-v1.mp3",
 "audio/mridangam-e-v1.mp3",
 "img/welcome-evening-v1.webp",
 "img/banner-svara4-720.webp",
 "img/banner-svara4-1280.webp",
 "img/banner-raga3-720.webp",
 "img/banner-raga3-1280.webp",
 "img/banner-laya3-720.webp",
 "img/banner-laya3-1280.webp",
 "img/banner-abhyasa2-720.webp",
 "img/banner-abhyasa2-1280.webp",
 "icons/srl-app-192-v5.webp",
 "icons/srl-app-512-v5.webp",
 "icons/srl-app-512-maskable-v5.webp",
 "icons/srl-app-apple-touch-v5.png",
 "icons/srl-app-favicon-32-v5.png",
 "icons/srl-app-favicon-48-v5.png",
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
      if(old) await c.put(f, old); else await c.add(new Request(f, {cache:'reload'}));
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
  const RETIRED = ['audio/flute-clean-c5.m4a', 'audio/flute-fresh-c5.m4a',
    'img/ic-sarali-v1.webp', 'img/ic-jhanti-v1.webp', 'img/ic-dhatu-v1.webp', 'img/ic-alankara-v1.webp', 'img/ic-swarajathi-v1.webp', 'img/ic-nottu-v1.webp', 'img/ic-varnam-v1.webp', 'img/ic-sing-v1.webp', 'img/ic-call-v1.webp', 'img/srl-app-logo-128-v4.png', 'icons/srl-app-192-v4.webp', 'icons/srl-app-512-maskable-v4.webp', 'icons/srl-app-512-v4.webp', 'icons/srl-app-apple-touch-v4.png', 'icons/srl-app-favicon-32-v4.png', 'icons/srl-app-favicon-48-v4.png'];   // 2026-12-10: flutes replaced by violin and piano
  try{ const c = await caches.open(MEDIA_NAME); for(const f of RETIRED) await c.delete(new URL(f, self.registration.scope).href); }catch(err){}
  // the photo hand (img/hand3) and the full-size pictures of the illustrated hand (img/hand4; img/hand5 has only the part that moves) are gone; phones that saved them let them go
  try{ const c = await caches.open(MEDIA_NAME); for(const r of await c.keys()) if(/\/img\/hand[34]\//.test(r.url)) await c.delete(r); }catch(err){}
}
self.addEventListener('activate', e=>{
  e.waitUntil((async()=>{ await clearOld(); await self.clients.claim(); await tellPages(); })());
});

// Self-repair: each time the app opens online it asks for anything missing to be saved again
// (for example if the phone or another app cleared storage).
// how much of the app is saved on the phone: the page asks, and shows it in Settings and in the "Ready offline" message
async function cacheStatus(){
  const sh = await caches.open(SHELL_NAME), md = await caches.open(MEDIA_NAME);
  let ready = 0;
  for(const f of SHELL) if(await sh.match(f)) ready++;
  for(const f of MEDIA) if(await md.match(f)) ready++;
  return {ready, total: SHELL.length + MEDIA.length};
}
self.addEventListener('message', e=>{
  if(e.data && e.data.type==='srl-status'){
    e.waitUntil((async()=>{ const st = await cacheStatus(); if(e.source) e.source.postMessage({type:'srl-status', ready:st.ready, total:st.total}); })());
    return;
  }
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
