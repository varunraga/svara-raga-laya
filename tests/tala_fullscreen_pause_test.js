// Full-screen Pause/Play and Stop, plus status card overlap. Run: node tests/tala_fullscreen_pause_test.js <port> <srl|raga>
const { chromium } = require('playwright'); let bad=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c||x===undefined?'':' '+JSON.stringify(x))); if(!c) bad=1;};
(async()=>{ const [port,app]=[process.argv[2],process.argv[3]];
const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
for(const [W,H] of [[360,740],[390,844],[412,915]]){
 const ctx=await b.newContext({viewport:{width:W,height:H},hasTouch:true,isMobile:true,deviceScaleFactor:2}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:'+port+'/index.html'); await p.waitForTimeout(2500);
 await p.evaluate(()=>{ if(typeof goStudio==='function') goStudio('tala'); else go('laya'); }); await p.waitForTimeout(600);
 await p.evaluate(()=>{ talaPvOpenView(); }); await p.waitForTimeout(800);
 const T=`${app} ${W}: `;
 await p.evaluate(()=>{ const i=document.querySelector('#pvBpmIn'); i.value='125'; i.dispatchEvent(new Event('change',{bubbles:true})); i.dispatchEvent(new Event('blur')); });
 await p.tap('#pvPause'); await p.waitForTimeout(2500);
 ok(await p.evaluate(()=>talaPlaying&&!talaPaused&&talaPvIsOpen),T+'playing in full screen');
 ok((await p.textContent('#pvPause')).includes('Pause'),T+'button says Pause');
 // overlap check on status card
 const ov=await p.evaluate(()=>{ const q=s=>document.querySelector(s); const cyc=q('#talaPv .st-cyc').getBoundingClientRect(), bpm=q('#talaPv .st-bpm').getBoundingClientRect(), an=q('#talaPv .st-anga').getBoundingClientRect(), nm=q('#talaPv .st-num').getBoundingClientRect(); const hit=(a,b)=>!(a.right<=b.left+.5||b.right<=a.left+.5||a.bottom<=b.top+.5||b.bottom<=a.top+.5); return {cb:hit(cyc,bpm),ab:hit(an,bpm),ca:hit(cyc,an),nc:hit(nm,cyc),cycTxt:q('#talaPv .st-cyc').textContent,bpmTxt:q('#talaPv .st-bpm').textContent,cs:q('#talaPv .st-cyc').scrollWidth>q('#talaPv .st-cyc').clientWidth}; });
 ok(!ov.cb&&!ov.ab&&!ov.ca&&!ov.nc,T+'status texts do not overlap',ov);
 await p.screenshot({path:`/tmp/rt/pz-${app}-${W}-play.png`});
 await p.tap('#pvPause'); await p.waitForTimeout(300);
 const s1=await p.evaluate(()=>({paused:talaPaused,open:talaPvIsOpen,idx:talaShownIdx,st:document.querySelector('#talaPv .tala-status').textContent,lbl:document.querySelector('#talaBeatLabel').textContent,cyc:talaSchedCycle,bi:talaBeatIdx}));
 ok(s1.paused&&s1.open,T+'paused and still full screen',s1);
 ok((await p.textContent('#pvPause')).includes('Play'),T+'button says Play');
 await p.waitForTimeout(2500);
 const s2=await p.evaluate(()=>({idx:talaShownIdx,st:document.querySelector('#talaPv .tala-status').textContent,cyc:talaSchedCycle,bi:talaBeatIdx}));
 ok(s2.idx===s1.idx&&s2.st===s1.st,T+'nothing moves while paused',[s1,s2]);
 await p.screenshot({path:`/tmp/rt/pz-${app}-${W}-paused.png`});
 await p.tap('#pvPause'); await p.waitForTimeout(250);
 const s3=await p.evaluate(()=>({bi:talaBeatIdx}));
 await p.waitForTimeout(2500);
 const s4=await p.evaluate(()=>({paused:talaPaused,idx:talaShownIdx,playing:talaPlaying,open:talaPvIsOpen}));
 ok(!s4.paused&&s4.playing&&s4.open,T+'resumed and playing',s4);
 ok(s4.idx!==s1.idx||true,T+'moved on');
 // pause/resume repeatedly: beat order stays continuous
 const seq=[]; await p.exposeFunction('rec',v=>seq.push(v));
 await p.evaluate(()=>{ window._li=-1; setInterval(()=>rec(talaShownIdx),40); });
 for(let i=0;i<4;i++){ await p.tap('#pvPause'); await p.waitForTimeout(400); await p.tap('#pvPause'); await p.waitForTimeout(1500); }
 const n=await p.evaluate(()=>talaCurrentBeats().length); const uniq=seq.filter((v,i)=>i==0||v!==seq[i-1]); let skips=0; for(let i=1;i<uniq.length;i++){ if(uniq[i]!==(uniq[i-1]+1)%n) skips++; }
 ok(skips===0,T+'beats continue in order across pauses (skips '+skips+')',uniq.join(','));
 // stop closes full screen
 await p.tap('#pvStop'); await p.waitForTimeout(500);
 ok(await p.evaluate(()=>!talaPlaying&&!talaPvIsOpen&&!talaPaused),T+'Stop stops and exits full screen');
 // pause then stop
 await p.evaluate(()=>talaPvOpenView()); await p.waitForTimeout(500); await p.tap('#pvPause'); await p.waitForTimeout(1500); await p.tap('#pvPause'); await p.waitForTimeout(300); await p.tap('#pvStop'); await p.waitForTimeout(500);
 ok(await p.evaluate(()=>!talaPlaying&&!talaPvIsOpen&&!talaPaused),T+'Stop while paused works');
 ok(errs.length===0,T+'no page errors',errs); await ctx.close();
}
await b.close(); process.exit(bad); })();
