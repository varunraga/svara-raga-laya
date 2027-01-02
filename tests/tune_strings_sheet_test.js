// "Tune your strings": the card at the top of the Tuner opens a sheet (strings, advice, Tanpura, Tuner on).
// Run: python3 -m http.server 8765 &  then  node tests/tune_strings_sheet_test.js 8765
const { chromium, devices } = require('playwright');
const port = process.argv[2] || '8765', URL = 'http://localhost:' + port + '/index.html', out = '/tmp/srl_strings'; require('fs').mkdirSync(out, { recursive: true });
let bad = 0; const ok = (v, m, x) => { if (!v) { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } else console.log('PASS', m); };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  for (const dark of [false, true]) {
    const T = dark ? 'dark: ' : 'light: ';
    const c = await b.newContext({ ...devices['Pixel 7'], permissions: ['microphone'], colorScheme: dark ? 'dark' : 'light' }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(require('./noblock'));
    await p.addInitScript(() => { try { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_inst_no', '1'); } catch (e) {} });
    await p.goto(URL); await wait(1200);
    await p.evaluate(() => document.querySelector('.tab[data-tab="raga"]').click()); await wait(500);
    ok(await p.isVisible('#tuTuneBtn') && /Start here\s*Tune your strings/.test(await p.textContent("#tuTuneBtn")) && /Tune now/.test(await p.textContent('#tuTuneBtn')), T + 'Violin: the Start here card shows at the top');
    ok(await p.evaluate(() => { const c = document.getElementById('tuTuneBtn').getBoundingClientRect(), s = document.getElementById('tuViewSeg').getBoundingClientRect(); return c.top >= s.bottom - 1 && c.height >= 44; }), T + 'it sits below the Tuner / Sadhana switch and is 44 px or more');
    ok(!(await p.isVisible('#tuStrings')), T + 'the strings are not in the Tuner any more');
    await p.screenshot({ path: out + '/' + (dark ? 'd' : 'l') + '1-card.png' });
    await p.click('#tuTuneBtn'); await wait(400);
    ok(await p.isVisible('#mdStrings') && await p.isVisible('#tuStrRow') && await p.isVisible('#stStart') && await p.isVisible('#tuTpPlay'), T + 'the sheet has the strings, the Tanpura and Tuner on');
    ok(await p.evaluate(() => document.getElementById('tuTp').parentNode.id === 'stTpSlot'), T + 'the Tanpura strip moved into the sheet');
    ok(await p.evaluate(() => ['stStart', 'tuTpPlay', 'tuTpDown', 'tuTpUp'].every(i => { const r = document.getElementById(i).getBoundingClientRect(); return r.height >= 44 - 1 && r.width >= 44 - 1; })), T + 'sheet buttons are 44 px or more');
    await p.screenshot({ path: out + '/' + (dark ? 'd' : 'l') + '2-sheet.png' });
    const gs = await p.evaluate(() => getComputedStyle(document.getElementById('tsGuideStart')).backgroundColor); ok(gs === (dark ? 'rgba(0, 0, 0, 0)' : 'rgb(255, 227, 163)'), T + 'Tune all strings: soft gold in light, outline in dark', gs);
    // Tanpura inside the sheet
    await p.click('#tuTpPlay'); await wait(1500);
    ok(await p.evaluate(() => tpPlaying), T + 'the Tanpura plays from the sheet');
    await p.click('#tuTpPlay'); await wait(500);
    ok(await p.evaluate(() => !tpPlaying), T + 'and stops');
    // Tuner on inside the sheet
    await p.click('#stStart'); await wait(1500);
    ok(await p.evaluate(() => tuOn) && /Stop tuner/.test(await p.textContent('#stStart')), T + 'Tuner on in the sheet turns the microphone on', await p.textContent('#stStart'));
    ok(/Bow one open string|Bow the|string/.test(await p.textContent('#tuStrAdvice')), T + 'the advice line talks about open strings', await p.textContent('#tuStrAdvice'));
    await p.click('#mdStrings [data-close]'); await wait(400);
    ok(await p.evaluate(() => !tuOn && !document.getElementById('mdStrings').classList.contains('show') && document.getElementById('tuTp').parentNode.id !== 'stTpSlot'), T + 'closing the sheet turns the microphone off and puts the Tanpura back');
    ok(await p.evaluate(() => !tpPlaying), T + 'a Tanpura started in the sheet stops with it');
    ok(await p.evaluate(() => document.getElementById('tuTp').parentNode.id === 'tuDock'), T + 'the Tanpura strip is back in the Tuner dock');
    // Tuner already listening: leaving the Gauge turns it off
    await p.evaluate(()=>tfOpen('gauge')); await wait(300); await p.click('#tuStart'); await wait(1200); await p.evaluate(()=>tfClose()); await wait(200);
    await p.click('#tuTuneBtn'); await wait(300); await p.keyboard.press('Escape'); await wait(300);
    ok(await p.evaluate(() => !tuOn && micTracksOpen === 0), T + 'leaving the Gauge turned the microphone off, and opening and closing the sheet leaves it off');
    await p.evaluate(()=>tuStop()); await wait(500);
    // Voice hides the card
    await p.click('#tuModeSeg button[data-mode="voice"]'); await wait(300);
    ok(!(await p.isVisible('#tuTuneBtn')), T + 'Voice: no Tune your strings card');
    await p.click('#tuModeSeg button[data-mode="violin"]'); await wait(300);
    // Sadhana
    await p.click('#tuViewSeg button[data-view="practice"]'); await wait(500);
    ok(!(await p.isVisible('#tuTuneBtn')), T + 'Sadhana: the card is not shown (it is for the Tuner only)');
    await p.screenshot({ path: out + '/' + (dark ? 'd' : 'l') + '3-sadhana.png' });
    await p.click('#prPick .pr-mode'); await wait(500);
    ok(!(await p.isVisible('#tuTuneBtn')), T + 'inside a practice: the card is hidden');
    ok(errs.length === 0, T + 'no page errors', errs);
    await c.close();
  }
  await b.close(); console.log(bad ? 'FAILED ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
