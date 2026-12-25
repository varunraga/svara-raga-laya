// Play pressed before the hand pictures are ready must not make the hand skip; the pictures come out the same with and without the background helper; a new backdrop reaches every picture.
// Run: node tests/tala_hand_start_test.js <port>
const { chromium } = require('playwright'); let bad=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c||x===undefined?'':' '+JSON.stringify(x))); if(!c) bad=1;};
(async()=>{ const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}); const sums={};
for(const helper of [true,false]){ const T=helper?'with helper: ':'without helper: '; const p=await b.newPage({viewport:{width:393,height:852}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.addInitScript(h=>{ localStorage.setItem('srl_tour_seen','1'); localStorage.setItem('srl_tala_countin','0'); localStorage.setItem('raga_tala_countin','0'); if(!h) delete window.OffscreenCanvas; },helper); await p.goto('http://localhost:'+process.argv[2]+'/index.html'); await p.waitForTimeout(3000);
 const r=await p.evaluate(async()=>{ const wait=ms=>new Promise(z=>setTimeout(z,ms)); typeof goStudio==='function'?goStudio('tala'):go('laya'); await wait(500);
  await talaHandEnsure([{gesture:'clap'}]); await wait(300); talaAngas=['laghu','dhruta','dhruta'].map(t=>({type:t,kalai:1,nadai:'normal'})); talaJaati='chatushra'; talaType='suladi'; talaMukhi='off'; talaDwiNadai=false; talaSetBpm(120);
  const gaps=[], seen=[]; let last=performance.now(), on=true; const f=()=>{ const n=performance.now(); if(n-last>120) gaps.push(Math.round(n-last)); last=n; if(talaHandCur && seen[seen.length-1]!==talaHandCur.idx) seen.push(talaHandCur.idx); if(on) requestAnimationFrame(f); }; requestAnimationFrame(f);
  document.getElementById('talaPlay').click(); await wait(6000); on=false; document.getElementById('talaPlay').click(); const t0=performance.now(); await talaHandEnsure(talaCurrentBeats()); const more=Math.round(performance.now()-t0);
  const sum=k=>{ const c=talaHandFrames[k], d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let h=0; for(let i=0;i<d.length;i+=97) h=(h*31+d[i])>>>0; return h; };
  const px=k=>[...talaHandFrames[k].getContext('2d').getImageData(1150,60,1,1).data].slice(0,3); const keys=[...talaHandWant];
  const out={gaps, seen, more, all:keys.every(k=>talaHandFrames[k]), n:keys.length, sums:['h_00','g_little_05','wu_13','wd_20','s_middle_01'].map(sum), before:px('wu_10'), helper:!!talaHandWk};
  talaHandBgSet('sky'); await new Promise(z=>{ const t=setInterval(()=>{ if(keys.every(talaHandReady)){ clearInterval(t); z(); } },50); setTimeout(z,20000); }); out.sky=keys.every(talaHandReady); out.after=px('wu_10'); talaHandBgSet('grey'); await wait(200); await talaHandEnsure(talaCurrentBeats()); talaHandBgSet('saffron'); return out; });
 ok(r.helper===helper,T+'the test runs the right way',r.helper); if(helper) ok(r.gaps.length===0,T+'no pause over 120 ms after pressing Play at once',r.gaps); else ok(r.gaps.filter(g=>g>250).length===0,T+'no long pause (250 ms) after pressing Play at once',r.gaps);
 ok(r.seen.slice(0,8).join()==='0,1,2,3,4,5,6,7',T+'the hand goes through the beats in order from the start',r.seen.slice(0,12)); ok(r.all,T+'all '+r.n+' pictures arrive'); console.log('     still being prepared after 6 s of playing: '+r.more+' ms');
 ok(r.sky && r.after[2]>r.after[0] && r.before[2]<r.before[0],T+'a new backdrop reaches every picture',[r.before,r.after]); ok(!errs.length,T+'no page errors',errs); sums[helper]=r.sums.join(); await p.close(); }
ok(sums[true]===sums[false],'the pictures are the same with and without the helper',sums);
await b.close(); console.log(bad?'SOME FAILED':'ALL PASSED'); process.exit(bad); })();
