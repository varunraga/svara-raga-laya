// Raga tab update: pinned Start listening + Tuning note, closed board card with Play scale, Steady / Live, names sheet, one-screen Sadhana round.
// Run: python3 -m http.server 8765 &  then  node tests/raga_update_test.js
const { chromium, devices } = require('playwright');
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [name, dev] of [['Pixel 7', devices['Pixel 7']], ['small phone', { viewport: { width: 360, height: 640 }, hasTouch: true, deviceScaleFactor: 2 }]]) {
    const T = name + ': ';
    const ctx = await browser.newContext({ ...dev }); const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.addInitScript(() => { try { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_inst_no', '1'); } catch (e) {} });
    await page.goto('http://localhost:8765/index.html'); await wait(1200);
    await page.evaluate(() => document.querySelector('.nav [data-tab="raga"]').click()); await wait(500);
    const inView = sel => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.height > 0; }, sel);
    // 1. pinned bar
    ok(await inView('#tuStart') && await inView('#tuRefBtn'), T + 'Start listening and Tuning note are on screen without scrolling');
    const nav = await page.evaluate(() => document.querySelector('.nav').getBoundingClientRect().top);
    const sb = await page.evaluate(() => document.querySelector('#tuStart').getBoundingClientRect());
    ok(sb.bottom <= nav + 1 && sb.height >= 48, T + 'the pinned bar sits just above the tabs and is 48 px or more tall', { b: sb.bottom, nav, h: sb.height });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await wait(200);
    ok(await inView('#tuStart'), T + 'and at the bottom of the page');
    await page.evaluate(() => window.scrollTo(0, 0));
    // 2. board card
    ok(await page.evaluate(() => document.querySelector('#vbTuHost .vb').classList.contains('shut')), T + 'the board card starts closed');
    ok(await page.evaluate(() => { const m = document.querySelectorAll('#vbTuHost .vb-mini'); const v = document.querySelector('#vbTuHost .vb-mini.v'), b = document.querySelector('#vbTuHost .vb-mini.b'); return m.length === 2 && !!v && !!b && v.getBoundingClientRect().height > 60 && !!v.querySelector('image') && v.querySelectorAll('circle').length >= 3 && b.getBoundingClientRect().height > 60 && !!b.querySelector('image') && b.querySelectorAll('i').length >= 4 && [...b.querySelectorAll('i')].every(d => d.textContent.trim()); }), T + 'a closed card shows the whole violin with green dots and the fingerboard with svara names');
    ok(await page.evaluate(() => { const a = document.querySelector('#vbTuHost .vb-act'); return !a || a.getBoundingClientRect().height === 0; }), T + 'Play scale and the octave switch are hidden while the card is closed');
    ok(await page.evaluate(() => !document.querySelector('#vbTuHost .vb-svg').getBoundingClientRect().height), T + 'the board itself is hidden while closed');
    await page.click('#vbTuHost .vb-tg'); await wait(300);
    ok(await page.evaluate(() => !document.querySelector('#vbTuHost .vb').classList.contains('shut') && document.querySelector('#vbTuHost .vb-svg').getBoundingClientRect().height > 200), T + 'Open the board shows it');
    ok(await page.evaluate(() => !document.querySelector('#vbTuHost .vb-svg .vb-hint') && !!document.querySelector('#vbTuHost .vb-hintnote')), T + 'the hint is a plain note above the board, not drawn over it');
    await page.click('#vbTuHost .vb-hintnote button'); await wait(100);
    ok(await page.evaluate(() => !document.querySelector('.vb-hintnote')), T + 'Got it hides the hint');
    await page.evaluate(() => document.querySelector('#vbTuHost').scrollIntoView({block:'center'})); await wait(200);
    await page.click('#vbTuHost .vb-play'); await wait(500);
    ok(await page.evaluate(() => !document.querySelector('#vbTuHost .vb').classList.contains('shut') && document.querySelector('#vbTuHost .vb-play .pl').textContent === 'Stop'), T + 'Play scale inside the open card plays and the button says Stop');
    await page.click('#vbTuHost .vb-play'); await wait(200);
    ok(await page.evaluate(() => document.querySelector('#vbTuHost .vb-play .pl').textContent === 'Play scale'), T + 'Stop returns it to Play scale');
    await page.click('#vbTuHost .vb-oct [data-up="1"]'); await page.click('#vbTuHost .vb-play'); await wait(400);
    ok(await page.evaluate(() => document.querySelector('#vbTuHost .vb-oct [data-up="1"]').getAttribute('aria-pressed') === 'true' && vbTu.playing && vbTu.upper), T + 'Upper octave plays the upper octave');
    await page.click('#vbTuHost .vb-play'); await wait(200);
    // 3. Tuning note
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.click('#tuLadder .tu-chip:nth-child(8)'); await wait(200);
    ok(await page.evaluate(() => $('#tuRefLab').textContent === 'Pa' && $$('#tuLadder .tu-chip')[7].classList.contains('sel')), T + 'tapping a note picks it for the Tuning note');
    await page.click('#tuRefBtn'); await wait(300);
    ok(await page.evaluate(() => $('#tuRefBtn').getAttribute('aria-pressed') === 'true' && !!tuRefNode), T + 'Tuning note starts');
    await page.click('#tuLadder .tu-chip:nth-child(5)'); await wait(200);
    ok(await page.evaluate(() => $('#tuRefLab').textContent === 'Ga3' && !!tuRefNode), T + 'picking another note while it sounds switches the note');
    await page.click('#tuRefBtn'); await wait(300);
    ok(await page.evaluate(() => !tuRefNode && $('#tuRefBtn').getAttribute('aria-pressed') === 'false'), T + 'Tuning note stops');
    await page.click('#tuRefBtn'); await wait(200); await page.click('#tuViewSeg button[data-view="practice"]'); await wait(200);
    ok(await page.evaluate(() => !tuRefNode), T + 'it stops when you leave the Tuner');
    await page.click('#tuViewSeg button[data-view="tuner"]');
    // 4. Steady / Live and the names sheet
    ok(await page.evaluate(() => $('#tuSteadyRow').hidden), T + 'Steady / Live is hidden for Violin');
    await page.click('#tuModeSeg button[data-mode="voice"]'); await wait(200);
    ok(await page.evaluate(() => !$('#tuSteadyRow').hidden && $('#tuSteadySeg [data-steady="1"]').getAttribute('aria-pressed') === 'true'), T + 'Voice shows Steady / Live, Steady first');
    await page.click('#tuSteadySeg [data-steady="0"]'); await wait(100);
    ok(await page.evaluate(() => tuPrefs().steady === false && !tuSteadyOn()), T + 'Live is remembered');
    await page.click('#tuSteadySeg [data-steady="1"]');
    await page.click('#tuWhatBtn'); await wait(300);
    const tbl = await page.evaluate(() => ({ vis: $('#mdNames').classList.contains('on') || getComputedStyle($('#mdNames')).display !== 'none', rows: [...$$('#tuNamesTbl tr')].map(r => r.textContent) }));
    ok(tbl.vis && tbl.rows.some(r => /Ga3.*Antara Gandhara/.test(r)) && tbl.rows.some(r => /Ri2.*Ga1/.test(r)), T + 'the names sheet gives the full Carnatic names', tbl);
    await page.click('#mdNames [data-close]'); await wait(200);
    await page.click('#tuModeSeg button[data-mode="violin"]');
    // 5. Sadhana round
    await page.click('#tuViewSeg button[data-view="practice"]'); await wait(300);
    await page.click('.pr-mode[data-pmode="call"]'); await wait(300);
    await page.evaluate(() => { try { navigator.mediaDevices.getUserMedia = async () => { const c = new AudioContext(), o = c.createOscillator(), d = c.createMediaStreamDestination(); o.connect(d); o.start(); return d.stream; }; } catch (e) {} });
    if (await page.evaluate(() => !$('#vbPrHost .vb').classList.contains('shut'))) await page.evaluate(() => vbSetOpen(false));
    await page.click('#prStart'); await wait(1500);
    const run = await page.evaluate(() => ({ shown: !$('#prRun').hidden, banner: getComputedStyle(document.querySelector('#paneRaga .banner')).display, btn: ['#prHear', '#prSkip', '#prStop'].map(s => { const r = $(s).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: r.height }; }), nav: document.querySelector('.nav').getBoundingClientRect().top, vh: innerHeight }));
    ok(run.shown && run.banner === 'none', T + 'in a round the banner is hidden', run);
    ok(run.btn.every(b => b.bottom <= run.nav + 1 && b.top >= 0 && b.h >= 48), T + 'Hear again, Skip and Stop are pinned above the tabs and are 48 px or more', run.btn);
    ok(await page.evaluate(() => $('#vbPrHost .vb').classList.contains('shut') || $('#vbPrHost').hidden), T + 'the board is a closed card in the round');
    await page.click('#prStop'); await wait(400);
    ok(await page.evaluate(() => !$('#prHome').hidden && !$('#prRun').hidden === false), T + 'Stop returns to the Sadhana page');
    ok(errs.length === 0, T + 'no page errors', errs);
    await ctx.close();
  }
  // Steady keeps the note name still while the voice shakes; Live follows every wobble
  const ctx = await browser.newContext({ ...devices['Pixel 7'] }); const page = await ctx.newPage();
  await page.addInitScript(() => { try { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); } catch (e) {} });
  await page.goto('http://localhost:8765/index.html'); await wait(1200);
  await page.evaluate(() => document.querySelector('.nav [data-tab="raga"]').click()); await page.click('#tuModeSeg button[data-mode="voice"]'); await wait(300);
  const count = async steady => page.evaluate(async steady => {
    tuPrefs().steady = steady; if(tuOn) tuStop(); tuRender();
    const c = new AudioContext(), o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), amp = c.createGain(), d = c.createMediaStreamDestination(), f = tuNoteHz('G3') / 2;
    o.type = 'sawtooth'; o.frequency.value = f; lfo.frequency.value = 5; lg.gain.value = f * (Math.pow(2, 1.0/12) - 1); amp.gain.value = 0.35;   // a gamaka: +-1 semitone, 5 times a second
    lfo.connect(lg); lg.connect(o.frequency); o.connect(amp); amp.connect(d); o.start(); lfo.start();
    await tuStart(d.stream); const seen = []; const t0 = performance.now();
    await new Promise(res => { const iv = setInterval(() => { if(tuState.state === 'note' || tuState.state === 'sliding') seen.push(tuCur); if(performance.now() - t0 > 5000){ clearInterval(iv); res(); } }, 25); });
    tuStop(); o.stop(); lfo.stop(); let changes = 0; for(let i = 1; i < seen.length; i++) if(seen[i] !== seen[i-1]) changes++;
    return { n: seen.length, changes };
  }, steady);
  const live = await count(false), steady = await count(true);
  console.log('gamaka test', JSON.stringify({ live, steady }));
  ok(live.n > 20 && steady.n > 20, 'the shaking voice is heard in both modes', { live, steady });
  ok(steady.changes < live.changes && steady.changes <= 3, 'Steady changes the note name far less often than Live while the voice shakes', { live, steady });
  await browser.close();
  console.log(fails ? 'FAILED ' + fails : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
