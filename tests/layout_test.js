// Checks the Tala tab changes: layout order, folds, Save visibility, full-screen tap (phone + PC), Circle full screen, no badge
const { chromium } = require('playwright');
const app = process.argv[2]; const url = app==='raga' ? 'http://localhost:8765/index.html' : 'http://localhost:8765/index.html';
(async()=>{ const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}); let fails=0; const errs=[];
 const ok=(n,c,x)=>{ console.log((c?'PASS ':'FAIL ')+n+(x!==undefined&&!c?'  '+JSON.stringify(x):'')); if(!c) fails++; };
 for(const mode of ['phone','laptop']){
  const o = mode==='phone' ? {viewport:{width:412,height:915},hasTouch:true,isMobile:true} : {viewport:{width:1366,height:900}};
  const ctx=await b.newContext(o); const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{ if(m.type()==='error') errs.push(m.text()); });
  await p.goto(url); await p.waitForTimeout(1500);
  if(app==='raga') await p.evaluate(()=>{ huAutoSoon=function(){}; huAutoCheck=function(){}; $$('.modal-backdrop.open').forEach(m=>closeModal(m.id)); go('studio'); goStudio('tala'); });
  else await p.click('.tab[data-tab="laya"]');
  await p.waitForTimeout(500);
  const T=mode+': ';
  // order (document order on phones)
  const order = await p.evaluate(()=>{ const ids=['talaPresetSel','talaTotal','talaBuildFold','talaViewSw','talaStatus','talaHandPhoto','talaTpStrip','talaTempo','talaVol','talaTickToggleBtn','talaPlay',document.getElementById('talaPlanCard')?'talaPlanCard':'talaPracticeFold','talaSaveBtn','talaSavedRow'];
    const els=ids.map(i=>document.getElementById(i)); return ids.filter((_,k)=>els[k]).map(i=>i).filter((id,k,a)=>true).map((id,k,arr)=>({id, pos:Array.prototype.indexOf.call(document.querySelectorAll('*'), document.getElementById(id))})); });
  const pos=Object.fromEntries(order.map(x=>[x.id,x.pos]));
  const seq=['talaPresetSel','talaTotal','talaBuildFold','talaViewSw','talaStatus','talaHandPhoto','talaTpStrip','talaTempo','talaVol','talaPlay',app==='raga'?'talaPracticeFold':'talaPlanCard','talaSaveBtn','talaSavedRow'];
  ok(T+'order: preset, summary, build fold, hand, Tanpura, tempo, click volume, Play, Practice, Save, saved', seq.every((id,k)=>k===0||pos[id]>pos[seq[k-1]]), pos);
  ok(T+'tick sound button sits beside the click volume', await p.evaluate(()=>document.getElementById('talaVol').closest('.tala-vol-row')===document.getElementById('talaTickToggleBtn').closest('.tala-vol-row')));
  ok(T+'no With Tanpura chip, no number badge', await p.evaluate(()=>!document.getElementById('talaWithTpBtn') && !document.getElementById('talaBadge') && !document.querySelector('.hand-canvas .badge')));
  ok(T+'Build fold is closed for a ready-made tala; Practice fold closed', await p.evaluate(()=>!document.getElementById('talaBuildFold').open && (!document.getElementById('talaPracticeFold') || !document.getElementById('talaPracticeFold').open)));
  ok(T+'Save this pattern hidden for a ready-made tala', !(await p.isVisible('#talaSaveBtn')));
  if(app==='raga'){
  ok(T+'Practice summary shows the state', await p.evaluate(()=>/Count-in on/.test(document.getElementById('talaPracticeHint').textContent)));
  await p.click('#talaPracticeFold summary'); await p.click('#talaCountInBtn');
  ok(T+'Count-in works from inside the fold and the summary follows', await p.evaluate(()=>talaCountIn===false && /Count-in off/.test(document.getElementById('talaPracticeHint').textContent)));
  } else {
  await p.click('#talaPractice summary');
  ok(T+'Practice helpers card opens with Count-in on', await p.evaluate(()=>{ const c=document.getElementById('talaCountInBtn'); return c.offsetParent!==null && c.getAttribute('aria-pressed')==='true'; }));
  await p.click('#talaCountInBtn');
  ok(T+'Count-in switch works', await p.evaluate(()=>talaCountIn===false && document.getElementById('talaCountInBtn').getAttribute('aria-pressed')==='false'));
  }
  await p.click('#talaCountInBtn');
  // build fold opens for custom, Save appears
  await p.selectOption('#talaPresetSel',''); 
  ok(T+'choosing Custom opens the build fold', await p.evaluate(()=>document.getElementById('talaBuildFold').open));
  await p.click('#talaAddLaghu'); ok(T+'Save shows once the pattern is your own', await p.isVisible('#talaSaveBtn'));
  await p.selectOption('#talaPresetSel','adi1'); await p.waitForTimeout(200);
  ok(T+'back on a ready-made tala Save hides again', !(await p.isVisible('#talaSaveBtn')));
  // tap hand -> full screen (both phone and PC)
  await p.click('#talaHandPhoto'); await p.waitForTimeout(300);
  ok(T+'tapping the hand opens the full-screen view', await p.evaluate(()=>talaPvIsOpen && !!document.querySelector('#pvHandSlot #talaHandPhoto')));
  ok(T+'idle full screen offers Play', await p.evaluate(()=>/Play/.test(document.getElementById('pvPause').textContent)));
  await p.click('#pvPause'); await p.waitForTimeout(500);
  ok(T+'Play inside it starts the tala', await p.evaluate(()=>talaPlaying && talaPvIsOpen));
  await p.click('#pvClose'); await p.waitForTimeout(300);
  ok(T+'✕ closes it, tala keeps playing, hand is back in the page', await p.evaluate(()=>!talaPvIsOpen && talaPlaying && !!document.querySelector('.tala-stage #talaHandPhoto')));
  await p.click('#talaHandPhoto'); await p.waitForTimeout(300); ok(T+'tapping again reopens it while playing', await p.evaluate(()=>talaPvIsOpen));
  await p.click('#pvStop'); await p.waitForTimeout(400);
  ok(T+'Stop stops and closes', await p.evaluate(()=>!talaPlaying && !talaPvIsOpen));
  // circle
  await p.evaluate(()=>{ talaView='circle'; talaViewApply(); });
  await p.click('#talaCircleWrap'); await p.waitForTimeout(300);
  ok(T+'tapping the circle opens full screen with the circle', await p.evaluate(()=>talaPvIsOpen && !!document.querySelector('#pvHandSlot #talaCircleWrap') && getComputedStyle(document.getElementById('talaCircleWrap')).display!=='none'));
  await p.click('#pvClose'); await p.waitForTimeout(300);
  ok(T+'circle goes back to the page', await p.evaluate(()=>!!document.querySelector('.tala-stage #talaCircleWrap')));
  if(mode==='phone'){
    await p.click('#talaPlay'); await p.waitForTimeout(600);
    ok(T+'phone: Play opens full screen in Circle view too', await p.evaluate(()=>talaPvIsOpen && !!document.querySelector('#pvHandSlot #talaCircleWrap')));
    await p.click('#pvTp'); await p.waitForTimeout(300);
    ok(T+'full-screen Tanpura pill starts the Tanpura', await p.evaluate(()=>tpPlaying && document.getElementById('pvTp').classList.contains('on')));
    await p.click('#pvTp'); await p.waitForTimeout(300);
    ok(T+'and stops it again', await p.evaluate(()=>!tpPlaying && !document.getElementById('pvTp').classList.contains('on')));
    await p.click('#pvTp'); await p.waitForTimeout(300); await p.click('#pvStop'); await p.waitForTimeout(500);
    ok(T+'Tanpura started in full screen stops with the Tala', await p.evaluate(()=>!talaPlaying && !tpPlaying));
  } else {
    await p.evaluate(()=>{ talaView='hand'; talaViewApply(); });
    await p.click('#talaPlay'); await p.waitForTimeout(500);
    ok(T+'PC: Play opens the full-screen view too (asked for on 10 Dec)', await p.evaluate(()=>talaPlaying && talaPvIsOpen));
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    ok(T+'PC: Esc closes it and the tala keeps playing', await p.evaluate(()=>talaPlaying && !talaPvIsOpen));
    await p.click('#talaPlay'); await p.waitForTimeout(300);
  }
  await ctx.close();
 }
 const e2=errs.filter(e=>!/TUNNEL|ERR_/.test(e)); ok('no page errors', e2.length===0, e2);
 await b.close(); console.log(fails?'FAILS '+fails:'ALL OK'); })();
