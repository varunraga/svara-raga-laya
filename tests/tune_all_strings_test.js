// "Tune all strings, one by one": asks for each string in turn, ticks it when it holds in tune, ends with a finish card.
// Run: node tests/tune_all_strings_test.js 8765
const { chromium } = require('playwright'); const SETUP = require('./testmic');
const port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  ' + JSON.stringify(x))); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [mode, strs] of [['spsp', [-1200, -498, 0, 702]], ['psps', null]]) {
    const T = mode + ': ', c = await b.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true }), p = await c.newPage(), errs = [], wait = ms => p.waitForTimeout(ms);
    p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_whats_seen', '2026-12-30p'); });
    await p.goto('http://localhost:' + port + '/index.html'); await wait(500);
    await p.evaluate(() => go('raga')); await wait(300);
    if (mode === 'psps') await p.evaluate(() => { tuPrefs().strings = 'psps'; tuApplyStrings(); });
    await p.click('#tuTuneBtn'); await wait(500);
    ok(await p.isVisible('#tsGuideStart') && !(await p.isVisible('#tsGuideBar')), T + 'the sheet offers Tune all strings, one by one');
    await p.evaluate(SETUP); await wait(600);
    const cents = await p.evaluate(() => TU_STRINGS.map(s => s.c));
    await p.click('#tsGuideStart'); await wait(500);
    ok(await p.isVisible('#tsGuideBar') && !(await p.isVisible('#tsGuideStart')) && /1 of 4/.test(await p.textContent('#tsGuideT')), T + 'the banner shows 1 of 4', await p.textContent('#tsGuideT'));
    ok(await p.evaluate(() => tuLockString === 0), T + 'the first string is asked for');
    for (let i = 0; i < 4; i++) {
      await wait(2300);   // the reference tone is over
      if (i === 1) { await p.evaluate(([c]) => T.tone(T.at(c - 25)), [cents[i]]); await wait(1500); ok(/flat|peg|screw|turn/i.test(await p.textContent('#tsSay')), T + 'a flat string gets advice', await p.textContent('#tsSay')); ok(await p.evaluate(() => !ts.done[1]), T + 'a flat string is not ticked'); }
      await p.evaluate(([c]) => T.tone(T.at(c)), [cents[i]]); await wait(1800);
      ok(await p.evaluate(i => ts.done[i], i), T + 'string ' + (i + 1) + ' is ticked when it holds in tune');
      await p.evaluate(() => T.off()); await wait(1500);
      if (i < 3) {
        ok(await p.evaluate(i => tuLockString === i + 1, i), T + 'then the next string is asked for', await p.evaluate(() => tuLockString));
        ok(await p.evaluate(() => ts.view === 'pegs'), T + 'with the pegs in the picture until it is heard');
        ok(new RegExp((i + 2) + ' of 4').test(await p.textContent('#tsGuideT')) && /done/.test(await p.textContent('#tsGuideL')), T + 'the banner moves on', await p.textContent('#tsGuideT') + ' | ' + await p.textContent('#tsGuideL'));
      }
    }
    ok(/All four strings in tune/.test(await p.textContent('#tsGuideT')) && await p.isVisible('#tsGuideAgain') && await p.isVisible('#tsGuideDone'), T + 'the finish card shows Check all again and Done', await p.textContent('#tsGuideT'));
    await p.screenshot({ path: '/tmp/m3/real_fin_' + mode + '.png' });
    await p.click('#tsGuideAgain'); await wait(600);
    ok(await p.evaluate(() => ts.done.every(v => !v) && ts.guide === 'run'), T + 'Check all again starts over');
    await wait(2200); await p.evaluate(([c]) => T.tone(T.at(c)), [cents[0]]); await wait(1300); await p.evaluate(([c]) => T.tone(T.at(c - 20)), [cents[1]]); await wait(1300);
    ok(await p.evaluate(() => ts.done[0] && tuLockString === 1 && ts.view === 'fine' && !ts.done[1]), T + 'from one string straight to the next, without a pause: it goes along', await p.evaluate(() => [ts.done, tuLockString, ts.view, ts.sh])); await p.evaluate(() => T.off());
    await p.click('#tsGuideStop'); await wait(300);
    ok(await p.isVisible('#tsGuideStart') && !(await p.isVisible('#tsGuideBar')), T + 'Stop goes back to the plain sheet');
    await p.click('#tsGuideStart'); await wait(300); await p.click('#mdStrings [data-close]'); await wait(400);
    await p.click('#tuTuneBtn'); await wait(400);
    ok(await p.isVisible('#tsGuideStart'), T + 'closing the sheet ends it');
    ok(errs.length === 0, T + 'no page errors', errs);
    await c.close();
  }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
