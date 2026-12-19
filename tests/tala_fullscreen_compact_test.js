// Full-screen Tala view, compact stack. Run: node tests/tala_fullscreen_compact_test.js <port> <srl|raga>
const { chromium } = require('playwright'); let bad=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c||x===undefined?'':' '+JSON.stringify(x))); if(!c) bad=1;};
(async()=>{ const [port,app]=[process.argv[2],process.argv[3]];
const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
for(const [W,H] of [[390,844],[360,640],[412,915]]) for(const view of ['hand','circle']){
 const ctx=await b.newContext({viewport:{width:W,height:H},hasTouch:true,isMobile:true,deviceScaleFactor:2}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:'+port+'/index.html'); await p.waitForTimeout(2500);
 await p.evaluate(v=>{ try{localStorage.setItem(app_key(),v);}catch(e){} function app_key(){ return typeof goStudio==='function'?'raga_tala_view':'srl_tala_view'; } },view);
 await p.reload(); await p.waitForTimeout(2200);
 await p.evaluate(()=>{ if(typeof goStudio==='function') goStudio('tala'); else go('laya'); }); await p.waitForTimeout(600);
 await p.evaluate(()=>talaPvOpenView()); await p.waitForTimeout(1200);
 const T=`${app} ${W}x${H} ${view}: `;
 const m=await p.evaluate(()=>{ const q=s=>document.querySelector(s), r=e=>{const x=e.getBoundingClientRect(); return {t:Math.round(x.top),b:Math.round(x.bottom),l:Math.round(x.left),r:Math.round(x.right),w:Math.round(x.width),h:Math.round(x.height)}};
  const hand=q('#talaPv .hand-med'), circ=q('#talaCircleWrap'); const stage=getComputedStyle(q('#pvHandSlot')).display;
  const vis=e=>e&&e.offsetParent!==null;
  return {open:q('#talaPv').classList.contains('open'), strow:r(q('#talaPv .tpv-strow')), status:r(q('#talaPv .tala-status')), sw:r(q('#pvViewSw')), hand:vis(hand)?r(hand):null, circ:vis(circ)?r(circ):null, strip:r(q('#pvStrip')), mix:r(q('#talaPv .tpv-mix')), bar:r(q('#talaPv .tpv-bar')), main:r(q('#talaPv .tpv-main')), mainScroll:q('#talaPv .tpv-main').scrollHeight-q('#talaPv .tpv-main').clientHeight, vw:innerWidth, vh:innerHeight, btns:[...document.querySelectorAll('#pvViewSw button')].map(x=>x.getAttribute('data-v')+':'+vis(x)), sub:q('#pvSub').textContent}; });
 ok(m.open,T+'full-screen opens');
 const stg=view==='hand'?m.hand:m.circ; ok(!!stg,T+'the '+view+' is shown',m);
 if(stg){ ok(stg.w>=(W===360?190:300),T+'size '+stg.w+' px wide',stg); ok(stg.b<=m.mix.t+1,T+'stage ends above the sliders',[stg.b,m.mix.t]); }
 ok(m.mainScroll<=1,T+'nothing is cut off (no scroll in the middle area)',m.mainScroll);
 ok(m.sw.t>=m.strow.t-1&&m.sw.b<=m.strow.b+1&&m.sw.l>=m.status.r-1,T+'Hand/Circle icons sit beside the status',[m.sw,m.status]);
 ok(m.mix.h<=60,T+'both sliders in one row ('+m.mix.h+' px)',m.mix);
 ok(m.bar.h<=70,T+'Play bar is slim ('+m.bar.h+' px)',m.bar);
 ok(m.bar.b<=H+1&&m.mix.b<=m.bar.t+1,T+'bar and sliders do not overlap',[m.mix,m.bar]);
 await p.screenshot({path:`/tmp/rt/fs-${app}-${W}-${view}.png`});
 // switch view with the icons
 const other=view==='hand'?'circle':'hand'; await p.tap(`#pvViewSw button[data-v="${other}"]`); await p.waitForTimeout(500);
 const sw=await p.evaluate(o=>({t:talaView, vis:(()=>{const e=document.querySelector(o==='hand'?'#talaPv .hand-med':'#talaCircleWrap'); return e&&e.offsetParent!==null&&e.getBoundingClientRect().width;})() }),other);
 ok(sw.t===other&&sw.vis>=150,T+'icon switch shows the '+other,sw);
 // play a moment: layout must not jump
 const before=await p.evaluate(()=>Math.round(document.querySelector('#talaPv .tpv-bar').getBoundingClientRect().top));
 await p.tap('#pvPause'); await p.waitForTimeout(1500);
 const aft=await p.evaluate(()=>({top:Math.round(document.querySelector('#talaPv .tpv-bar').getBoundingClientRect().top), sc:document.querySelector('#talaPv .tpv-main').scrollHeight-document.querySelector('#talaPv .tpv-main').clientHeight}));
 ok(Math.abs(aft.top-before)<=1&&aft.sc<=1,T+'layout steady while playing',[before,aft]);
 await p.screenshot({path:`/tmp/rt/fs-${app}-${W}-${view}-play.png`});
 await p.tap('#pvStop'); await p.waitForTimeout(300);
 ok(errs.length===0,T+'no page errors',errs); await ctx.close();
}
await b.close(); process.exit(bad); })();
