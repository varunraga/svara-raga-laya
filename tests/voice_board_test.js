// Violin board in Voice mode: the svara you sing lights up where a violin plays it (your Sa = the violin's middle Sa, third string).
// Run: python3 -m http.server 8765 &  then  NODE_PATH=$(npm root -g) node tests/voice_board_test.js 8765 [screenshotDir]
const { chromium } = require('playwright');
const SETUP = require('./testmic');
const port = process.argv[2] || '8765', out = process.argv[3] || '/tmp/srl_vboice';
require('fs').mkdirSync(out, { recursive: true });
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage(); const errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://localhost:${port}/index.html`); await page.waitForLoadState('networkidle');
  await page.click('.tab[data-tab="raga"]'); await wait(300);
  await page.evaluate(() => { tuPrefs().raga = 'mela15'; tuLoadRaga(); tuRender(); tfOpen('board'); });
  await page.evaluate(() => { document.querySelector('#tuModeSeg button[data-mode="voice"]').click(); }); await wait(300);
  ok(await page.$eval('#vbTuHost', e => !e.hidden), 'Voice mode shows the board in the Tuner');
  ok(await page.evaluate(() => tuMode === 'voice' && Math.abs(tuSaHz() * 2 - tpBaseSaFreq() * Math.pow(2, tpFineCents()/1200)) < 0.5), 'voice Sa is an octave below the violin Sa');
  await page.evaluate(SETUP); await wait(300);
  const cap = () => page.$eval('#vbTuHost .vb-cap', e => e.innerText.replace(/\s+/g, ' '));
  const sing = async (cents, label, want, wantTxt) => {
    await page.evaluate(c => T.tone(T.at(c)), cents); await wait(1500);
    const cur = await page.evaluate(() => vbTu.cur), t = await cap();
    ok(cur === want && wantTxt.test(t), label + ': board shows ' + want + ' / ' + wantTxt, { cur, t });
  };
  await sing(0, 'Sa sung in your own octave', 0, /Sa string · open string/);
  await sing(386, 'Ga3 sung in your own octave', 4, /Sa string · 4 semitones from the nut/);
  await sing(702, 'Pa sung in your own octave', 7, /Pa string · open string/);
  await sing(-1200 + 386, 'Ga3 sung an octave lower (real mandra)', -8, /Low Sa string · 4 semitones from the nut/);
  await sing(1200, 'Sa sung an octave higher (tara)', 12, /Sa string · 12 semitones from the nut|Pa string · 5 semitones from the nut/);
  await page.evaluate(() => T.tone(T.at(386 - 20))); await wait(1500);
  ok(await page.$eval('#vbTuHost .tip', e => e.textContent === 'A little flat').catch(() => false), 'a flat note says flat without violin finger advice');
  await page.screenshot({ path: out + '/voice_board.png' });
  // Tap a dot in Voice mode: sounds at the violin pitch (one octave above the voice Sa)
  await page.evaluate(() => { T.off(); tuStop && tuStop(); }); await wait(300);
  const f = await page.evaluate(() => { let hz = 0, o = tuNoteHz; window.tuNoteHz = function(t){ hz = o.apply(this, arguments) * tuUp; return hz; }; vbSound('S', getSharedAudioCtx().currentTime + 0.05, 0.3, getSharedAudioCtx().destination); window.tuNoteHz = o; return [hz, tuSaHz()]; });
  ok(Math.abs(f[0] - f[1] * 2) < 1, 'a board tap in Voice mode sounds an octave above the voice Sa (violin pitch)', f);
  // Violin mode unchanged
  await page.evaluate(() => { document.querySelector('#tuModeSeg button[data-mode="violin"]').click(); }); await wait(300);
  await page.evaluate(() => { T.tone(T.at(386)); }).catch(() => {}); 
  await page.evaluate(SETUP).catch(() => {}); await wait(300);
  await page.evaluate(() => T.tone(T.at(386))); await wait(1500);
  const vc = await page.evaluate(() => vbTu.cur); ok(vc === 4 && /Sa string · 4 semitones from the nut/.test(await cap()), 'Violin mode: a violin Ga3 still shows middle Ga3 on the Sa string', { vc });
  await page.evaluate(() => T.tone(T.at(386 - 1200 + 0))); await wait(1500);
  ok(await page.evaluate(() => vbTu.cur) < 0, 'Violin mode: an octave lower is still mandra on the board');
  ok(errors.length === 0, 'no page errors', errors);
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
