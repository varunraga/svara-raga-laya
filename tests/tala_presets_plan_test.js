// Adapted from the RAGA Music Classes test of the same feature.
// Run: python3 -m http.server 8765 &  then  node tests/tala_presets_plan_test.js
const { chromium, devices } = require('playwright');
const fails=[]; const bad=(...a)=>{fails.push(a.join(' '));console.log('FAIL',...a)};
const ok=(c,n,x)=>{ if(!c) bad(n,x===undefined?'':JSON.stringify(x)); else console.log('ok  ',n); };
(async()=>{ const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
for(const [name,o] of [['laptop',{viewport:{width:1366,height:900}}],['phone',devices['Pixel 7']]]){
 console.log('==',name);
 const ctx=await b.newContext(o); const p=await ctx.newPage(); await p.addInitScript(()=>{ try{ localStorage.setItem('srl_tala_countin','0'); }catch(e){} }); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('dialog',d=>d.accept());
 await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1500);
 await p.evaluate(()=>{ document.querySelector('.tab[data-tab="laya"]').click(); document.querySelector('#talaBuildFold').open = true; });
 await p.waitForTimeout(500);
 ok(errs.length===0,'no page errors on load',errs);
 const st=()=>p.evaluate(()=>({type:talaType,cp:talaChapuPreset,jaati:talaJaati,kalai:talaKalai,nadai:talaNadai,n:talaAngas.map(a=>a.type[0]).join(''),beats:talaCurrentBeats().length,sel:$('#talaPresetSel').value,name:talaPatternName()}));
 const pick=k=>p.evaluate(k=>{ const s=$('#talaPresetSel'); s.value=k; s.dispatchEvent(new Event('change',{bubbles:true})); },k);
 let t=await st(); ok(t.sel==='adi1' && t.name==='Adi' && t.beats===8,'opens on Adi (1 kalai)',t);
 const vis=await p.evaluate(()=>['#talaType','#talaSuladiPreset','#talaChapuPreset'].map(i=>getComputedStyle($(i).closest('.field')).display)); ok(vis.every(x=>x==='none'),'old Tala type / Suladi / Chapu boxes are hidden',vis);
 await pick('adi2'); t=await st(); ok(t.kalai===2 && t.n==='ldd' && t.beats===16 && t.sel==='adi2' && /Eradu Kalai/.test(t.name),'Adi 2 kalai',t);
 await pick('rupakam'); t=await st(); ok(t.n==='ad' && t.kalai===1 && t.beats===3 && t.sel==='rupakam' && t.name==='Rupakam','Rupakam (Anudhruta + Dhruta)',t);
 await pick('adiTishra'); t=await st(); ok(t.nadai==='tishra' && t.n==='ldd' && t.sel==='adiTishra' && /Tishra Nadai/.test(t.name),'Adi Tishra nadai',t);
 await pick('khandaChapu'); t=await st(); ok(t.type==='chapu' && t.cp==='khanda' && t.sel==='khandaChapu' && t.beats===3,'Khanda Chapu',t);
 await pick('mishraChapu'); t=await st(); ok(t.type==='chapu' && t.cp==='mishra' && t.sel==='mishraChapu' && t.beats===4,'Mishra Chapu',t);
 await pick('vilomaChapu'); t=await st(); ok(t.type==='chapu' && t.cp==='viloma' && t.sel==='vilomaChapu','Viloma Chapu',t);
 await pick('ataKhanda'); t=await st(); ok(t.type==='suladi' && t.jaati==='khanda' && t.n==='lldd' && t.nadai==='normal' && t.kalai===2 && t.beats===28 && t.sel==='ataKhanda','Ata Khanda jaati, Chatushra nadai, 2 kalai (28 beats)',t);
 await pick('adi1'); t=await st(); ok(t.type==='suladi' && t.jaati==='chatushra' && t.kalai===1 && t.nadai==='normal' && t.sel==='adi1','back from Chapu/Khanda to Adi cleanly',t);
 await p.evaluate(()=>$('#talaAddLaghu').click()); t=await st(); ok(t.sel==='','editing the pattern shows Custom',t);
 await pick('o:dhruva'); t=await st(); ok(t.n==='ldll' && t.sel==='o:dhruva','Other talas still reachable (Dhruva)',t);
 await pick('adi1');
 // ---- circle view replaces Boxes ----
 const sw=await p.evaluate(()=>[...document.querySelectorAll('#talaViewSw button')].map(b=>b.textContent)); ok(JSON.stringify(sw)===JSON.stringify(['Hand','Circle']),'switch is Hand | Circle (no Boxes)',sw);
 await p.evaluate(()=>document.querySelector('#talaViewSw [data-v="circle"]').click());
 let c=await p.evaluate(()=>({wrap:getComputedStyle($('#talaCircleWrap')).display, hand:getComputedStyle($('#talaHandPhoto')).display, segs:document.querySelectorAll('#talaCircle .tc-seg').length, tl:getComputedStyle($('.tala-timeline-wrap')).display, main:$('#tcMain').textContent, sub:$('#tcSub').textContent, nums:document.querySelectorAll('#talaCircle .tc-num').length, syms:[...document.querySelectorAll('#talaCircle .tc-sym')].map(x=>x.textContent).join('')}));
 ok(c.wrap==='block' && c.hand==='none' && c.segs===8 && c.tl==='none','circle shown, hand hidden, 8 segments, box strip gone',c);
 ok(c.main==='8 beats' && /80 BPM/.test(c.sub),'idle centre shows the beat count and BPM (the name sits above the circle)',c); ok(c.nums===8 && c.syms==='|OO' || c.syms.length===3,'beat numbers and anga symbols drawn',c);
 await p.evaluate(()=>{ talaSetBpm(200); $('#talaPlay').click(); }); await p.waitForTimeout(700);
 const m1=await p.evaluate(()=>({act:document.querySelectorAll('#talaCircle .tc-seg.active').length, tr:$('#tcNeedle').getAttribute('transform'), main:$('#tcMain').textContent}));
 await p.waitForTimeout(110);
 const m2=await p.evaluate(()=>({tr:$('#tcNeedle').getAttribute('transform')}));
 ok(m1.act===1 && m1.tr!==m2.tr,'one beat glows and the needle sweeps smoothly',{m1,m2});
 const ang=await p.evaluate(()=>{ const a=[]; return new Promise(r=>{ let n=0; const iv=setInterval(()=>{ const m=($('#tcNeedle').getAttribute('transform')||'rotate(0').match(/rotate\(([\d.]+)/); a.push(m?parseFloat(m[1]):0); if(++n>40){clearInterval(iv); r(a);} },50); }); });
 const mono=ang.every((x,i)=>i===0||x>=ang[i-1]-0.5||ang[i-1]>300); ok(mono,'needle only moves clockwise',ang.slice(0,14));
 await p.evaluate(()=>$('#talaPlay').click()); await p.waitForTimeout(200);
 c=await p.evaluate(()=>({act:document.querySelectorAll('#talaCircle .tc-seg.active').length,tr:$('#tcNeedle').getAttribute('transform'),main:$('#tcMain').textContent}));
 ok(c.act===0 && /rotate\(0/.test(c.tr) && c.main==='8 beats','stopping resets the circle',c);
 await pick('khandaChapu'); c=await p.evaluate(()=>({segs:document.querySelectorAll('#talaCircle .tc-seg').length,syms:document.querySelectorAll('#talaCircle .tc-sym').length}));
 ok(c.segs===2 && c.syms===0,'Khanda Chapu circle: 2 beats (2 + 3 aksharas), one arc each',c);
 await pick('adiTishra'); c=await p.evaluate(()=>document.querySelectorAll('#talaCircle .tc-seg').length); const tb2=await p.evaluate(()=>talaCurrentBeats().length); { const nb=await p.evaluate(()=>talaBeatCount(talaCurrentBeats())); ok(c===nb && nb<tb2,'Tishra nadai circle: one segment per real beat, not per strike',[c,nb,tb2]); }
 const stored=await p.evaluate(()=>localStorage.getItem('srl_tala_view')); ok(stored==='circle','view choice remembered',stored);
 await pick('adi1'); await p.evaluate(()=>{ talaSetBpm(80); });
 // ---- count-in ----
 await pick('o:eka');
 await p.evaluate(()=>{ window.__clk=[]; const o=talaClickSound; window.talaClickSound=function(g,s){ window.__clk.push(!!s); return o.apply(this,arguments); }; talaSetBpm(250); $('#talaCountInBtn').click(); $('#talaPlay').click(); });
 await p.waitForTimeout(2600);
 const lbl=await p.evaluate(()=>{ const l=window.__clk.slice(); $('#talaPlay').click(); return l; });
 ok(lbl.length>=5 && lbl.slice(0,3).every(x=>x===true) && lbl.slice(3,5).every(x=>x===false),'count-in is 3 soft clicks, then the loop',lbl);
 await p.evaluate(()=>{ $('#talaCountInBtn').click(); window.__clk=[]; $('#talaPlay').click(); }); await p.waitForTimeout(900);
 const l2=await p.evaluate(()=>{ const l=window.__clk.slice(); $('#talaPlay').click(); return l; }); ok(l2.length>=2 && l2.every(x=>x===false),'count-in off: no soft clicks',l2);
 // ---- tempo plan ----
 await pick('rupakam');
 await p.evaluate(()=>{ localStorage.removeItem('srl_tala_plan'); talaPlan.saved=false; talaPlan.kind='ramp'; talaPlan.ramp={from:60,to:100,rounds:2,by:10}; talaSetBpm(180); $('#talaTrainBtn').click(); });
 const tb=await p.evaluate(()=>({box:getComputedStyle($('#talaTrainBox')).display, tiles:[...document.querySelectorAll('#talaPlanTiles .tp-tile b')].map(x=>x.textContent).join('|'), on:document.querySelector('#talaPlanTiles .on').dataset.kind, from:$('#talaRampLo').value, to:$('#talaRampHi').value, lab:$('#talaRampLoL').textContent, add:getComputedStyle($('#talaPlanAdd')).display, build:getComputedStyle($('#talaPlanBuild')).display, btn:$('#talaTrainBtn').textContent}));
 ok(tb.box!=='none' && tb.tiles==='Gradual ramp|Up and down|Mixed tempos' && tb.on==='ramp' && tb.from==='180' && tb.to==='220' && /Start at/.test(tb.lab) && tb.build!=='none' && tb.btn==='Tempo plan','opens on Gradual ramp, Start at = your tempo, 3 plan types',tb);
 const addHid=await p.evaluate(()=>getComputedStyle($('#talaPlanMixed')).display); ok(addHid==='none','Add step is hidden outside Mixed tempos',addHid);
 const setR=(lo,hi,rd,by)=>p.evaluate(([lo,hi,rd,by])=>{ [['#talaRampLo',lo],['#talaRampHi',hi],['#talaRampRounds',rd],['#talaRampBy',by]].forEach(x=>{ $(x[0]).value=x[1]; $(x[0]).dispatchEvent(new Event('input',{bubbles:true})); }); return {steps:talaPlan.steps.map(x=>x.join('x')).join(' '), prev:$('#talaPlanPrev').textContent, note:$('#talaPlanNote').textContent}; },[lo,hi,rd,by]);
 let r=await setR(60,100,2,10); ok(r.steps==='2x60 2x70 2x80 2x90 2x100','ramp up 60 to 100 by 10',r);
 r=await setR(60,100,3,30); ok(r.steps==='3x60 3x90 3x120' && /rounded up to 120/.test(r.note),'uneven range 60 to 100 by 30 gives 60, 90, 120 with a note',r);
 r=await setR(100,60,2,20); ok(r.steps==='2x100 2x80 2x60' && r.note==='','a start above the end ramps slower: 100, 80, 60',r);
 r=await setR(100,60,2,30); ok(r.steps==='2x100 2x70 2x40' && /rounded down to 40/.test(r.note),'slower ramp, uneven: rounded down to 40',r);
 r=await setR(440,500,1,30); ok(r.steps==='1x440 1x470 1x500' || /limit/.test(r.note),'rounding never passes 500',r);
 r=await setR(440,490,1,30); ok(r.steps.split(' ').every(x=>+x.split('x')[1]<=500),'a ramp whose rounding would pass 500 stays within the limit',r);
 r=await setR(60,60,2,10); ok(/same/.test(r.prev),'start = end is refused with a message',r);
 r=await setR(60,100,2,0); ok(/at least 1/.test(r.prev),'Change by 0 is refused',r);
 await p.evaluate(()=>{ document.querySelector('#talaPlanTiles [data-kind="updown"]').click(); }); r=await setR(60,100,2,20);
 ok(r.steps==='2x60 2x80 2x100 2x80 2x60','Up and down: 60, 80, 100, 80, 60',r);
 const ud=await p.evaluate(()=>$('#talaRampLoL').textContent+'/'+$('#talaRampHiL').textContent); ok(ud==='Lowest (BPM)/Highest (BPM)','Up and down labels are Lowest / Highest',ud);
 r=await setR(60,100,2,10); await p.evaluate(()=>document.querySelector('#talaPlanEdit').click());
 const ed=await p.evaluate(()=>({k:talaPlan.kind,n:talaPlan.steps.length,add:getComputedStyle($('#talaPlanAdd')).display,rows:document.querySelectorAll('#talaPlanRows .tp-row').length}));
 ok(ed.k==='mixed' && ed.n===9 && ed.rows===9 && ed.add!=='none','Edit these steps turns the generated steps into Mixed tempos',ed);
 await p.evaluate(()=>document.querySelector('#talaPlanRows [data-i="0"][data-k="0"][data-d="1"]').click()); let r1=await p.evaluate(()=>talaPlan.steps[0][0]); ok(r1===3,'+ on rounds adds a round',r1);
 await p.evaluate(()=>document.querySelector('#talaPlanRows [data-i="0"][data-k="1"][data-d="1"]').click()); r1=await p.evaluate(()=>talaPlan.steps[0][1]); ok(r1===61,'+ on BPM adds 1',r1);
 await p.evaluate(()=>document.querySelector('#talaPlanAdd').click()); const addn=await p.evaluate(()=>talaPlan.steps.length); ok(addn===10,'Add another step adds one',addn);
 await p.evaluate(()=>document.querySelector('#talaPlanRows [data-del="9"]').click()); const deln=await p.evaluate(()=>talaPlan.steps.length); ok(deln===9,'✕ removes a step',deln);
 await p.evaluate(()=>{ document.querySelector('#talaPlanTiles [data-kind="ramp"]').click(); document.querySelector('#talaPlanTiles [data-kind="mixed"]').click(); }); const keepc=await p.evaluate(()=>talaPlan.steps.length+':'+talaPlan.steps[0].join('x')); ok(keepc==='9:3x61','your custom steps come back when you return to Mixed tempos',keepc);
 const planSaved=await p.evaluate(()=>JSON.parse(localStorage.getItem('srl_tala_plan')||'null')); ok(planSaved && planSaved.kind==='mixed' && planSaved.steps.length===9,'the plan is remembered',planSaved);
 await p.evaluate(()=>{ localStorage.removeItem('srl_tala_plan'); talaPlan.custom=null; document.querySelector('#talaPlanTiles [data-kind="ramp"]').click(); document.querySelector('#talaPlanTiles [data-kind="mixed"]').click(); });
 const exm=await p.evaluate(()=>{ talaPlan.custom=null; document.querySelector('#talaPlanTiles [data-kind="ramp"]').click(); talaSetBpm(90); document.querySelector('#talaPlanTiles [data-kind="ramp"]').click(); document.querySelector('#talaPlanTiles [data-kind="mixed"]').click(); return talaPlan.steps.map(x=>x.join('x')).join(' '); }); ok(exm==='2x90','Mixed tempos starts with one step at your current tempo, no sample pattern',exm);
 await p.evaluate(()=>{ document.querySelector('#talaPlanTiles [data-kind="updown"]').click(); }); let hi=await setR(60,100,2,20); await p.evaluate(()=>document.querySelector('#talaRampStart [data-s="high"]').click());
 hi=await p.evaluate(()=>({steps:talaPlan.steps.map(x=>x[1]).join(),prev:$('#talaPlanPrev').textContent,on:document.querySelector('#talaRampStart .on').dataset.s,box:getComputedStyle($('#talaRampStartBox')).display}));
 ok(hi.steps==='100,80,60,80,100' && hi.on==='high' && hi.box!=='none','Up and down, start from High: 100, 80, 60, 80, 100',hi);
 await p.evaluate(()=>document.querySelector('#talaRampStart [data-s="low"]').click()); const lo2=await p.evaluate(()=>talaPlan.steps.map(x=>x[1]).join()); ok(lo2==='60,80,100,80,60','start from Low: 60, 80, 100, 80, 60',lo2);
 await p.evaluate(()=>document.querySelector('#talaPlanTiles [data-kind="ramp"]').click()); const nb=await p.evaluate(()=>getComputedStyle($('#talaRampStartBox')).display); ok(nb==='none','the Start from choice only shows for Up and down',nb);
 await p.evaluate(()=>document.querySelector('#talaPlanTiles [data-kind="mixed"]').click());
 // play: finish = stop
 const rec=()=>p.evaluate(()=>{ window.__bpm=[]; window.__st=new Set(); window.__iv=setInterval(()=>{ const v=+$('#talaTempo').value; const a=window.__bpm; if(a[a.length-1]!==v) a.push(v); window.__st.add($('#talaTrainStatus').textContent); },25); });
 await p.evaluate(()=>{ talaPlan.kind='mixed'; talaPlan.steps=[[2,200],[1,240],[2,160]]; talaPlan.finish='stop'; talaPlanSync(true); talaPlanFinSync(); talaSetBpm(180); });
 await rec(); await p.evaluate(()=>$('#talaPlay').click()); await p.waitForTimeout(6800);
 const fs=await p.evaluate(()=>({pl:talaPlaying,s:window.__bpm.slice(),st:[...window.__st],t:+$('#talaTempo').value})); await p.evaluate(()=>clearInterval(window.__iv));
 console.log('   plan sequence',fs.s.join(','),'|',fs.st.filter(x=>x).slice(0,3).join(' // '));
 const ix=[200,240,160].map(v=>fs.s.indexOf(v)); ok(!fs.pl && ix.every(i=>i>=0) && ix[0]<ix[1] && ix[1]<ix[2],'finish = stop: plays 200, 240, 160 and stops by itself',fs);
 ok(fs.t===180,'...and your own tempo comes back',fs.t);
 ok(fs.st.some(x=>/^Step 1 of 3 · 200 BPM · round 1 of 2 · next: 240 BPM/.test(x)),'live line names the step, round and the next tempo',fs.st);
 const cues=await p.evaluate(()=>window.__tempoCue||[]); ok(cues.join()==='240,160','a tempo-change signal fires at each change (240, 160), not at the start',cues);
 // finish = hold
 await p.evaluate(()=>{ talaPlan.finish='hold'; talaSetBpm(180); }); await rec(); await p.evaluate(()=>$('#talaPlay').click()); await p.waitForTimeout(7000);
 const hs=await p.evaluate(()=>({pl:talaPlaying,t:+$('#talaTempo').value,st:$('#talaTrainStatus').textContent})); await p.evaluate(()=>{ clearInterval(window.__iv); $('#talaPlay').click(); });
 ok(hs.pl && hs.t===160 && /Holding at 160/.test(hs.st),'finish = hold: keeps playing at the last tempo',hs);
 // finish = repeat
 await p.evaluate(()=>{ talaPlan.steps=[[1,200],[1,240]]; talaPlan.finish='repeat'; talaPlanSync(true); talaSetBpm(180); }); await rec(); await p.evaluate(()=>$('#talaPlay').click()); await p.waitForTimeout(4200);
 const rs=await p.evaluate(()=>({pl:talaPlaying,s:window.__bpm.slice()})); await p.evaluate(()=>{ clearInterval(window.__iv); });
 const tail=rs.s.filter(v=>v!==180).join(); ok(rs.pl && /^200,240,200,240/.test(tail),'finish = repeat: goes round again',rs);
 // changing the tempo yourself pauses; Resume brings it back
 await p.evaluate(()=>talaSetBpm(150)); await p.waitForTimeout(1800);
 const ps=await p.evaluate(()=>({st:$('#talaTrainStatus').textContent,btn:getComputedStyle($('#talaTrainResume')).display,t:+$('#talaTempo').value}));
 ok(/paused/i.test(ps.st) && ps.btn!=='none' && ps.t===150,'changing the tempo yourself pauses the plan and shows Resume plan',ps);
 await p.evaluate(()=>$('#talaTrainResume').click()); const rb=await p.evaluate(()=>getComputedStyle($('#talaTrainResume')).display); ok(rb==='none','Resume plan hides the button',rb);
 await p.evaluate(()=>$('#talaPlay').click()); await p.waitForTimeout(300);
 const keep=await p.evaluate(()=>+$('#talaTempo').value); ok(keep===150 || keep===180,'stopping leaves a sensible tempo',keep);
 await p.evaluate(()=>{ $('#talaTrainBtn').click(); talaSetBpm(80); });
 // ---- empty state and quick start ----
 await p.evaluate(()=>{ $('#talaClearAll').click(); document.querySelector('#talaViewSw [data-v="circle"]').click(); });
 const em=await p.evaluate(()=>({q:getComputedStyle($('#talaQuick')).display,txt:$('#talaCircle').textContent,btns:[...document.querySelectorAll('#talaQuick button')].map(b=>b.textContent).join('|')}));
 ok(em.q!=='none' && /Pick a tala/.test(em.txt) && em.btns==='Adi|Rupakam|Khanda Chapu|Mishra Chapu','empty circle shows a placeholder and four quick-start buttons',em);
 await p.evaluate(()=>document.querySelector('#talaViewSw [data-v="hand"]').click()); const emh=await p.evaluate(()=>({q:getComputedStyle($('#talaQuick')).display,hand:getComputedStyle($('#talaHandPhoto')).display})); ok(emh.q!=='none' && emh.hand!=='none','Hand view shows the same quick-start row under the hand',emh);
 await p.evaluate(()=>document.querySelector('#talaQuick [data-q="khandaChapu"]').click()); const qk=await p.evaluate(()=>({sel:$('#talaPresetSel').value,q:getComputedStyle($('#talaQuick')).display,beats:talaCurrentBeats().length})); ok(qk.sel==='khandaChapu' && qk.q==='none' && qk.beats>0,'tapping Khanda Chapu loads it and the row disappears',qk);
 await p.evaluate(()=>document.querySelector('#talaViewSw [data-v="hand"]').click());
 // ---- Tanpura row: its own Play; a Tanpura started here stops with the tala ----
 await p.evaluate(()=>{ if(tpPlaying) tpStop(true); if(talaPlaying) $('#talaPlay').click(); });
 await p.evaluate(()=>{ $('#talaPlay').click(); }); await p.waitForTimeout(400);
 ok(await p.evaluate(()=>talaPlaying && !tpPlaying),'Tala Play alone does not start the Tanpura');
 await p.evaluate(()=>$('#talaPlay').click()); await p.waitForTimeout(200);
 await p.evaluate(()=>$('#talaTpPlay').click()); await p.waitForTimeout(300);
 ok(await p.evaluate(()=>tpPlaying && $('#talaTpPlay').classList.contains('on') && talaTpFromHere && !talaPlaying),'Tanpura row: its Play starts the Tanpura alone');
 await p.evaluate(()=>$('#talaPlay').click()); await p.waitForTimeout(500);
 ok(await p.evaluate(()=>tpPlaying && talaPlaying),'Tala joins the running Tanpura');
 await p.evaluate(()=>{ if(talaPvIsOpen) $('#pvClose').click(); $('#talaPlay').click(); }); await p.waitForTimeout(400);
 ok(await p.evaluate(()=>!talaPlaying && !tpPlaying),'Tanpura started on the Tala tab stops when the Tala stops');
 await p.evaluate(()=>$('#talaTpPlay').click()); await p.waitForTimeout(300); await p.evaluate(()=>$('#talaTpPlay').click()); await p.waitForTimeout(300);
 ok(await p.evaluate(()=>!tpPlaying && !talaTpFromHere),'Tanpura row: Play again stops it');
 await p.evaluate(()=>{ tpStart(); }); await p.waitForTimeout(300);
 await p.evaluate(()=>$('#talaPlay').click()); await p.waitForTimeout(400); await p.evaluate(()=>{ if(talaPvIsOpen) $('#pvClose').click(); $('#talaPlay').click(); }); await p.waitForTimeout(400);
 ok(await p.evaluate(()=>!talaPlaying && tpPlaying),'Tanpura started from the Tanpura tab keeps playing after the Tala stops');
 await p.evaluate(()=>tpStop(true));
 ok(await p.evaluate(()=>!document.querySelector('#talaWithTpBtn')),'the old With Tanpura chip is gone');

 ok(errs.length===0,'no page errors at the end',errs);
 await p.evaluate(()=>{ talaSetBpm(80); $('#talaTrainBtn').click(); $('#talaCountInBtn').click(); }); await pick('adi1');
 await p.evaluate(()=>{ $('#talaTrainBtn').click(); });
 await p.evaluate(()=>{ document.querySelector('#talaViewSw [data-v="circle"]').click(); document.querySelector('#talaPresetSel').scrollIntoView({block:'start'}); }); await p.waitForTimeout(300);
 await p.screenshot({path:'/tmp/s31_'+name+'.png'});
 await p.evaluate(()=>{ talaSetBpm(120); $('#talaPlay').click(); }); await p.waitForTimeout(1400); await p.screenshot({path:'/tmp/s31p_'+name+'.png'}); await p.evaluate(()=>$('#talaPlay').click());
 await ctx.close(); }
console.log(fails.length? 'PROBLEMS '+fails.length : 'ALL OK'); await b.close(); })();
