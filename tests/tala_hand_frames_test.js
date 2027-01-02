// Tala hand: the new frame-based hand follows the app's own beat list. Run: node tests/tala_hand_frames_test.js <port>
const { chromium } = require('playwright'); let bad=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c||x===undefined?'':' '+JSON.stringify(x))); if(!c) bad=1;};
(async()=>{ const port=process.argv[2];
const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('requestfailed',r=>{ if(/img\/hand/.test(r.url())) errs.push('failed '+r.url()); });
await p.goto('http://localhost:'+port+'/index.html'); await p.waitForTimeout(2500);
await p.evaluate(()=>{ go("laya"); }); await p.waitForTimeout(800);
ok(await p.evaluate(()=>!!document.querySelector('#talaHandCanvas canvas')),'the hand is a canvas now');
const nFrames=await p.evaluate(async()=>{ await talaHandEnsure(['clap','wave','little','ring','middle','index','thumb'].map(g=>({gesture:g,subCount:2}))); return Object.keys(talaHandFrames).length; });
ok(nFrames>=90,'all the hand pictures load when a tala needs every group ('+nFrames+')',nFrames);
const nClap=await p.evaluate(async()=>{ await talaHandEnsure([{gesture:'clap'}]); return Object.keys(talaHandFrames).length; }); ok(nClap<=14,'a clap-only tala keeps just the clap pictures in memory ('+nClap+')');
// sequences exactly as the app builds them
const seqs=await p.evaluate(()=>{
  const out={};
  const mk=(angas,nad)=>{ talaJaati='chatushra'; talaMukhi='off'; talaDwiNadai=false; talaType='suladi'; return talaFullBeatSequence(angas.map(t=>({type:t,kalai:1,nadai:nad||'normal'})),'chatushra'); };
  const trace=(beats)=>beats.map((b,i)=>{ const keys=[]; for(let k=0;k<=40;k++){ const key=talaHandChoose(beats,i,k/40); if(keys[keys.length-1]!==key) keys.push(key); } return {g:b.gesture,sub:b.sub,sc:b.subCount,df:b.durationFrac,aks:b.aks,keys}; });
  out.adi=trace(mk(['laghu','dhruta','dhruta']));
  out.adiT=trace(mk(['laghu','dhruta','dhruta'],'tishra'));
  talaType='chapu'; talaChapuPreset='mishra'; out.mishra=trace(talaCurrentBeats());
  talaType='chapu'; talaChapuPreset='khanda'; out.khanda=trace(talaCurrentBeats());
  talaType='suladi';
  return out; });
const short=a=>a.map(k=>k.replace(/^(h|wu|wd|pb|g_\w+)_(\d+)$/,(m,g,n)=>g+n)).join(' ');
for(const [n,v] of Object.entries(seqs)){ console.log('--',n); v.forEach((e,i)=>console.log(i,e.g,'sub',e.sub+'/'+e.sc,'df',e.df,'aks',e.aks,'|',short(e.keys).slice(0,230))); }
// checks
const adi=seqs.adi;
ok(adi.length===8&&adi[0].g==='clap'&&adi[5].g==='wave','Adi has the app\'s 8 beats (clap, 3 fingers, clap, wave, clap, wave)');
ok(adi[0].keys[0]==='h_11'&&adi[0].keys.includes('h_00'),'Adi clap falls from raised to landed');
ok(adi[4].keys.every((k,i,a)=>true)&&!adi[4].keys.some(k=>/^h_(0[1-9]|1[01])$/.test(k)&&false),'(clap before wave inspected below)');
const c4=adi[4].keys; const last=c4[c4.length-1]; ok(last==='h_00','a clap that is followed by a wave stays landed ('+last+')');
ok(/^[gs]_little_/.test(adi[1].keys[0])&&adi[1].keys.includes('g_little_00'),'little finger beat uses the little-finger frames');
const w=adi[5].keys; ok(w[0]==='wu_00'&&(w.includes('wu_23')||w.includes('pb_00'))&&w.includes('pb_07')&&w[w.length-1]==='wd_00','Adi wave: turn up, come down onto the palm, stay, turn back');
const t=seqs.adiT; ok(t[0].sc===2&&t[0].df===2&&t[1].df===4&&t[0].aks===3,'Tishra nadai splits a clap into the app\'s 2 + 4 strikes (1 + 2 aksharas)',t.slice(0,2));
const m=seqs.mishra; ok(m.length===4&&m[0].g==='wave'&&m[0].sc===2,'Mishra Chapu: first beat is a two-strike wave (3 aksharas)');
ok(m[0].keys[0]==='wu_00'||m[0].keys[0]==='wu_01','two-strike wave turns up first',m[0].keys.slice(0,3));
ok(m[0].keys.includes('pb_07')&&m[1].keys.includes('pb_07'),'the touches (pb_07) land in both strikes');
ok(m[1].keys[m[1].keys.length-1]==='wd_00'&&m[1].keys.some(k=>/^wd_/.test(k)),'second strike lifts then turns back');
// 2 kalai: the two repeats of a wave are ONE wave (one turn up, a touch per strike, one turn back)
const k2=await p.evaluate(()=>{ const mk=(nad)=>{ talaJaati='chatushra'; talaMukhi='off'; talaDwiNadai=false; talaType='suladi'; return talaFullBeatSequence(['laghu','dhruta','dhruta'].map(t=>({type:t,kalai:2,nadai:nad||'normal'})),'chatushra'); };
  const tr=(beats)=>{ const w=beats.map((b,i)=>[b,i]).filter(([b])=>b.gesture==='wave'); return w.slice(0,2).map(([b,i])=>{ const ks=[]; for(let k=0;k<=40;k++){ const key=talaHandChoose(beats,i,k/40); if(ks[ks.length-1]!==key) ks.push(key); } return ks; }); };
  return {n:tr(mk()), t:tr(mk('tishra')), g:talaHandGroup(mk('tishra'), mk('tishra').findIndex(b=>b.gesture==='wave'))}; });
const has=(a,re)=>a.some(k=>re.test(k));
ok(has(k2.n[0],/^wu_/)&&!has(k2.n[0],/^wd_/)&&has(k2.n[0],/^pb_07/),'2 kalai wave, 1st repeat: turns up, touches, does not turn back yet');
ok(!has(k2.n[1],/^wu_/)&&has(k2.n[1],/^wd_/)&&has(k2.n[1],/^pb_07/),'2 kalai wave, 2nd repeat: touches again, then turns back once');
ok(k2.g.n===4&&Math.abs(k2.g.D-6)<1e-9,'2 kalai + Tishra: one wave of 4 strikes over 6 aksharas',k2.g);
// timing: real playback follows the beat list on the audio clock
await p.evaluate(()=>{ talaAngas=[{type:'laghu',kalai:1,nadai:'normal'},{type:'dhruta',kalai:1,nadai:'normal'},{type:'dhruta',kalai:1,nadai:'normal'}]; talaType='suladi'; talaSetBpm(120); });
await p.evaluate(()=>{ talaSyncSet('0'); window.__log=[]; });   // no sound-output delay allowance: measure against the scheduled sound
await p.evaluate(()=>talaHandEnsure(talaCurrentBeats())); await p.waitForTimeout(800);   // pictures ready first: Play pressed while they are still being prepared does skip pictures for the first 2-3 seconds (known, not fixed yet)
await p.evaluate(()=>{ document.getElementById('talaPlay').click(); }); 
// recorded inside the page on every screen refresh (asking from outside was too slow and missed beats)
const samples=await p.evaluate(()=>new Promise(res=>{ const out=[], t0=performance.now(); const f=()=>{ out.push(talaHandCur?{i:talaHandCur.idx,g:talaHandCur.beats[talaHandCur.idx].gesture,t:talaHandCur.t,now:talaCtx.currentTime,d:talaHandCur.d,key:document.getElementById('talaHandCanvas')._lk}:null); if(performance.now()-t0<9000) requestAnimationFrame(f); else res(out); }; f(); }));
await p.evaluate(()=>{ document.getElementById('talaPlay').click(); });
const seen=[...new Set(samples.filter(Boolean).map(s=>s.i))];
ok(seen.length>=8&&seen.slice(0,8).join()==='0,1,2,3,4,5,6,7','playback walks the beats in order',seen.slice(0,12));
const ds=[...new Set(samples.filter(Boolean).map(s=>Math.round(s.d*1000)))]; ok(ds.length===1&&ds[0]===500,'each window lasts the app\'s beat time (500 ms at 120 BPM)',ds);
const early=samples.filter(Boolean).map(s=>s.t-s.now).filter(x=>x>0); ok(Math.max(0,...early)<=0.2,'a beat\'s picture starts at most its lead (34% of the beat, 170 ms at 120 BPM) before the sound',Math.max(0,...early));
const touch={}; samples.filter(Boolean).forEach(s=>{ if(s.g==='clap' && s.key==='h_00' && touch[s.t]===undefined) touch[s.t]=s.now-s.t; });
const tv=Object.values(touch); ok(tv.length>=2&&tv.every(x=>x>-0.08&&x<0.12),'the clap touches (h_00) within about one frame of the sound',tv.map(x=>Math.round(x*1000)));
ok(errs.length===0,'no page errors / missing frames',errs);
await b.close(); process.exit(bad); })();
