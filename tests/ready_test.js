// The Ready card: the Tuner full screen and Sadhana rounds are set up but silent until Start is pressed. Run: node tests/ready_test.js 8765
const { chromium } = require('playwright');
const port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  ' + JSON.stringify(x))); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [w, h] of [[360, 740], [412, 915]]) {
    const T = w + 'x' + h + ': ', c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true }), p = await c.newPage(), errs = [], wait = ms => p.waitForTimeout(ms);
    p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_whats_seen', '2026-12-30c'); });
    await p.goto('http://localhost:' + port + '/index.html'); await wait(500);
    await p.evaluate(() => { window.gum = 0; navigator.mediaDevices.getUserMedia = async () => { gum++; const x = getSharedAudioCtx(), d = x.createMediaStreamDestination(), o = x.createOscillator(); o.connect(d); o.start(); return d.stream; }; });
    await p.evaluate(() => go('raga')); await wait(300);
    // Tuner: both Tuner on buttons open quiet, with the card
    for (const id of ['#tuOnG', '#tuOnB']) {
      await p.click(id); await wait(500);
      ok(await p.evaluate(() => !tuOn && gum === 0 && !!tuFull) && await p.isVisible('#tuReady') && await p.isVisible('#tuReadyGo'), T + id + ' opens the full screen with the microphone off and the Ready card', await p.evaluate(() => ({ tuOn, gum, tuFull })));
      const r = await p.evaluate(() => { const c = $('#tuReady').getBoundingClientRect(), sw = $('#tfSw').getBoundingClientRect(); return { below: c.top >= sw.bottom, inside: c.left >= 0 && c.right <= innerWidth }; });
      ok(r.below && r.inside, T + 'the card sits under the switch and on screen', r);
      await p.evaluate(() => tfClose()); await wait(200);
    }
    await p.click('#tuOnG'); await wait(300); await p.click('#tuReadyGo'); await wait(1000);
    ok(await p.evaluate(() => tuOn && gum === 1) && !(await p.isVisible('#tuReady')), T + 'Start tuner opens the microphone and the card goes', await p.evaluate(() => ({ tuOn, gum })));
    ok(/Stop tuner/.test(await p.textContent('#tuStart')), T + 'the dock button now says Stop tuner');
    await p.click('#tuStart'); await wait(500);
    ok(await p.evaluate(() => !tuOn) && !(await p.isVisible('#tuReady')), T + 'Stop tuner does NOT bring the Ready card back');
    await p.evaluate(() => tfOpen('board')); await wait(300);
    ok(!(await p.isVisible('#tuReady')), T + 'switching Gauge/Violin board after a stop shows no card');
    await p.click('#tuStart'); await wait(700); await p.click('#tuStart'); await wait(500);
    ok(await p.evaluate(() => !tuOn) && !(await p.isVisible('#tuReady')), T + 'start and stop again: still no card');
    await p.evaluate(() => { tfClose(); }); await wait(200);
    await p.click('#tuOnB'); await wait(400);
    ok(await p.isVisible('#tuReady'), T + 'coming in again from the preview shows the card again');
    await p.evaluate(() => { tfClose(); });
    // Sadhana: a round is silent until Start
    await p.evaluate(() => { [...document.querySelectorAll('#tuViewSeg button')].find(x => x.dataset.view === 'practice').click(); }); await wait(400);
    await p.evaluate(() => prStartRound()); await wait(700);
    ok(await p.isVisible('#prRdy') && await p.evaluate(() => !tuOn && pr && pr.phase === 'idle' && gum === 2), T + 'a Svara call round shows the Ready card, with nothing heard and the microphone off', await p.evaluate(() => ({ tuOn, ph: pr && pr.phase, gum })));
    ok(/Svara call/.test(await p.textContent('#prRdyT')) && /Sa = /.test(await p.textContent('#prRdyS')), T + 'the card names the practice and the Sa', await p.textContent('#prRdyT'));
    await p.click('#prRdyGo'); await wait(1500);
    ok(await p.evaluate(() => tuOn && pr && pr.phase !== 'idle') && !(await p.isVisible('#prRdy')), T + 'Start begins the round', await p.evaluate(() => ({ tuOn, ph: pr && pr.phase })));
    await p.evaluate(() => prStopRound()); await wait(400);
    ok(!(await p.isVisible('#prRdy')), T + 'stopping a round does not bring the Start card back');
    // Back from the card leaves nothing running
    await p.evaluate(() => { prShow('home'); pr = null; tuStop(); }); await wait(300); await p.evaluate(() => prStartRound()); await wait(500); await wait(200);
    // the screen behind the card is dimmed and takes no taps; Cancel (like the phone's Back) returns to the settings
    const cov = await p.evaluate(() => { const e = document.elementFromPoint(40, 60); return !!(e && e.closest('#prRdy')); });
    await p.mouse.click(40, 60); await wait(300);
    ok(cov && await p.isVisible('#prRdy') && await p.evaluate(() => !!pr), T + 'a tap on the screen behind the card does nothing', cov);
    await p.click('#prRdyCancel'); await wait(500);
    ok(!(await p.isVisible('#prRdy')) && await p.evaluate(() => !tuOn && prStage === 'setup' && !pr), T + 'Cancel leaves nothing running and returns to the practice settings');
    await p.evaluate(() => { prStartRound(); }); await wait(400); await p.evaluate(() => navBackStep()); await wait(300);
    ok(!(await p.isVisible('#prRdy')) && await p.evaluate(() => !tuOn && !pr), T + 'the phone Back button does the same');
    await p.evaluate(() => tfOpen('gauge')); await wait(300);
    const cov2 = await p.evaluate(() => { const e = document.elementFromPoint(40, 60); return !!(e && e.closest('#tuReady')); });
    ok(cov2 && await p.isVisible('#tuReady'), T + 'the Tuner card also dims and covers the screen', cov2);
    await p.click('#tuReadyCancel'); await wait(300);
    ok(await p.evaluate(() => !tuFull && !tuOn), T + 'Tuner Cancel returns to the Tuner page, microphone off');
    ok(errs.length === 0, T + 'no page errors', errs);
    await c.close();
  }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
