// Tala hand, the whole set: every tala shape x jaati x nadai x kalai x speed. The hand must touch on every strike, and a wave must turn through many pictures.
// Run after ANY change to the hand: node tests/tala_hand_all_test.js <port>
const { chromium } = require('playwright'); let bad=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c||x===undefined?'':' '+JSON.stringify(x))); if(!c) bad=1;};
(async()=>{ const b=await chromium.launch(), p=await b.newPage(); await p.goto('http://localhost:'+process.argv[2]+'/index.html'); await p.waitForTimeout(2500);
const r=await p.evaluate(()=>{ let combos=0, strikes=0; const miss=[], few=[], snap=[], unknown=new Set(), late=[];
 const run=(name,B,bpm)=>{ combos++; const arr=[]; let t=1,pd=0; for(let c=0;c<2;c++) B.forEach((x,i)=>{ const d=Math.max(.02,60/bpm*(x.durationFrac||1)); arr.push({beats:B,idx:i,t,d,pd}); t+=d; pd=d; });
  const known=new Set(); talaHandNeed(B).forEach(g=>talaHandGroupKeys(g).forEach(k=>known.add(k)));
  const at=(th,i)=>{ const k=talaHandPick(arr,i,th); return {i:k.i, wait:k.wait, key:talaHandChoose(B,arr[k.i].idx,k.u,arr[k.i].d)}; };
  arr.forEach((e,i)=>{ if(!i||i>=arr.length-1) return; strikes++; const k=at(e.t+1e-6,0), g=B[e.idx].gesture; if(!(k.i===i && (g==='clap'?/^h_0[01]$/:g==='wave'?/^(wu_2[23]|pb_0[67]|wd_2[23])$/:/^g_\w+_0[01]$/).test(k.key))) miss.push([name,bpm,e.idx,k.key]); });
  let i=0, prev=null, up=new Set(), dn=new Set(); const end=arr[B.length].t; for(let th=.6;th<t-60/bpm;th+=1/60){ const k=at(th,i); i=k.i; if(k.wait) continue; if(!known.has(k.key)) unknown.add(k.key);
   if(th<end){ if(/^wu/.test(k.key)) up.add(k.key); if(/^wd/.test(k.key)) dn.add(k.key); }
   if(prev && prev!==k.key){ const a=prev.replace(/_\d+$/,''), c=k.key.replace(/_\d+$/,''); if(bpm<=60 && ((a==='h'&&/^g_/.test(c))||(/^g_/.test(a)&&c==='h'))) snap.push([name,bpm,prev,k.key]); if(bpm<=60 && a===c && Math.abs(+prev.slice(-2)-+k.key.slice(-2))>4) late.push([name,bpm,prev,k.key]); } prev=k.key; }
  if(bpm<=85 && B.some(x=>x.gesture==='wave') && (up.size<8||dn.size<7)) few.push([name,bpm,up.size,dn.size]); };
 const pres={dhruva:['laghu','dhruta','laghu','laghu'],matya:['laghu','dhruta','laghu'],rupaka:['dhruta','laghu'],jhampa:['laghu','anudhruta','dhruta'],triputa:['laghu','dhruta','dhruta'],ata:['laghu','laghu','dhruta','dhruta'],eka:['laghu'],small:['anudhruta','dhruta']};
 for(const bpm of [40,60,85,120,180]){ talaType='suladi';
  for(const j of ['tishra','chatushra','khanda','mishra','sankeerna']) for(const [n,a] of Object.entries(pres)) for(const kal of [1,2]){ talaMukhi='off'; talaDwiNadai=false;
   for(const nd of ['normal','tishra','khanda','mishra']) run([n,j,'k'+kal,nd].join('-'),talaFullBeatSequence(a.map(t=>({type:t,kalai:kal,nadai:nd})),j),bpm);
   for(const m of ['trimukhi','panchamukhi','saptamukhi']){ talaMukhi=m; run([n,j,'k'+kal,m].join('-'),talaFullBeatSequence(a.map(t=>({type:t,kalai:kal,nadai:'normal'})),j),bpm); } talaMukhi='off';
   talaDwiNadai=true; for(const nd of ['tishra','khanda','mishra']) run([n,j,'k'+kal,'dwi',nd].join('-'),talaFullBeatSequence(a.map((t,i)=>({type:t,kalai:kal,nadai:i%2?nd:'normal'})),j),bpm); talaDwiNadai=false; }
  talaType='chapu'; for(const c of ['khanda','mishra','viloma']){ talaChapuPreset=c; run('chapu-'+c,talaCurrentBeats(),bpm); } }
 return {combos, strikes, miss, few, snap, late, unknown:[...unknown]}; });
console.log(r.combos+' combinations, '+r.strikes+' strikes');
ok(!r.miss.length,'the hand touches on every strike',r.miss.slice(0,5)); ok(!r.few.length,'every wave turns through many pictures (up to 85 BPM)',[r.few.length,...r.few.slice(0,8)]);
ok(!r.snap.length,'fingers never snap open or shut next to a clap (up to 60 BPM)',r.snap.slice(0,5)); ok(!r.late.length,'no big jump inside a move (up to 60 BPM)',[r.late.length,...r.late.slice(0,8)]);
ok(!r.unknown.length,'every picture used is one the app loads for that tala',r.unknown.slice(0,8));
await b.close(); console.log(bad?'SOME FAILED':'ALL PASSED'); process.exit(bad); })();
