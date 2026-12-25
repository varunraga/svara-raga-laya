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
// a wave of several strikes in a short window (Tisra): the turn is done early, the hand rises higher between the touches, like the clap
{ const r=await p.evaluate(()=>{
    const mk=(g,no,sc)=>Array.from({length:sc},(_,s)=>({gesture:g,beatNo:no,sub:s,subCount:sc,durationFrac:1,aks:3}));
    const bs=[...mk('clap',0,3),...mk('wave',1,3)];
    const seq=i=>{ const o=[]; for(let k=0;k<20;k++) o.push(talaHandChoose(bs,i,k/20,.25)); return o; };
    return {cl:seq(2), w0:seq(3), w1:seq(4), w2:seq(5)};
  });
  ok(r.cl.some(k=>/^wu_/.test(k)) && !/^h_/.test(r.cl[19]), 'the last clap before a Tisra wave already turns the hand up at its end', r.cl.slice(-5));
  ok(!r.w0.some(k=>/^wu_/.test(k)), 'the first strike of the wave then starts palm up and comes straight down', r.w0.slice(0,4));
  ok(r.w0.includes('pb_07') && r.w0.some(k=>/^pr_/.test(k)), 'between two touches the palm rises above the resting height (pr_)', r.w0.slice(-6));
  ok(r.w1[0]==='pr_00' && r.w1.includes('pb_07'), 'the next touch comes down from the raised palm', r.w1.slice(0,3));
  ok(r.w2.includes('pb_07') && r.w2[0]==='pr_00', 'the last strike also comes down from the raised palm');
}
// the raised hand never reaches the top of the circle: the first rows of the picture hold no skin
{ const top=await p.evaluate(async()=>{ await talaHandEnsure([{gesture:'wave',subCount:2,sub:0,durationFrac:1},{gesture:'wave',subCount:2,sub:1,durationFrac:1}]); await new Promise(r=>setTimeout(r,2500));
    const c=document.createElement('canvas'); c.width=400; c.height=440; const x=c.getContext('2d'); const res={};
    for(const k of ['h_11','wu_23','pr_00','wd_12']){ talaHandDraw(x,c.width,c.height,k,k,1,false,0); const d=x.getImageData(0,0,c.width,c.height).data; let first=-1; for(let y=0;y<c.height&&first<0;y++) for(let xx=0;xx<c.width;xx++){ const i=(y*c.width+xx)*4, mx=Math.max(d[i],d[i+1],d[i+2]), mn=Math.min(d[i],d[i+1],d[i+2]); if(mx-mn>115){ first=y; break; } } res[k]=first; }
    return res; });
  Object.keys(top).forEach(k=>ok(top[k]>=26, 'raised picture '+k+' leaves room above the fingertips (first skin row '+top[k]+' of 440)'));
}
ok(errs.length===0,'no page errors',errs);
await b.close(); process.exit(bad); })();
