// Illustrated Tala hand: holds on the left palm, finger marking, and the Photo/Illustrated choice. Run: node tests/tala_hand_illus_test.js <port>
const { chromium } = require('playwright'); let bad=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c||x===undefined?'':' '+JSON.stringify(x))); if(!c) bad=1;};
(async()=>{ const port=process.argv[2];
const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:'+port+'/index.html'); await p.waitForTimeout(2500);
await p.evaluate(()=>{ go('laya'); }); await p.waitForTimeout(800);
ok(await p.evaluate(()=>talaHandStyle())==='illus','the illustrated hand is the default');
ok(await p.evaluate(()=>talaHandSrc('h_00'))==='img/hand4/h_00.webp','illustrated pictures come from img/hand4');
const r=await p.evaluate(async()=>{
  const adi=talaFullBeatSequence([{type:'laghu',kalai:1,nadai:'normal'},{type:'dhruta',kalai:1,nadai:'normal'},{type:'dhruta',kalai:1,nadai:'normal'}],'chatushra');
  await talaHandEnsure(adi);
  const stay=(idx,key)=>{ let n=0; for(let k=0;k<100;k++) if(talaHandChoose(adi,idx,k/100,.75)===key) n++; return n; };
  const out={n:adi.length,g:adi.map(b=>b.gesture)};
  const ci=adi.findIndex((b,i)=>b.gesture==='clap'&&adi[i+1]&&adi[i+1].gesture==='clap'||false);
  out.clapDown=[0,4].map(i=>adi[i].gesture==='clap'?stay(i,'h_00'):-1);
  const fi=adi.findIndex(b=>b.gesture!=='clap'&&b.gesture!=='wave'); out.fingerDown=stay(fi,'g_'+adi[fi].gesture+'_00');
  const wi=adi.findIndex(b=>b.gesture==='wave'); out.waveDown=stay(wi,'pb_07');
  out.touchU=[talaHandTouchU(adi,wi),talaHandTouchU(adi,fi)];
  // finger marking strength follows the window
  out.gl=[0,.1,.2,.3,.4,.5,.6,.7,.8,.9,1].map(u=>+talaHandFingerGl(u).toFixed(2));
  await new Promise(r=>setTimeout(r,9000));
  out.marks=Object.keys(talaHandMarks).length; out.masks=Object.keys(talaHandMasks).length;
  return out; });
console.log(JSON.stringify(r));
ok(r.fingerDown>=25,'a finger stays down on the palm for a good part of its beat (>=25%)',r.fingerDown);
ok(r.clapDown[0]>=25,'a clap stays down for a good part of its beat (>=25%)',r.clapDown);
ok(r.waveDown>=25,'a wave touches the left palm and stays for >=25% of its beat',r.waveDown);
ok(r.touchU[0]===.34&&r.touchU[1]===.34,'every touch lands at 34% of its window (single wave included)',r.touchU);
ok(r.gl[0]===0&&r.gl[5]===1&&r.gl[10]===0,'the finger marking is off at the ends and full while the finger rests',r.gl);
ok(r.masks>0&&r.marks===r.masks,'the glow/outline layer is made for every finger picture in the background',[r.marks,r.masks]);
// the picture shows the marking: compare a finger frame with and without it
const diff=await p.evaluate(async()=>{
  const c=document.createElement('canvas'); c.width=TALA_HAND_W; c.height=TALA_HAND_H; const x=c.getContext('2d');
  const k=Object.keys(talaHandMasks)[11]; const key=k; talaHandDraw(x,TALA_HAND_W,TALA_HAND_H,key,null,1,false,0); const a=x.getImageData(0,0,TALA_HAND_W,TALA_HAND_H).data.slice();
  talaHandDraw(x,TALA_HAND_W,TALA_HAND_H,key,null,1,false,1); const d=x.getImageData(0,0,TALA_HAND_W,TALA_HAND_H).data; let n=0; for(let i=0;i<d.length;i+=4) if(Math.abs(d[i+2]-a[i+2])>12) n++; return n; });
ok(diff>5000,'a counted finger is visibly marked (changed pixels)',diff);
// Settings: Photo <-> Illustrated
await p.evaluate(()=>{ document.querySelector('#btnSettings').click(); }); await p.waitForTimeout(400);
ok(await p.evaluate(()=>document.querySelector('#handStyleSeg [data-hs="illus"]').getAttribute('aria-pressed'))==='true','Settings shows Illustrated selected');
await p.evaluate(()=>document.querySelector('#handStyleSeg [data-hs="photo"]').click()); await p.waitForTimeout(2500);
ok(await p.evaluate(()=>talaHandStyle()==='photo'&&talaHandSrc('h_00')==='img/hand3/h_00.webp'),'Photo brings back the earlier pictures');
ok(await p.evaluate(()=>Object.keys(talaHandFrames).length>0),'the photo frames load after switching',await p.evaluate(()=>Object.keys(talaHandFrames).length));
ok(await p.evaluate(()=>{ const adi=talaCurrentBeats(); const wi=adi.findIndex(b=>b.gesture==='wave'); return talaHandTouchU(adi,wi); })===.25,'the photo hand keeps its own single-wave touch point (25%)');
await p.evaluate(()=>document.querySelector('#handStyleSeg [data-hs="illus"]').click()); await p.waitForTimeout(2500);
ok(await p.evaluate(()=>talaHandStyle()==='illus'&&Object.keys(talaHandFrames).length>0),'switching back to Illustrated works');
ok(errs.length===0,'no page errors',errs);
await b.close(); process.exit(bad); })();
