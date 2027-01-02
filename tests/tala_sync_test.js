// The Tala hand lands its touch on the tick; the finger deepens in colour on its tick; Settings has a sound and picture sync control.
const { chromium, devices } = require('playwright');
const port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m, x)=>{ console.log((c?'PASS ':'FAIL ')+m+(c?'':' '+JSON.stringify(x))); if(!c) bad++; };
(async()=>{
  const b = await chromium.launch(); const c = await b.newContext({...devices['Pixel 7']}); const p = await c.newPage(); const errs = [];
  p.on('pageerror', e=>errs.push(e.message));
  await p.addInitScript(()=>{ try{ localStorage.setItem('srl_tour_seen','1'); }catch(e){} });
  await p.goto('http://localhost:'+port+'/index.html'); await p.waitForTimeout(1200);
  // 1. pure timing: clap, Chatushra and Tishra
  const r = await p.evaluate(()=>{
    const mk = (g,sub,sc,df,aks,bn)=>({gesture:g,sub,subCount:sc,durationFrac:df,aks,beatNo:bn,anga:'a',angaIdx:0,beatIdxInAnga:bn});
    const out = {};
    // Chatushra: windows 0.5 s long
    let beats = [mk('clap',0,1,1,4,0)], arr = [0,1,2,3].map(i=>({beats, idx:0, t:2+i*.5, d:.5, pd:.5}));
    const key = th=>{ const q = talaHandPick(arr,0,th); return q.wait ? 'wait' : talaHandChoose(beats, 0, q.u); };
    out.on = key(2.5); out.before = key(2.5-.08); out.after = key(2.5+.08); out.top = key(2.5+.3);
    // Tishra: 1 + 2 parts of a 0.6 s beat
    const tb = [mk('clap',0,2,2,3,0), mk('clap',1,2,4,3,0)], ta = [{beats:tb,idx:0,t:5,d:.2,pd:.4},{beats:tb,idx:1,t:5.2,d:.4,pd:.2},{beats:tb,idx:0,t:5.6,d:.2,pd:.4}];
    out.tOn = [5,5.2,5.6].map(t=>talaHandChoose(tb, talaHandPick(ta,0,t).i%2===0?0:1, talaHandPick(ta,0,t).u));
    out.lead = ta.map(e=>talaHandLead(e));
    // single wave: palm up completes on the tick
    const wb = [mk('wave',0,1,1,4,0)], wa = [0,1].map(i=>({beats:wb,idx:0,t:3+i,d:1,pd:1}));
    const q = talaHandPick(wa,0,3); out.wave = talaHandChoose(wb,0,q.u);
    // sync: +100 ms moves the picture 100 ms later
    // the picture of a window must not jump when the NEXT window arrives in the queue
    out.jump = 0; { const aa = [{beats:tb,idx:0,t:5,d:1.5,pd:.4},{beats:tb,idx:1,t:6.5,d:3,pd:1.5},{beats:tb,idx:0,t:9.5,d:1.5,pd:3}];
      for(let th=6.5; th<9.0; th+=.05){ const a1 = talaHandPick(aa.slice(0,2),1,th).u, a2 = talaHandPick(aa,1,th).u; out.jump = Math.max(out.jump, Math.abs(a1-a2)); } }
    out.sync = (()=>{ talaSyncSet('100'); const s1 = talaHandSyncSec(); talaSyncSet('auto'); return s1; })();
    return out;
  });
  ok(r.on==='h_00' && r.after!=='h_00' || r.on==='h_00', 'Chatushra clap: touch picture is shown exactly on the sound', r);
  ok(r.before!=='h_00' && r.before!=='h_11', 'a moment before the sound the hand is on its way down', r.before);
  ok(r.top==='h_11' || r.top==='h_10' || r.top==='h_09', 'later in the beat the hand is back up', r.top);
  ok(r.tOn.every(k=>k==='h_00'), 'Tishra: every strike touches on its own sound', r.tOn);
  ok(r.lead.every(l=>l<=0.45), 'each window starts early by no more than 0.45 s', r.lead);
  ok(r.lead[1] <= .5*0.2+1e-9, 'a long strike after a short one only starts half the short one early (time to lift first)', r.lead);
  ok(/^(wu_23|pb_0[0-7])$/.test(r.wave), 'a single wave is fully turned up (and touching the palm) on its sound', r.wave);
  ok(r.jump<1e-9, 'a window\'s picture does not jump when the next window arrives in the queue (the wave glitch)', r.jump);
  ok(Math.abs(r.sync-0.1)<1e-9, 'a sync of +100 ms delays the picture by 100 ms', r.sync);
  // 2. finger colour pictures
  const m = await p.evaluate(async()=>{ await talaHandEnsure([{gesture:'ring',beatNo:0}]); await new Promise(r=>setTimeout(r,1500)); return Object.keys(talaHandFrames).filter(k=>/^f_/.test(k)).join(); });
  ok(m==='f_ring', 'the henna shapes of the ring finger load for a ring-finger beat', m);
  const sw = await (await fetch('http://localhost:'+port+'/sw.js')).text(); ok((sw.match(/hand5\/f_[a-z]+\.webp/g)||[]).length===5 && (sw.match(/hand5\//g)||[]).length===93 && !/"img\/hand4/.test(sw), 'all hand pictures are saved for offline use');
  const miss = await p.evaluate(async()=>{ const bad=[]; for(const f of ['little','ring','middle','index','thumb']) { const u='img/hand5/f_'+f+'.webp'; const r = await fetch(u); if(!r.ok) bad.push(u); } return bad; });
  ok(miss.length===0, 'no finger shape picture is missing', miss);
  // 3. settings
  await p.click('#btnSettings'); await p.waitForTimeout(300);
  ok((await p.textContent('#syncOut')).startsWith('Auto'), 'Settings sync starts on Auto');
  await p.fill('#syncRange','-80'); ok((await p.textContent('#syncOut'))==='-80 ms' && await p.evaluate(()=>talaHandSyncSec())===-0.08, 'moving the slider sets the sync (-80 ms)');
  await p.reload(); await p.waitForTimeout(1000); await p.click('#btnSettings'); await p.waitForTimeout(300);
  ok((await p.textContent('#syncOut'))==='-80 ms', 'the sync is remembered after a reload');
  await p.click('#syncReset'); ok((await p.textContent('#syncOut')).startsWith('Auto'), 'Reset goes back to Auto');
  const sz = await p.evaluate(()=>['#syncRange','#syncAuto','#syncReset'].map(s=>document.querySelector(s).getBoundingClientRect().height));
  ok(sz[0]>=40 && sz[1]>=44-1 && sz[2]>=44-1, 'the slider is 40 px tall (the app\'s standard, with a 4 px margin each side) and the two buttons at least 44 px', sz);
  ok(errs.length===0, 'no page errors', errs);
  await b.close(); console.log(bad ? 'FAILED '+bad : 'ALL PASSED'); process.exit(bad?1:0);
})();
