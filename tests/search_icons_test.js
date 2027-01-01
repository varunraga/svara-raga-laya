// Every new icon is used in the right place and its picture loads.  node tests/search_icons_test.js <port>
const { chromium } = require('playwright');
(async()=>{
  const port = process.argv[2] || 8000, b = await chromium.launch(), p = await b.newPage({viewport:{width:390,height:844}}), errs = [];
  let bad = 0; const ok = (c, t)=>{ if(!c) bad++; console.log((c ? 'PASS ' : 'FAIL ')+t); };
  p.on('pageerror', e=>errs.push(e.message));
  await p.goto('http://localhost:'+port+'/index.html'); await p.waitForTimeout(1500);
  const R = await p.evaluate(async()=>{
    const k = h=>(String(h).match(/ic-([a-z]+)-v\d/) || [])[1] || 'svg', g = {};
    ['tun','nav','les','rag','tal','sa','pra','tan','met','svr','tool','set','gui'].forEach(x=>g[x] = k(srIc(x)));
    const load = {}; for(const n of 'tanpura strings tala lesson palm raga scale sadhana metro helpers svnames tuner'.split(' ')) load[n] = (await fetch('img/ic-'+n+'-v1.webp')).ok;
    return {g, load, cards:[...document.querySelectorAll('.tc-ic')].map(e=>k(e.innerHTML))};
  });
  const want = {tun:'tuner',nav:'svg',les:'lesson',rag:'raga',tal:'tala',sa:'scale',pra:'sadhana',tan:'tanpura',met:'metro',svr:'svnames',tool:'svg',set:'svg',gui:'svg'};
  for(const x in want) ok(R.g[x]===want[x], 'search group '+x+' shows '+want[x]+' (got '+R.g[x]+')');
  ok(R.cards.filter(x=>x==='palm').length===2, 'both tala cards show the palm'); ok(R.cards.includes('helpers'), 'Practice helpers card shows its icon');
  for(const n in R.load) ok(R.load[n], 'picture loads: '+n);
  ok(!errs.length, 'no page errors '+errs.join(' | ')); await b.close(); process.exit(bad ? 1 : 0);
})();
