// Tuner: even Violin/Voice row, Play swaras by the raga, joint pinned card with the Tanpura, names sheet, board card, Sadhana Back
const { chromium, devices } = require('playwright');
const port = process.argv[2] || '8765', URL = 'http://localhost:'+port+'/index.html';
let fails = 0; const ok = (n, c, x)=>{ console.log((c ? 'PASS ' : 'FAIL ')+n+(c ? '' : '  '+JSON.stringify(x))); if(!c) fails++; };
(async()=>{
  const b = await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
  for(const [nm, o] of [['Pixel 7', {...devices['Pixel 7']}], ['360x640', {viewport:{width:360,height:640}, hasTouch:true, deviceScaleFactor:2}], ['PC', {viewport:{width:1280,height:800}}]]){
    const c = await b.newContext(o), p = await c.newPage(), errs = [];
    p.on('pageerror', e=>errs.push(e.message));
    await p.addInitScript(require('./noblock'));
    await p.addInitScript(()=>{ try{ localStorage.setItem('srl_tour_seen','1'); localStorage.setItem('srl_offline_told','1'); localStorage.setItem('srl_inst_no','1'); }catch(e){} window.__voices = []; });
    await p.goto(URL); await p.waitForTimeout(1200);
    await p.evaluate(()=>{ const f = window.tuNoteTo; });
    await p.evaluate(()=>document.querySelector('.nav [data-tab="raga"]').click()); await p.waitForTimeout(700);
    await p.screenshot({path:'/tmp/cmp/tj_'+nm.replace(/\W/g,'')+'_top.png'});
    // 1 even row
    const seg = await p.evaluate(()=>{ const bs = [...document.querySelectorAll('#tuModeSeg button')].map(x=>x.getBoundingClientRect()), s = document.querySelector('#tuModeSeg').getBoundingClientRect(); return {w:bs.map(r=>Math.round(r.width)), left:Math.round(bs[0].left - s.left), right:Math.round(s.right - bs[1].right)}; });
    ok(nm+': Violin and Voice are equal width and fill the row', Math.abs(seg.w[0]-seg.w[1])<=1 && seg.left<=1 && seg.right<=1, seg);
    // 2 joint card (the bar lives in the full screens now)
    await p.evaluate(()=>tfOpen('gauge')); await p.waitForTimeout(500);
    const dock = await p.evaluate(()=>{ const d = document.querySelector('#tuDock'), t = document.querySelector('#tuTp'); const r = d.getBoundingClientRect(), tr = t.getBoundingClientRect(), s = document.querySelector('#tuStart').getBoundingClientRect(), nav = {top: innerHeight}; return {inDock:d.contains(t), h:Math.round(r.height), tpInside:tr.top>=r.top && tr.bottom<=r.bottom+1, tpBelowStart:tr.top>=s.bottom, bottomGap:Math.round(nav.top - r.bottom), icon:!!t.querySelector('.lab-ico') && getComputedStyle(t.querySelector('.lab-ico')).display!=='none', word:getComputedStyle(t.querySelector('.lab-word')).display, ctl:[...t.querySelectorAll('button,input')].map(e=>Math.round(e.getBoundingClientRect().height))}; });
    ok(nm+': Tanpura sits inside the pinned card under Tuner on', dock.inDock && dock.tpInside && dock.tpBelowStart, dock);
    ok(nm+': Tanpura icon shown, word hidden in the card', dock.icon && dock.word==='none', dock);
    ok(nm+': pinned card is compact and at the bottom of the screen', dock.h<=135 && dock.bottomGap>=0 && dock.bottomGap<=40, dock);
    await p.screenshot({path:'/tmp/cmp/tj_'+nm.replace(/\W/g,'')+'_dock.png'});
    // Tanpura buttons still work
    await p.click('#tuTpPlay'); await p.waitForTimeout(500);
    ok(nm+': Tanpura play in the card works', await p.evaluate(()=>tpPlaying===true && document.querySelector('#tuTpPlay').classList.contains('on')));
    await p.click('#tuTpUp'); await p.waitForTimeout(300);
    ok(nm+': Tanpura scale step in the card works', await p.evaluate(()=>document.querySelector('#tuTpScale').textContent!=='C'));
    await p.click('#tuTpPlay'); await p.waitForTimeout(300);
    await p.evaluate(()=>tfClose()); await p.waitForTimeout(300);
    // 3 play swaras
    const hook = ()=>{ if(window.__hk) return; window.__hk = 1; const o = window.tuNoteTo; window.tuNoteTo = function(t, w, d, de, v){ window.__voices.push(v); return o.apply(this, arguments); }; };
    await p.evaluate(hook);
    await p.click('#tuSwPlay'); const seen = new Set(); for(let k=0;k<14;k++){ await p.waitForTimeout(450); const h = await p.evaluate(()=>[...document.querySelectorAll('#tuLadder .tu-chip')].map((c,i)=>c.classList.contains('play') ? i : -1).filter(i=>i>=0)); if(h.length) seen.add(h[0]); ok_h = h; }
    ok(nm+': Play lights the names one by one', seen.size>=5, [...seen]);
    ok(nm+': one name lit at a time and Play shows Stop', await p.evaluate(()=>document.querySelectorAll('#tuLadder .tu-chip.play').length===1 && document.querySelector('#tuSwPlay .pl').textContent==='Stop'));
    ok(nm+': Violin mode uses the violin sound', await p.evaluate(()=>window.__voices.length>3 && window.__voices.every(v=>v==='violin')), await p.evaluate(()=>window.__voices.slice(0,5)));
    await p.screenshot({path:'/tmp/cmp/tj_'+nm.replace(/\W/g,'')+'_play.png'});
    await p.click('#tuSwPlay'); await p.waitForTimeout(300);
    ok(nm+': Stop clears the highlight', await p.evaluate(()=>document.querySelectorAll('#tuLadder .tu-chip.play').length===0 && document.querySelector('#tuSwPlay .pl').textContent==='Play'));
    // voice -> piano
    await p.click('#tuModeSeg [data-mode="voice"]'); await p.waitForTimeout(400); await p.evaluate(()=>{ window.__voices.length = 0; });
    await p.click('#tuSwPlay'); await p.waitForTimeout(2200);
    ok(nm+': Voice mode uses the piano sound', await p.evaluate(()=>window.__voices.length>=2 && window.__voices.every(v=>v==='piano')), await p.evaluate(()=>window.__voices));
    // mode change stops it
    await p.click('#tuModeSeg [data-mode="violin"]'); await p.waitForTimeout(1200);
    ok(nm+': switching Violin/Voice stops the playing', await p.evaluate(()=>!tuSwOn));
    // pick a raga, check sequence
    await p.click('#tuRagaBtn'); await p.waitForTimeout(400); await p.fill('#tuRagaSearch','mayamalava'); await p.waitForTimeout(300);
    await p.evaluate(()=>{ const it = document.querySelector('#tuRagaList [role="radio"], #tuRagaList button, #tuRagaList label'); it && it.click(); }); await p.waitForTimeout(500);
    const seq = await p.evaluate(()=>({name:tuRaga && tuRaga.name, seq:tuSwSeq()}));
    ok(nm+': raga scale goes up then down', seq.name && seq.seq.length>=13, seq);
    await p.evaluate(()=>{ const m = document.querySelector('#mdRaga'); if(m.classList.contains('on') || m.classList.contains('show')) m.querySelector('[data-close]').click(); }); await p.waitForTimeout(300);
    // starting to listen stops it
    await p.click('#tuSwPlay'); await p.waitForTimeout(900); await p.click('#tuTuneBtn').catch(()=>{});
    await p.evaluate(()=>{ document.querySelectorAll('.modal-bg.on,.modal-bg.show').forEach(m=>{ const c = m.querySelector('[data-close]'); c && c.click(); }); tuRefStart(); }); await p.waitForTimeout(300);
    ok(nm+': Tuning note stops the playing', await p.evaluate(()=>!tuSwOn)); await p.evaluate(()=>tuRefStop());
    // 4 names sheet
    await p.evaluate(()=>tfOpen('gauge')); await p.waitForTimeout(300); await p.evaluate(()=>{ const bt = document.querySelector('#tuWhatBtn'); bt.scrollIntoView({block:'center'}); }); await p.evaluate(()=>document.querySelector('#tuWhatBtn').click()); await p.waitForTimeout(500);
    const nm2 = await p.evaluate(()=>({paras:document.querySelectorAll('#mdNames .modal > p').length, txt:document.querySelector('#mdNames .modal').innerText, rows:[...document.querySelectorAll('#tuNamesTbl tr')].map(r=>r.innerText.replace(/\s+/g,' '))}));
    ok(nm+': names sheet has five short paragraphs and no cents or piano talk', nm2.paras===5 && !/cent|piano/i.test(nm2.txt), {paras:nm2.paras});
    ok(nm+': names table has the full names and shared names', nm2.rows.length===13 && nm2.rows.some(r=>/Ri2.*Ga1.*Chatushruti Rishabha/.test(r)) && nm2.rows.some(r=>/Ga2.*Ri3.*Sadharana Gandhara.*Shatshruti Rishabha/.test(r)) && nm2.rows.some(r=>/Ri1.*Shuddha Rishabha/.test(r)), nm2.rows);
    await p.screenshot({path:'/tmp/cmp/tj_'+nm.replace(/\W/g,'')+'_names.png'});
    await p.click('#mdNames [data-close]'); await p.waitForTimeout(300); await p.evaluate(()=>tfClose()); await p.waitForTimeout(300);
    // 5 board card
    await p.evaluate(()=>document.querySelector('#vbTuHost').scrollIntoView({block:'center'}));
    const closed = await p.evaluate(()=>({minis:document.querySelectorAll('#vbTuHost .vb-mini').length, dots:document.querySelectorAll('#vbTuHost .vb-mini.b circle').length, act:!!document.querySelector('#vbTuHost .vb-act') && document.querySelector('#vbTuHost .vb-act').offsetParent!==null, names:[...document.querySelectorAll('#vbTuHost .vb-names i')].map(x=>x.textContent).join('|')}));
    ok(nm+': closed board card shows both pictures with the 7 default notes and no Play scale', closed.minis===2 && closed.dots===7 && !closed.act && closed.names==='', closed);
    await p.evaluate(()=>tfOpen('board')); await p.waitForTimeout(800);
    const open = await p.evaluate(()=>{ const a = document.querySelector('#vbTuHost .vb-act'), body = document.querySelector('#vbTuHost .vb-body'), img = document.querySelector('#vbTuHost .vb-svg image'); return {inBody:body.contains(a), vis:a.offsetParent!==null, labels:[...a.querySelectorAll('.vb-oct button')].map(x=>x.textContent), svgH:Math.round(document.querySelector('#vbTuHost .vb-svg').getBoundingClientRect().height)}; });
    ok(nm+': Play scale and octave controls live in the open card (shown through the header dropdown)', open.inBody && open.labels.join('|')==='Middle octave|Upper octave', open);
    await p.evaluate(()=>document.querySelector('#vbTuHost').scrollIntoView({block:'start'}));
    await p.screenshot({path:'/tmp/cmp/tj_'+nm.replace(/\W/g,'')+'_board.png'});
    await p.evaluate(()=>tfClose()); await p.waitForTimeout(300);
    // 6 Sadhana back
    await p.evaluate(()=>window.scrollTo(0,0)); await p.click('#tuViewSeg [data-view="practice"]'); await p.waitForTimeout(500);
    await p.click('.pr-mode[data-pmode="call"]'); await p.waitForTimeout(600);
    const back = await p.evaluate(()=>{ const b = document.querySelector('#prBack'); return {txt:b.innerText.trim(), small:!!b.querySelector('small'), arrow:!!b.querySelector('.pr-arrow'), tpGone:document.querySelector('#tuTp').getBoundingClientRect().height===0, dockHidden:document.querySelector('#tuDock').offsetParent===null}; });
    ok(nm+': Sadhana tool heading has the arrow and no Back word', !back.small && back.arrow && !/Back/.test(back.txt), back);
    ok(nm+': a Sadhana tool\'s settings have no Tanpura card', back.tpGone && back.dockHidden, back);
    await p.click('#tuViewSeg [data-view="tuner"]'); await p.waitForTimeout(500);
    ok(nm+': back in the Tuner the Tanpura returns to the card', await p.evaluate(()=>document.querySelector('#tuDock').contains(document.querySelector('#tuTp'))));
    ok(nm+': no page errors', errs.length===0, errs);
    await c.close();
  }
  await b.close(); console.log(fails ? fails+' FAIL' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
