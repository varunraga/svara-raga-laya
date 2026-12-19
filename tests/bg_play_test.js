// Metronome always plays the classic tick; Tala and Metronome keep the lock-screen player (silent keeper + Media Session) while playing.
// usage: node tests/bg_play_test.js <port>
const {chromium, devices} = require('playwright');
const port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if(!c) bad++; };
(async () => {
  const b = await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
  const c = await b.newContext({...devices['Pixel 7'], serviceWorkers:'block'}); const p = await c.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://localhost:${port}/index.html`); await p.waitForTimeout(800);
  // metronome sound
  const r = await p.evaluate(async () => {
    const out = {}; let classic = 0, other = 0;
    const oc = talaClassicPlay, op = talaPlayTick; talaClassicPlay = function(){ classic++; return oc.apply(this, arguments); }; talaPlayTick = function(){ other++; return op.apply(this, arguments); };
    for(const snd of ['mridangam','manjira','classic']){ talaTickSound = snd; classic = other = 0; mtStart(); await new Promise(r=>setTimeout(r,700)); mtStop(); out[snd] = {classic, other}; }
    talaClassicPlay = oc; talaPlayTick = op; talaTickSound = 'classic'; return out;
  });
  for(const k in r) ok(r[k].classic > 0 && r[k].other === 0, `metronome with ${k} click chosen: classic ${r[k].classic}, other ${r[k].other}`);
  // background player
  const st = () => p.evaluate(() => ({title: navigator.mediaSession.metadata && navigator.mediaSession.metadata.title, state: navigator.mediaSession.playbackState, keeper: !!(tpKeeper && !tpKeeper.paused)}));
  await p.evaluate(() => talaStart()); await p.waitForTimeout(600);
  let s = await st(); ok(s.title === 'Tala' && s.state === 'playing' && s.keeper, 'Tala playing: lock-screen player + silent keeper ' + JSON.stringify(s));
  await p.evaluate(() => talaStop()); await p.waitForTimeout(300);
  s = await st(); ok(!s.title && !s.keeper, 'Tala stopped: player cleared ' + JSON.stringify(s));
  await p.evaluate(() => mtStart()); await p.waitForTimeout(600);
  s = await st(); ok(/^Metronome/.test(s.title||'') && s.keeper, 'Metronome playing: player ' + JSON.stringify(s));
  await p.evaluate(() => mtStop()); await p.waitForTimeout(300);
  s = await st(); ok(!s.title && !s.keeper, 'Metronome stopped: player cleared');
  // tanpura starts and stops while the tala plays: keeper stays
  await p.evaluate(() => talaStart()); await p.waitForTimeout(300);
  await p.evaluate(() => { tpStart(); }); await p.waitForTimeout(800);
  await p.evaluate(() => { tpStop(); }); await p.waitForTimeout(500);
  s = await st(); ok(s.title === 'Tala' && s.keeper, 'Tanpura stopped while Tala plays: player stays ' + JSON.stringify(s));
  // hidden look-ahead: scheduled further ahead when hidden
  const look = await p.evaluate(async () => { Object.defineProperty(document,'hidden',{configurable:true,get:()=>true}); await new Promise(r=>setTimeout(r,300)); const a = talaNextBeatTime - talaCtx.currentTime; delete document.hidden; return a; });
  ok(look > 2, `Tala lines up ${look.toFixed(1)} s of beats while hidden`);
  await p.evaluate(() => { navigator.mediaSession; talaStop(); });
  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
