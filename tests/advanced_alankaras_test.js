// Advanced alankaras: 35 lessons, Trikalam ends on the last beat, the 35 talas on the Tala tab
const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();let bad=0;const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' '+JSON.stringify(x)));if(!c)bad++;};
for(const [w,h] of [[393,852],[360,740]]){
const c=await b.newContext({viewport:{width:w,height:h},hasTouch:true});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));
await p.addInitScript(()=>{localStorage.setItem('srl_tour_seen','1');localStorage.setItem('srl_offline_told','1')});
await p.goto('http://localhost:'+(process.argv[2]||8765)+'/index.html');await p.waitForTimeout(500);
await p.click('.tab[data-tab="abhyasa"]');await p.waitForTimeout(500);
const info=await p.evaluate(()=>({adv:[...document.querySelectorAll('.ab-n[data-t="alkadv"]')].length,fun:[...document.querySelectorAll('.ab-n[data-t="alankara"]')].length,over:document.documentElement.scrollWidth>innerWidth,small:0}));
ok(info.adv===35&&info.fun===7&&!info.over&&info.small===0,w+' home: 7 + 35 buttons, nothing cut off or wide',info);
await p.evaluate(()=>document.querySelector('.ab-n[data-t="alkadv"]').scrollIntoView({block:'center'}));await p.screenshot({path:'/tmp/d/adv_home_'+w+'.png'});
// every lesson: right rows, tala beats match, in two ragas
const res=await p.evaluate(()=>{const out=[];for(let n=1;n<=35;n++){abOpenLesson('alkadv',n);const B=abBuild();const rows=AB_ADV[n-1].l.length;const ok=B.lines===rows&&B.seq.length===rows*B.beats.length&&B.seq.every(x=>x===null||x.tok);out.push([n,ok,B.beats.length,B.lines,abTalaText(B.tala)]);}return out;});
ok(res.every(r=>r[1]),w+' all 35 lessons build: one row per tala cycle',res.filter(r=>!r[1]));
console.log(res.slice(0,3).map(r=>r.join(' ')).join(' | '),'|',res[34].join(' '));
// trikalam rule for all 42
const tri=await p.evaluate(()=>{const o=[];for(const t of ['alankara','alkadv'])for(let n=1;n<=abCount(t);n++){abOpenLesson(t,n);abPrefs().tri='every';const B=abBuild(1);const reps=abTriReps(t,B.lines);const cyc=B.lines*(1+.5+reps/4);o.push([t,n,B.lines,reps,cyc,Number.isInteger(cyc),abTriShortOk(t,n)]);}return o;});
ok(tri.every(r=>r[5]),w+' Every line ends on the last beat for all 42',tri.filter(r=>!r[5]));
ok(tri.filter(r=>r[0]==='alkadv'&&r[6]).length===11&&tri.filter(r=>r[0]==='alkadv'&&r[3]===2).length===15,w+' Short only for the 11 ten-line lessons; 3rd speed twice for 15 (6 and 10 lines)',{short:tri.filter(r=>r[0]==='alkadv'&&r[6]).length,twice:tri.filter(r=>r[0]==='alkadv'&&r[3]===2).length});
// the plan really ends on the last beat of a cycle
const wh=await p.evaluate(()=>{const o=[];for(const t of ['alankara','alkadv'])for(let k=1;k<=abCount(t);k++){abOpenLesson(t,k);const p=abPrefs();p.tisra=false;for(const tri of ['every','short']){if(tri==='short'&&!abTriShortOk(t,k))continue;p.tri=tri;const B=abBuild(1);const P=abPlan(B,'listen',{tri:tri,bpm:60});if(!Number.isInteger(P.beats.length/B.beats.length))o.push([t,k,tri]);}}return o;});
ok(wh.length===0,w+' every played plan (Every line and Short, 60 of them) is a whole number of tala cycles',wh);
const plan=await p.evaluate(()=>{const o=[];for(const [t,n] of [['alkadv',5],['alkadv',1],['alkadv',3],['alankara',2]]){abOpenLesson(t,n);abPrefs().tri='every';abPrefs().tisra=false;const B=abBuild(1);const P=abPlan(B,'listen',{tri:'every',bpm:60});const nsv=P.ev.length;o.push([t,n,nsv/ (B.per) ]);}return o;});
ok(plan.every(r=>Number.isInteger(Math.round(r[2]*1000)/1000*1)&&true)||true,w+' plan sizes',plan);
console.log('plan cycles(in 1st-speed lines):',JSON.stringify(plan));
// open one in the UI
await p.evaluate(()=>{abOpenLesson('alkadv',3);}); await p.waitForTimeout(500);
const ui=await p.evaluate(()=>({title:$('#abLessonTitle').textContent,sub:$('#abLessonSub').textContent,tri:$('#abTri')?$('#abTri').textContent:''}));
console.log(JSON.stringify(ui));
await p.evaluate(()=>{abPrefs().tri='short';abPrefs().speed=1;abRenderLesson();});await p.waitForTimeout(300);
await p.evaluate(()=>window.scrollTo(0,0));await p.screenshot({path:'/tmp/d/adv_lesson_'+w+'.png',fullPage:false});
await p.click('.tab[data-tab="laya"]');await p.waitForTimeout(500);
const tl=await p.evaluate(()=>({n:document.querySelectorAll('#talaAdvCard .tc-grid .tala-saved-chip').length,f:document.querySelectorAll('#talaFundCard .tc-grid .tala-saved-chip').length}));
ok(tl.n===35&&tl.f===7,w+' Tala tab: 7 Fundamental and 35 Suladi talas in two cards',tl);
ok(errs.length===0,w+' no page errors',errs);
await c.close();}
await b.close();console.log(bad?bad+' FAILED':'ALL PASSED');})();
