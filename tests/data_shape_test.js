// Damaged saved data: bad shapes must not break the app; the safety copy must bring data back once, never over good data.
const { chromium } = require('playwright');
const PORT = process.argv[2] || '8765';
const fails = []; const ok = (c, n, x)=>{ if(!c){ fails.push(n); console.log('FAIL', n, x===undefined ? '' : JSON.stringify(x)); } else console.log('ok  ', n); };
const GOOD = {id:'TAL001-aaaa', name:'My Adi', type:'suladi', jaati:'chatushra', kalai:1, nadai:'normal', angas:[{type:'laghu'},{type:'dhruta'}], bpm:90, createdAt:1, updatedAt:1};
const GOOD2 = {id:'TAL002-bbbb', name:'My Rupaka', type:'suladi', jaati:'chatushra', kalai:1, nadai:'normal', angas:[{type:'dhruta'},{type:'laghu'}], bpm:70, createdAt:2, updatedAt:2};
const url = 'http://localhost:'+PORT+'/index.html';
async function newPage(b, errs){ const ctx = await b.newContext({viewport:{width:390, height:844}}); const p = await ctx.newPage(); p.on('pageerror', e=>errs.push(e.message)); return {ctx, p}; }
const state = p=>p.evaluate(()=>({ pats: S.talaPatterns, seq: S.seq, meta: Object.keys(S.meta), bad: S_BAD }));
(async()=>{
  const b = await chromium.launch();
  // 1. wrong shapes: no errors, usable state
  const shapes = {
    'patterns saved as text': {talaPatterns:'abc', meta:{}, seq:{tala:3}},
    'a null pattern entry + a good one': {talaPatterns:[null, GOOD, 5, {id:1}], meta:{}, seq:{tala:3}},
    'seq saved as a number': {talaPatterns:[GOOD], meta:{}, seq:5},
    'settings saved as text': {talaPatterns:[GOOD], meta:'x', seq:{tala:3}},
    'last-used tala is garbage': {talaPatterns:[GOOD], meta:{talaLast:{type:'suladi', angas:'zzz', bpm:'abc'}, tsnd:7, metro:[1]}, seq:{tala:3}},
    'a whole array': [1,2,3],
    'a number': 42,
    'pattern with tempo text': {talaPatterns:[Object.assign({}, GOOD, {bpm:'abc'})], meta:{}, seq:{tala:2}},
    'counter is text': {talaPatterns:[GOOD], meta:{}, seq:{tala:'x'}},
  };
  for(const [name, val] of Object.entries(shapes)){
    const errs = []; const {ctx, p} = await newPage(b, errs);
    await p.addInitScript(v=>{ if(!sessionStorage.getItem('__seeded')){ localStorage.setItem('srl_state', JSON.stringify(v)); sessionStorage.setItem('__seeded','1'); } }, val);
    await p.goto(url); await p.waitForTimeout(1800);
    await p.evaluate(()=>document.querySelector('[data-tab="laya"]').click()); await p.waitForTimeout(500);
    const st = await state(p); const txt = await p.evaluate(()=>document.body.innerText);
    ok(errs.length===0, 'no page errors: '+name, errs);
    ok(Array.isArray(st.pats) && st.pats.every(x=>x && typeof x.id==='string' && Number.isFinite(x.bpm) && x.bpm>=1 && x.bpm<=500), 'patterns are clean: '+name, st.pats);
    ok(Number.isInteger(st.seq.tala) && st.seq.tala>=1, 'counter is a whole number: '+name, st.seq);
    ok(!/undefined|NaN|\[object Object\]/.test(txt), 'no undefined/NaN on the page: '+name);
    if(name==='a null pattern entry + a good one') ok(st.pats.length===1 && st.pats[0].name==='My Adi', 'the good pattern is kept', st.pats);
    if(name==='a null pattern entry + a good one') { await p.screenshot({path:'/tmp/ds_nullentry.png'}); }
    await ctx.close();
  }
  // 2. the damaged original is kept
  { const errs=[]; const {ctx,p} = await newPage(b, errs);
    await p.addInitScript(()=>{ if(!sessionStorage.getItem('__s')){ localStorage.setItem('srl_state','{"talaPatterns":"abc"'); sessionStorage.setItem('__s','1'); } });
    await p.goto(url); await p.waitForTimeout(1500);
    ok(await p.evaluate(()=>localStorage.getItem('srl_state_unreadable'))==='{"talaPatterns":"abc"', 'broken JSON is kept aside, not deleted');
    ok(errs.length===0, 'broken JSON: no page errors', errs); await ctx.close(); }
  // 3. restore from the safety copy
  async function seeded(extraMeta){
    const errs=[]; const {ctx,p} = await newPage(b, errs);
    await p.goto(url); await p.waitForTimeout(1500);
    await p.evaluate(([g,g2,m])=>{ S.talaPatterns.push(g,g2); S.seq.tala = 3; Object.assign(S.meta, m); persist(); }, [GOOD, GOOD2, extraMeta||{}]);
    await p.waitForTimeout(2500);   // the second copy is written
    return {ctx,p,errs};
  }
  { const {ctx,p,errs} = await seeded({tsnd:{layer:true}});
    await p.evaluate(()=>localStorage.setItem('srl_state', JSON.stringify({talaPatterns:'abc', meta:{}, seq:5})));
    await p.reload(); await p.waitForTimeout(3000);
    const st = await state(p);
    ok(st.pats.length===2, 'damaged copy: both patterns come back from the safety copy', st.pats.map(x=>x.name));
    ok(await p.evaluate(()=>S.meta.tsnd && S.meta.tsnd.layer===true), 'settings come back too');
    ok(errs.length===0, 'restore: no page errors', errs);
    await p.reload(); await p.waitForTimeout(1500);
    ok((await state(p)).pats.length===2 && !(await state(p)).bad, 'after the restore the saved copy is healthy (no second restore)'); await ctx.close(); }
  { const {ctx,p,errs} = await seeded({tsnd:{layer:true}});
    // main copy: one NEWER good pattern, but its settings are damaged
    const NEW = Object.assign({}, GOOD2, {id:'TAL003-cccc', name:'Newer pattern'});
    await p.evaluate(n=>localStorage.setItem('srl_state', JSON.stringify({talaPatterns:[n], meta:'oops', seq:{tala:4}})), NEW);
    await p.reload(); await p.waitForTimeout(3000);
    const st = await state(p);
    ok(st.pats.length===1 && st.pats[0].name==='Newer pattern', 'newer good pattern is NOT overwritten by the older safety copy', st.pats.map(x=>x.name));
    ok(await p.evaluate(()=>S.meta.tsnd && S.meta.tsnd.layer===true), 'only the damaged settings are repaired from the safety copy');
    ok(errs.length===0, 'no page errors', errs); await ctx.close(); }
  { const {ctx,p,errs} = await seeded();
    await p.evaluate(()=>localStorage.setItem('srl_state', '{broken'));
    await p.reload(); await p.waitForTimeout(3000);
    ok((await state(p)).pats.length===2, 'unreadable JSON: restored from the safety copy'); await ctx.close(); }
  { // never a loop: the safety copy itself is damaged
    const errs=[]; const {ctx,p} = await newPage(b, errs);
    await p.goto(url); await p.waitForTimeout(1200);
    await p.evaluate(async()=>{ const c = await caches.open('srl-data-v1'); await c.put('https://srl-data.invalid/state', new Response('{"talaPatterns":"x"}')); localStorage.setItem('srl_state','{broken'); });
    let reloads = 0; p.on('load', ()=>{ reloads++; });
    await p.reload(); await p.waitForTimeout(3500);
    ok(reloads<=2, 'no restore loop with a damaged safety copy (navigations: '+reloads+')'); ok(errs.length===0,'no errors with a damaged safety copy', errs); await ctx.close(); }
  // 4. share link tempo limits
  { const errs=[]; const {ctx,p} = await newPage(b, errs);
    await p.goto(url); await p.waitForTimeout(1500);
    const r = await p.evaluate(()=>{ const mk=bpm=>{ const o = {v:1,n:'T',t:'suladi',a:[['laghu']],b:bpm}; return b64urlEncode ? talaParseShared(b64urlEncode(JSON.stringify(o))).bpm : null; };
      try{ return [1,2,250,400,500,501,0].map(mk); }catch(e){ return String(e); } });
    ok(Array.isArray(r) && r[0]===1 && r[3]===400 && r[4]===500 && r[5]===80 && r[6]===80, 'share link accepts 1-500, else 80', r); await ctx.close(); }
  // 5. microphone messages
  { const errs=[]; const {ctx,p} = await newPage(b, errs); await p.goto(url); await p.waitForTimeout(1200);
    const t = await p.evaluate(()=>['NotFoundError','DevicesNotFoundError','NotAllowedError','PermissionDeniedError','NotReadableError','Other'].map(n=>micErrorText({name:n},'to match your Sa')));
    ok(/No microphone was found/.test(t[0]) && t[0]===t[1], 'missing mic says so', t[0]);
    ok(/permission is needed/.test(t[2]) && t[2]===t[3], 'denied says permission', t[2]);
    ok(/in use/.test(t[4]), 'busy mic says so', t[4]); ok(/could not be started/.test(t[5]), 'other errors have their own line', t[5]);
    ok(new Set([t[0],t[2],t[4],t[5]]).size===4, 'four different messages'); await ctx.close(); }
  await b.close();
  console.log(fails.length ? 'FAILED: '+fails.length : 'ALL PASSED'); process.exit(fails.length?1:0);
})();
