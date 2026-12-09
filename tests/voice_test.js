// Voices: 48 realistic sung voices (man and woman; aa, ee, oo; Sa, Ga3, Pa, upper Sa; loud and soft; breath, vibrato,
// room echo, phone-mic response) are played into the tuner's real listening path in Voice mode, and what the screen
// shows is checked every 50 ms. Make the files first: python3 tests/make_voices.py
// Run: python3 -m http.server 8765 &  then  node tests/voice_test.js
const { chromium } = require('playwright');
const path = require('path');
if (!require('fs').existsSync(path.resolve(__dirname, 'audio/voice/cases.json'))) require('child_process').execFileSync('python3', [path.resolve(__dirname, 'make_voices.py')]);
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
(async()=>{ const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}); const p=await b.newPage();
 const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8765/index.html'); await p.waitForLoadState('networkidle'); await p.evaluate(()=>go('raga'));
 await p.evaluate(()=>{ $('#tuModeSeg button[data-mode="voice"]').click(); });
 const res = await p.evaluate(async ()=>{
   const cases = await (await fetch('tests/audio/voice/cases.json')).json(); const out=[];
   const ctx = getSharedAudioCtx(); await ctx.resume(); const dest = ctx.createMediaStreamDestination();
   await tuStart(dest.stream);
   for(let i=0;i<cases.length;i++){ const c=cases[i];
     const sel=$('#tpPitch'); sel.value = c.who==='male' ? 'C' : 'G#'; sel.dispatchEvent(new Event('change'));
     tuHist=[]; tuCur=null;
     const ab = await (await fetch('tests/audio/voice/v'+String(i).padStart(2,'0')+'.wav')).arrayBuffer();
     const buf = await ctx.decodeAudioData(ab); const src = ctx.createBufferSource(); src.buffer=buf; src.connect(dest); src.start();
     const wantPos = [0,386,702,1200].indexOf(c.cents), wantIdx = c.cents===1200 ? 12 : [0,4,7][wantPos];
     let n=0, right=0, blank=0, wrong=0, firstRight=null; const t0=performance.now();
     await new Promise(res=>{ const iv=setInterval(()=>{ const t=performance.now()-t0; if(t>2850){ clearInterval(iv); res(); return; }
       if(t<400) return; n++;
       if(tuCur===null){ blank++; return; }
       if(tuCur===wantIdx){ right++; if(firstRight===null) firstRight=Math.round(t); } else wrong++;
     }, 50); });
     src.stop(); await new Promise(r=>setTimeout(r,400));
     out.push({i, who:c.who, vowel:c.vowel, cents:c.cents, level:c.level, right:Math.round(right/n*100), wrong:Math.round(wrong/n*100), blank:Math.round(blank/n*100), firstRight});
   } return out; });
 const avg=(a,k)=>Math.round(a.reduce((s,x)=>s+x[k],0)/a.length);
 console.log('ALL right', avg(res,'right'), 'wrong', avg(res,'wrong'), 'blank', avg(res,'blank'));
 ok(avg(res,'right') >= 90, 'the screen shows the right svara and octave at least 90% of the time over all 48 voices (' + avg(res,'right') + '%)');
 ok(res.every(x => x.blank <= 5), 'the screen is never left blank while someone sings (worst ' + Math.max(...res.map(x => x.blank)) + '% blank)');
 ok(res.filter(x => x.right >= 50).length >= 45, 'at least 45 of 48 voices are right most of the time (' + res.filter(x => x.right >= 50).length + ')');
 for(const who of ['male','female']) for(const lv of [0.05,0.012]){ const a=res.filter(x=>x.who===who&&x.level===lv); console.log(who, lv, 'right', avg(a,'right'), 'wrong', avg(a,'wrong'), 'blank', avg(a,'blank'), 'worst', Math.min(...a.map(x=>x.right))); }
 console.log('worst', JSON.stringify(res.sort((a,b)=>a.right-b.right).slice(0,6)));
 ok(errs.length === 0, 'no page errors', errs);
 await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0); })();
