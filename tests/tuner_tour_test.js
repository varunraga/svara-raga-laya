// The Tuner tour: Show me how the Tuner works replays Gauge (3 steps) then Violin board (3 steps); it begins by itself the first time
// each screen opens (with ?tutour=1 under a test). Run: node tests/tuner_tour_test.js 8765
const { chromium } = require('playwright');
const port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  ' + JSON.stringify(x))); if (!c) bad++; };
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of [[360, 740], [412, 915]]) {
    const T = w + 'x' + h + ': ', c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true }), p = await c.newPage(), errs = [], wait = ms => p.waitForTimeout(ms);
    p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_whats_seen', '2026-12-30n'); });
    // under a test the tour does not start by itself
    await p.goto('http://localhost:' + port + '/index.html'); await wait(500); await p.evaluate(() => go('raga')); await wait(300);
    await p.click('#tuOnG'); await wait(900);
    ok(!(await p.isVisible('#tuTour')) && await p.isVisible('#tuReady'), T + 'no tour under an automated browser by itself; the Ready card shows');
    await p.evaluate(() => tfClose()); await wait(200);
    // the replay button
    ok(!(await p.$('#tuTourBtn')), T + 'there is no replay button on the Tuner page');
    await p.evaluate(() => tuTourOpen('gauge', true)); await wait(900);   // runs the whole chain, as a first-time tour would
    ok(await p.isVisible('#tuTour') && await p.evaluate(() => tuFull === 'gauge') && /needle/i.test(await p.textContent('#ttH')) && /Step 1 of 3/.test(await p.textContent('#ttStep')), T + 'it opens the Gauge tour, step 1 of 3', await p.textContent('#ttH'));
    ok(!(await p.isVisible('#tuReady')), T + 'the Ready card waits while the tour runs');
    const geo = await p.evaluate(() => { const c = document.getElementById('ttCard').getBoundingClientRect(), hl = document.getElementById('ttHole').getBoundingClientRect(); return { onScreen: c.left >= 0 && c.right <= innerWidth && c.top >= 0 && c.bottom <= innerHeight, overlap: !(c.bottom <= hl.top || c.top >= hl.bottom) }; });
    ok(geo.onScreen && !geo.overlap, T + 'the card is on screen and does not cover the lit part', geo);
    await p.click('#ttNext'); await wait(500); ok(/Step 2 of 3/.test(await p.textContent('#ttStep')) && /svara letters/i.test(await p.textContent('#ttH')), T + 'step 2: the svara letters');
    await p.click('#ttNext'); await wait(500); ok(/Step 3 of 3/.test(await p.textContent('#ttStep')) && /Next: violin board/.test(await p.textContent('#ttNext')), T + 'step 3 offers Next: violin board', await p.textContent('#ttNext'));
    await p.click('#ttNext'); await wait(1300);
    ok(await p.evaluate(() => tuFull === 'board') && /violin board/i.test(await p.textContent('#ttH')) && /Step 1 of 3/.test(await p.textContent('#ttStep')), T + 'it carries on into the Violin board tour', await p.textContent('#ttH'));
    await p.click('#ttNext'); await wait(500); await p.click('#ttNext'); await wait(500);
    ok(/Done/.test(await p.textContent('#ttNext')), T + 'the last step says Done');
    await p.click('#ttNext'); await wait(500);
    ok(!(await p.isVisible('#tuTour')) && await p.evaluate(() => !tuFull && !tuOn), T + 'Done closes the tour and returns to the Tuner page, microphone off');
    // skip
    await p.evaluate(() => tuTourOpen('gauge', true)); await wait(900); await p.click('#ttSkip'); await wait(400);
    ok(!(await p.isVisible('#tuTour')) && await p.evaluate(() => !tuFull), T + 'Skip tour ends it');
    // mic never started by the tour
    ok(await p.evaluate(() => !tuOn), T + 'the tour never turns the microphone on');
    // first-time automatic tour with ?tutour=1
    const c2 = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true }), q = await c2.newPage(); const e2 = []; q.on('pageerror', e => e2.push(String(e)));
    await q.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_whats_seen', '2026-12-30n'); });
    await q.goto('http://localhost:' + port + '/index.html?tutour=1'); await q.waitForTimeout(600); await q.evaluate(() => go('raga')); await q.waitForTimeout(300);
    await q.click('#tuOnB'); await q.waitForTimeout(1500);
    ok(await q.isVisible('#tuTour') && /violin board/i.test(await q.textContent('#ttH')), T + 'the first time the Violin board opens, its tour begins by itself', await q.textContent('#ttH'));
    await q.click('#ttSkip'); await q.waitForTimeout(300);
    await q.evaluate(() => tfClose()); await q.waitForTimeout(200); await q.click('#tuOnG'); await q.waitForTimeout(1200);
    ok(!(await q.isVisible('#tuTour')) && await q.isVisible('#tuReady'), T + 'after Skip the tour does not come back', 'gauge');
    await q.reload(); await q.waitForTimeout(600); await q.evaluate(() => go('raga')); await q.click('#tuOnB'); await q.waitForTimeout(1200);
    ok(!(await q.isVisible('#tuTour')), T + 'and it is remembered after a reload');
    ok(errs.length === 0 && e2.length === 0, T + 'no page errors', errs.concat(e2));
    await c2.close(); await c.close();
  }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
