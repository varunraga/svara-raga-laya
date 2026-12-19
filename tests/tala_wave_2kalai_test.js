// A 2 kalai wave (repeats merged into one wave) uses the palm-touch pictures (pb_*): they must be loaded. Run: node tests/tala_wave_2kalai_test.js <port>
const { chromium } = require('playwright'); let bad=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c||x===undefined?'':' '+JSON.stringify(x))); if(!c) bad=1;};
(async()=>{ const port=process.argv[2]; const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}); const p=await ctx.newPage();
await p.goto('http://localhost:'+port+'/index.html'); await p.waitForTimeout(2500);
await p.evaluate(()=>{ if(typeof goStudio==='function') goStudio('tala'); else go('laya'); }); await p.waitForTimeout(800);
const r=await p.evaluate(async()=>{ talaJaati='chatushra'; talaMukhi='trimukhi'; talaDwiNadai=false; talaType='suladi';
  const beats=talaFullBeatSequence(['laghu','dhruta','dhruta'].map(t=>({type:t,kalai:2,nadai:'normal'})),'chatushra');
  await talaHandEnsure(beats); const used=new Set(); beats.forEach((x,i)=>{ for(let k=0;k<=40;k++) used.add(talaHandChoose(beats,i,k/40)); });
  return {missing:[...used].filter(k=>!talaHandFrames[k]), pb:Object.keys(talaHandFrames).filter(k=>/^pb_/.test(k)).length}; });
ok(r.pb===8,'the 8 palm-touch pictures are loaded for a 2 kalai wave',r.pb);
ok(r.missing.length===0,'every picture the wave picks is loaded',r.missing);
await b.close(); process.exit(bad); })();
