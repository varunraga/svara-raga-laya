// Bluetooth earphones: the phone's own microphone is used for listening, and the Tanpura is woken if its sound was cut.
const { chromium } = require('playwright');
const SETUP = require('./testmic'), port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  ' + JSON.stringify(x))); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const c = await b.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true }), p = await c.newPage(), errs = [], wait = ms => p.waitForTimeout(ms);
  p.on('pageerror', e => errs.push(String(e)));
  await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); });
  await p.goto('http://localhost:' + port + '/index.html'); await wait(400);
  await p.click('.tab[data-tab="raga"]'); await p.click('#tuViewSeg button[data-view="practice"]');
  await p.evaluate(SETUP); await wait(300); await p.evaluate(() => tuStop());
  await p.evaluate(() => {
    window.CALLS = [];
    const mk = label => { const s = window.T.dest.stream.clone(); Object.defineProperty(s.getAudioTracks()[0], 'label', { value: label }); return s; };
    navigator.mediaDevices.enumerateDevices = async () => [{ kind: 'audioinput', deviceId: 'bt1', label: 'AirPods Pro' }, { kind: 'audioinput', deviceId: 'own1', label: 'iPhone Microphone' }];
    navigator.mediaDevices.getUserMedia = async cons => { window.CALLS.push(cons.audio.deviceId ? cons.audio.deviceId.exact : 'default'); return mk(cons.audio.deviceId ? 'iPhone Microphone' : 'AirPods Pro'); };
  });
  let r = await p.evaluate(async () => { await tuStart(); return { calls: window.CALLS, on: tuOn, label: tuStream.getAudioTracks()[0].label, bt: micNow.ear }; });
  ok(r.on && r.calls.join() === 'own1' && r.label === 'iPhone Microphone' && !r.bt, 'With AirPods as the input, the phone\u2019s own microphone is used instead', r);
  await p.evaluate(() => tuStop());
  // when no other microphone exists the earphones' one is kept (and flagged)
  await p.evaluate(() => { window.CALLS = []; navigator.mediaDevices.enumerateDevices = async () => [{ kind: 'audioinput', deviceId: 'bt1', label: 'AirPods Pro' }]; });
  r = await p.evaluate(async () => { await tuStart(); return { calls: window.CALLS, on: tuOn, bt: micNow.ear }; });
  ok(r.on && r.bt && r.calls.join() === 'default', 'With no other microphone the earphones\u2019 one still works', r);
  await p.evaluate(() => tuStop());
  // Android: the same list Chrome gives on a phone, where the opened microphone is only called "Default"
  const android = list => p.evaluate(l => { window.CALLS = []; micPhoneId = ''; Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (Linux; Android 16; Pixel) Chrome/140 Mobile', configurable: true });
    const mk = label => { const s = window.T.dest.stream.clone(); Object.defineProperty(s.getAudioTracks()[0], 'label', { value: label }); return s; };
    navigator.mediaDevices.enumerateDevices = async () => l.map(x => ({ kind: 'audioinput', deviceId: x, label: x }));
    navigator.mediaDevices.getUserMedia = async cons => { const id = cons.audio.deviceId ? cons.audio.deviceId.exact : 'Default'; window.CALLS.push(id); return mk(id); }; }, list);
  const go = async () => { const x = await p.evaluate(async () => { await tuStart(); const o = { calls: window.CALLS.join(), on: tuOn, ear: micNow.ear, open: micTracksOpen }; tuStop(); o.after = micTracksOpen; return o; }); return x; };
  for (const ear of ['Bluetooth headset', 'Nothing Ear (a)', 'My earbuds']) { await android(['Default', 'Speakerphone', 'Headset earpiece', ear]); r = await go(); ok(r.on && r.calls === 'Speakerphone' && !r.ear && r.open === 1 && r.after === 0, 'Android with "' + ear + '": the phone\u2019s microphone (Speakerphone) is used', r); }
  await android(['Default', 'Speakerphone', 'Headset earpiece']); r = await go(); ok(r.calls === 'Default' && !r.ear, 'Android with no earphones: nothing changes, the default is used', r);
  await p.evaluate(() => { tuPrefs().micPick = 'ear'; }); await android(['Default', 'Speakerphone', 'Bluetooth headset']); r = await go(); ok(r.calls === 'Bluetooth headset' && r.ear, 'Settings, Earphones: the earphones\u2019 microphone', r); await p.evaluate(() => { delete tuPrefs().micPick; });
  // two quick starts open one microphone; leaving while it opens closes it
  await android(['Default', 'Speakerphone']); r = await p.evaluate(async () => { const a = tuStart(), b = tuStart(); await Promise.all([a, b]); const n = window.CALLS.length, o = micTracksOpen; tuStop(); const c = tuStart(); tuMicOff(); await c; return { n, o, on: tuOn, left: micTracksOpen }; });
  ok(r.n === 1 && r.o === 1 && !r.on && r.left === 0, 'Two quick starts open one microphone, and leaving while it opens closes it', r);
  // Tanpura sound cut while the mic opens: woken again
  await p.evaluate(() => { navigator.mediaDevices.enumerateDevices = async () => [{ kind: 'audioinput', deviceId: 'own1', label: 'iPhone Microphone' }]; tpStart(); window.GEN = tpGen; });
  await wait(500);
  await p.evaluate(async () => { await tuStart(); tpCtx.suspend(); }); await wait(2600);
  r = await p.evaluate(() => ({ state: tpCtx.state, playing: tpPlaying, held: tpHeld, restarted: tpGen > window.GEN }));
  ok(r.state === 'running' && r.playing && !r.held, 'A Tanpura whose sound was suspended by the mic opening is woken again', r);
  ok(errs.length === 0, 'no page errors', errs);
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
