// One BPM is one speed in every tala; tempos saved before keep their sound; Mridangam Sub-beats: Nadai or Sarvalaghu.
// The same file works in Svara Raga Laya and RAGA Music Classes.  node tests/tala_tempo_subbeats_test.js <port>
const { chromium } = require('playwright');
(async()=>{
  const port = process.argv[2] || 8765, b = await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}); let bad = 0;
  const ok = (c, t, x)=>{ if(!c) bad++; console.log((c ? 'PASS ' : 'FAIL ')+t+(c ? '' : ' '+JSON.stringify(x))); };
  const ctx = await b.newContext({viewport:{width:360, height:760}, deviceScaleFactor:2}), p = await ctx.newPage(), errs = []; p.on('pageerror', e=>errs.push(e.message));
  const open = async()=>{ await p.goto('http://localhost:'+port+'/index.html'); await p.waitForTimeout(2200); await p.evaluate(()=>{ if(typeof goStudio==='function') goStudio('tala'); else go('laya'); }); await p.waitForTimeout(400); };
  await open(); const raga = await p.evaluate(()=>typeof goStudio==='function');
  // 1. beat lengths at 80
  const T = await p.evaluate(()=>{
    const set = (id, v)=>{ const e = $('#'+id); e.value = v; e.dispatchEvent(new Event('change', {bubbles:true})); }, o = {};
    const d = k=>{ talaSetBpm(80); const u = talaTempoMs(); o[k] = [...new Set(talaBeatList(talaCurrentBeats()).map(g=>Math.round(g.frac*u)))].join(); };
    set('talaPresetSel', 'adi1'); d('chatushra'); ['tishra','khanda','mishra','viloma'].forEach(n=>{ set('talaNadai', n); d(n); }); set('talaNadai', 'normal');
    set('talaMukhi', 'trimukhi'); d('trimukhi'); set('talaMukhi', 'off');
    set('talaDwiNadaiBtn', 'yes'); talaAngas[1].nadai = talaAngas[2].nadai = 'mishra'; renderTalaSequence(); d('dwi'); set('talaDwiNadaiBtn', 'no');
    ['rupakam','adi2','khandaChapu','mishraChapu','vilomaChapu'].forEach(c=>{ set('talaPresetSel', c); d(c); }); return o; });
  const W = {chatushra:'750', tishra:'1125', khanda:'1875', mishra:'2625', viloma:'2625', trimukhi:'1125,750', dwi:'750,2625', rupakam:'750', adi2:'750', khandaChapu:'750,1125', mishraChapu:'1125,750', vilomaChapu:'750,1125'};
  for(const k in W) ok(T[k]===W[k], 'at 80 BPM, '+k+': a beat lasts '+W[k]+' ms', T[k]);
  // 2. tempos saved before this change
  const S1 = await p.evaluate(()=>{
    const mk = (id, over)=>Object.assign({id, name:id, type:'suladi', chapuPreset:'', jaati:'chatushra', kalai:1, nadai:'normal', dwiNadai:false, mukhi:'off', angas:['laghu','dhruta','dhruta'].map(t=>({type:t, kalai:1, nadai:(over.nadai||'normal')})), bpm:80, tick:'classic', createdAt:1, updatedAt:1}, over);
    S.talaPatterns = [mk('TAL901-a', {}), mk('TAL902-b', {nadai:'tishra'}), mk('TAL903-c', {type:'chapu', chapuPreset:'mishra', angas:[]}), mk('TAL904-d', {mukhi:'trimukhi'}), mk('TAL905-e', {dwiNadai:true, bpm:100}), mk('TAL906-f', {nadai:'tishra', bv:2})];
    renderTalaSavedRow(); renderTalaSavedRow(); if(typeof persist==='function') persist(); return S.talaPatterns.map(x=>x.bpm).join(); });
  ok(S1==='80,60,60,60,75,80', 'old saved talas: plain stays 80; Tishra, chapu and Mukhi 80 become 60; Dwi Nadai 100 becomes 75; a new one stays', S1);
  await p.waitForTimeout(900); await open();
  const S2 = await p.evaluate(()=>S.talaPatterns.filter(x=>/^TAL90/.test(x.id)).map(x=>x.bpm).join()); ok(S2===S1, 'after opening the app again the numbers are not changed a second time', S2);
  const S3 = await p.evaluate(()=>{ talaLoadPattern(S.talaPatterns.find(x=>x.id==='TAL902-b')); return [+$('#talaTempo').value, Math.round(talaTempoMs()*6)]; }); ok(S3.join()==='60,1500', 'the old Tishra tala sounds as before: 1.5 s a beat', S3);
  const S4 = await p.evaluate(()=>{ talaSetBpm(90); $('#talaLoadedLine [data-tupd]').click(); const x = S.talaPatterns.find(q=>q.id==='TAL901-a'); talaLoadPattern(x); const e = $('#talaNadai'); e.value = 'khanda'; e.dispatchEvent(new Event('change', {bubbles:true})); talaSetBpm(50); talaLoadedId = 'TAL901-a'; talaRenderLoadedLine(); $('#talaLoadedLine [data-tupd]').click(); renderTalaSavedRow(); return S.talaPatterns.slice(0, 2).map(q=>q.bpm+':'+q.bv).join(); });
  ok(S4==='50:2,90:2', 'a tala updated now keeps the number you set', S4);
  if(!raga){
    const H = await p.evaluate(()=>{ const q = {name:'X', type:'chapu', chapuPreset:'mishra', jaati:'chatushra', kalai:1, nadai:'normal', dwiNadai:false, mukhi:'off', angas:[], bpm:80, tick:'classic'}, now = talaParseShared(talaShareLink(q).split('tala=')[1]).bpm;
      const d = JSON.parse(b64urlDecode(talaShareLink(q).split('tala=')[1])); delete d.q; return [now, talaParseShared(b64urlEncode(JSON.stringify(d))).bpm]; });
    ok(H.join()==='80,60', 'shared tala links: a new one keeps 80, an old one turns 80 into 60', H);
  }
  // 3. the settings and the strokes
  await p.evaluate(()=>{ const e = $('#talaPresetSel'); e.value = 'adi1'; e.dispatchEvent(new Event('change', {bubbles:true})); talaSetTickSound('mridangam'); S.meta.tsnd = null; }); await p.waitForTimeout(2500);
  await p.evaluate(()=>$('#talaTickToggleBtn').click()); await p.waitForTimeout(400);
  const vis = ()=>p.evaluate(()=>({shown:!!$('#sndSubKinds').getClientRects().length, txt:[...document.querySelectorAll('#sndSubKinds .snd-pick')].map(x=>x.textContent.trim()).join('|'), sel:$('#sndSubKinds .sel .snd-pick') ? $('#sndSubKinds .sel .snd-pick').dataset.subpick : '', wide:[...document.querySelectorAll('#mdSound *,#m-sound *')].some(x=>x.getBoundingClientRect().right>innerWidth+1)}));
  let v = await vis(); ok(!v.shown, 'Sub-beats off: the two kinds are hidden', v);
  await p.evaluate(()=>$('#sndSub').click()); v = await vis();
  ok(v.shown && v.sel==='nadai' && v.txt==='Nadai \u2713Soft strokes on the count of the nadai|SarvalaghuA steady flow of soft strokes' && !v.wide, 'Sub-beats on: Nadai (chosen) and Sarvalaghu', v);
  await p.evaluate(()=>{ window.__st = []; const k = talaMriStroke; window.talaMriStroke = function(c, when, n, db, vol){ window.__st.push([when, n]); return k.apply(this, arguments); }; });
  const pv = async k=>{ await p.evaluate(()=>{ window.__st = []; }); await p.evaluate(k=>document.querySelector('[data-subpv="'+k+'"]').click(), k); await p.waitForTimeout(500); return p.evaluate(()=>window.__st.length); };
  ok(await pv('nadai')===6 && await pv('sarva')===12, 'the play buttons: two Tishra beats, 6 strokes in Nadai and 12 in Sarvalaghu');
  await p.evaluate(()=>document.querySelector('[data-subpick="sarva"]').click()); v = await vis(); ok(v.sel==='sarva', 'Sarvalaghu can be chosen', v);
  await p.evaluate(()=>$('#sndSub').scrollIntoView({block:'center'})); await p.addStyleTag({content:'.toast,#toast{display:none!important}'}); await p.waitForTimeout(300); await p.screenshot({path:'/tmp/vs/set_'+(raga?'raga':'srl')+'.png'});
  await p.evaluate(()=>{ const m = $('#sndSub').closest('.modal-bg,.overlay,.modal'); if(typeof closeModal==='function') closeModal($('#sndSub').closest('[id^="m"]') ? [...document.querySelectorAll('[id]')].find(e=>e.contains($('#sndSub')) && /^m/.test(e.id)).id : ''); });
  const play = async(nd, kind, preset)=>{ await p.evaluate(([nd, kind, preset])=>{ talaSndGet().sub = true; talaSndGet().subKind = kind; const e = $('#talaPresetSel'); e.value = preset; e.dispatchEvent(new Event('change', {bubbles:true})); if(nd){ const q = $('#talaNadai'); q.value = nd; q.dispatchEvent(new Event('change', {bubbles:true})); } talaSetBpm(120); window.__st = []; talaStart(); }, [nd, kind, preset]);
    await p.waitForTimeout(7500); return p.evaluate(()=>{ talaStop(); const t = [...new Set(window.__st.map(x=>Math.round(x[0]*1000)))].sort((a, b)=>a-b).slice(0, 24); return [...new Set(t.slice(1).map((x, i)=>x-t[i]))].map(x=>Math.round(x/25)*25).filter((x, i, a)=>a.indexOf(x)===i).join(); }); };
  const R = {adiN:await play('normal','nadai','adi1'), adiS:await play('normal','sarva','adi1'), tiN:await play('tishra','nadai','adi1'), tiS:await play('tishra','sarva','adi1'), miS:await play('mishra','sarva','adi1'), chN:await play('','nadai','mishraChapu'), chS:await play('','sarva','mishraChapu')};
  ok(R.adiN==='125' && R.adiS==='125', 'playing at 120: plain Adi is the same in both kinds (every 125 ms)', R);
  ok(R.tiN==='250' && R.chN==='250', 'Nadai: a stroke on each count (every 250 ms in Tishra and Mishra Chapu)', R);
  ok(R.tiS==='125' && R.miS==='125' && R.chS==='125', 'Sarvalaghu: the same even flow as plain Adi in Tishra, Mishra and Mishra Chapu', R);
  await p.waitForTimeout(600); const kept = await p.evaluate(()=>{ persist(); return true; }); await p.waitForTimeout(700); await open(); ok(kept && await p.evaluate(()=>talaSndGet().subKind)==='sarva', 'the choice is remembered');
  ok(!errs.length, 'no page errors', errs); await b.close(); process.exit(bad ? 1 : 0);
})();
