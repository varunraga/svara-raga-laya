// A caught error is written to the console when srl_debug=1 (and only then), the same one at most once in 10 seconds.
// usage: node catch_log_test.js [port]   (python3 -m http.server <port> in the app folder)
const { chromium } = require('playwright');
(async()=>{ const port=process.argv[2]||'8765'; let bad=0; const ok=(c,m,x)=>{ console.log((c?'PASS ':'FAIL ')+m+(c||x===undefined?'':' '+JSON.stringify(x))); if(!c) bad++; };
const b=await chromium.launch(); const page=await (await b.newContext()).newPage(); const logs=[], errs=[];
page.on('console',m=>{ if(/^\[SRL\]/.test(m.text())) logs.push(m.text()); }); page.on('pageerror',e=>errs.push(e.message));
await page.goto('http://localhost:'+port+'/index.html'); await page.waitForTimeout(1500);
ok(await page.evaluate(()=>typeof dbgCatch==='function'),'dbgCatch exists');
logs.length=0;
await page.evaluate(()=>{ localStorage.removeItem('srl_debug'); dbgCatch('probe', new Error('quiet one')); });
ok(logs.length===0,'nothing is printed when srl_debug is off',logs);
await page.evaluate(()=>{ localStorage.setItem('srl_debug','1'); dbgCatch('probe', new Error('boom')); dbgCatch('probe', new Error('boom')); dbgCatch('probe', new Error('other')); });
ok(logs.length===2 && /caught in probe/.test(logs[0]) && /boom/.test(logs[0]),'printed once per message, with its tag',logs);
logs.length=0;
// a real catch: saving a setting while storage refuses
await page.evaluate(()=>{ const o=Storage.prototype.setItem; Storage.prototype.setItem=function(k){ if(/^srl_/.test(k)) throw new Error('storage refused'); return o.apply(this,arguments); }; lsSet('probe_key','1'); Storage.prototype.setItem=o; });
ok(logs.some(l=>/storage refused/.test(l)),'a failing save shows up in the log',logs);
ok(errs.length===0,'no page errors',errs); await b.close(); process.exit(bad?1:0);})();
