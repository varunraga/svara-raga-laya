const { chromium, devices } = require('playwright');
const PORT = process.argv[2], APP = process.argv[3], OUT = process.argv[4];
const fails=[]; const ok=(c,n,x)=>{ if(!c){ fails.push(n); console.log('FAIL',n,x===undefined?'':JSON.stringify(x)); } else console.log('ok  ',n); };
(async()=>{ const b=await chromium.launch();
for(const [name,o] of [['laptop',{viewport:{width:1366,height:900}}],['phone',devices['Pixel 7']]]){
 console.log('==',APP,name);
 const ctx=await b.newContext(o); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('dialog',d=>d.accept());
 await p.goto('http://localhost:'+PORT+'/index.html'); await p.waitForTimeout(2000);
 const open = async()=>{ await p.evaluate(()=>{ if(typeof goStudio==='function') goStudio('tala'); else document.querySelector('.tab[data-tab="laya"]').click(); const f=document.querySelector('#talaBuildFold'); if(f) f.open=true; }); await p.waitForTimeout(500); };
 await open();
 const st=()=>p.evaluate(()=>{ const sr=document.querySelector('.tala-save-row'); return {sel:$('#talaPresetSel').value, save:getComputedStyle(sr).display!=='none', bpm:+$('#talaTempo').value, nadai:talaNadai, kalai:talaKalai, jaati:talaJaati, mukhi:talaMukhi}; });
 const pick=k=>p.evaluate(k=>{ const s=$('#talaPresetSel'); s.value=k; s.dispatchEvent(new Event('change',{bubbles:true})); },k);
 const setv=(id,v)=>p.evaluate(([id,v])=>{ const e=$(id); e.value=v; e.dispatchEvent(new Event('change',{bubbles:true})); e.dispatchEvent(new Event('input',{bubbles:true})); },[id,v]);
 let t;
 await pick('o:triputa'); t=await st(); ok(t.sel==='o:triputa' && !t.save,'Triputa picked: box shows it, Save hidden',t);
 await p.screenshot({path:`${OUT}-${name}-1-triputa.png`});
 for(const [label,id,v,base] of [['nadai','#talaNadai','khanda'],['kalai','#talaKalai','2','o:ata'],['jaati','#talaJaati','khanda'],['mukhi','#talaMukhi','trimukhi']]){
   await pick(base||'o:triputa'); t=await st(); ok(t.sel===(base||'o:triputa') && !t.save,'back on the preset before '+label,t);
   await setv(id,v); t=await st(); ok(t.sel==='' && t.save,'preset + '+label+' change -> Custom, Save visible',t);
   if(label==='nadai') await p.screenshot({path:`${OUT}-${name}-2-nadai.png`});
 }
 await pick('o:triputa'); await setv('#talaTempo','97'); t=await st(); ok(t.sel==='o:triputa' && !t.save && t.bpm===97,'tempo-only change: still Triputa, Save hidden',t);
 await p.screenshot({path:`${OUT}-${name}-3-tempo.png`});
 // dwi nadai
 await pick('o:triputa'); await p.evaluate(()=>{ const e=$('#talaDwiNadaiBtn'); e.value='yes'; e.dispatchEvent(new Event('change',{bubbles:true})); }); t=await st(); ok(t.sel==='' && t.save,'Triputa + dwi nadai -> Custom, Save visible',t);
 // every other o: preset untouched = shown
 for(const k of ['dhruva','matya','rupaka','jhampa','triputa','ata','eka']){ await pick('o:'+k); t=await st(); ok(t.sel==='o:'+k && !t.save,'o:'+k+' untouched',t); }
 // other presets unchanged
 for(const k of ['adi1','adi2','rupakam','adiTishra','ataKhanda','khandaChapu','mishraChapu','vilomaChapu']){ await pick(k); t=await st(); ok(t.sel===k && !t.save,'preset '+k+' still shows itself, Save hidden',t); }
 // save a custom pattern, reload, load it
 await pick('o:triputa'); await setv('#talaNadai','khanda'); await setv('#talaKalai','2'); await setv('#talaTempo','88');
 await p.click('#talaSaveBtn'); await p.waitForTimeout(300);
 await p.fill('#talaSaveName','My khanda test'); await p.click('#talaSaveConfirm'); await p.waitForTimeout(800);
 await p.reload(); await p.waitForTimeout(2000); await open();
 await p.evaluate(()=>{ const q=S.talaPatterns.find(x=>x.name==='My khanda test'); window.__pid=q&&q.id; });
 await pick('adi1'); await setv('#talaTempo','60');
 await p.evaluate(()=>talaLoadPattern(S.talaPatterns.find(x=>x.id===window.__pid))); await p.waitForTimeout(400);
 t=await st(); ok(t.sel==='' && t.save && t.nadai==='khanda' && t.kalai===2 && t.bpm===88,'saved pattern loads exactly as saved (Custom, nadai, kalai, tempo)',t);
 await p.screenshot({path:`${OUT}-${name}-4-loaded.png`});
 if(APP==='srl'){
   for(const [k,j] of [['jhampa','mishra'],['triputa','tishra'],['ata','khanda'],['dhruva','chatushra']]){
     await p.evaluate(k=>talaLoadPattern(TALA_FIXED.find(f=>f.id==='fx:'+k)),k); await p.waitForTimeout(300); t=await st();
     ok((t.sel==='o:'+k||(k==='ata'&&t.sel==='ataKhanda')) && !t.save && t.jaati===j,'fixed card '+k+' ('+j+') shows its preset, Save hidden',t);
   }
   await p.evaluate(()=>talaLoadPattern(TALA_FIXED.find(f=>f.id==='fx:jhampa'))); await setv('#talaNadai','tishra'); t=await st(); ok(t.sel==='' && t.save,'fixed Jhampa then nadai change -> Custom, Save visible',t);
   await p.evaluate(()=>talaLoadPattern(TALA_FIXED.find(f=>f.id==='fx:ata'))); await p.waitForTimeout(1800); await p.reload(); await p.waitForTimeout(2000); await open(); t=await st(); ok((t.sel==='o:ata'||t.sel==='ataKhanda') && !t.save,'fixed Ata card survives a reload',t);
 }
 ok(errs.length===0,'no page errors',errs);
 await ctx.close(); }
console.log(fails.length?('FAILED '+fails.length):'ALL PASSED'); await b.close(); })();
