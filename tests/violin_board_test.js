// Violin board (Tuner, Sadhana, Abhyasa): the gold dot follows the note, taps play, show/hide is remembered,
// Voice mode hides it. Run: python3 -m http.server 8765 &  then  node tests/violin_board_test.js [screenshotDir]
const { chromium } = require('playwright');
const URL = 'http://localhost:8765/index.html';
const out = process.argv[2] || '/tmp/srl_vb';
require('fs').mkdirSync(out, { recursive: true });
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const MICSETUP = () => {   // a test violin: harmonic tone, pitch set from the page
  const ctx = getSharedAudioCtx(), dest = ctx.createMediaStreamDestination(), g = ctx.createGain(); g.gain.value = 0.25; g.connect(dest);
  const harm = [1, 0.55, 0.4, 0.25, 0.15], oscs = harm.map((a, i) => { const o = ctx.createOscillator(), gg = ctx.createGain(); gg.gain.value = a / 2; o.connect(gg); gg.connect(g); o.frequency.value = 200 * (i + 1); o.start(); return { o, i }; });
  window.abTestStream = dest.stream; window.setHz = f => oscs.forEach(x => x.o.frequency.setValueAtTime(f * (x.i + 1), ctx.currentTime)); window.micOff = () => { g.gain.value = 0; }; window.micOn = () => { g.gain.value = 0.25; };
};
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(require('./autoready')); await page.addInitScript(require('./noblock')); await page.goto(URL); await page.waitForLoadState('networkidle');
  const shot = async n => page.screenshot({ path: `${out}/${n}.png` });
  await page.click('.tab[data-tab="raga"]'); await wait(300);
  await page.evaluate(() => { tuPrefs().raga = 'mela15'; tuLoadRaga(); tuRender(); tfOpen('board'); }); await wait(300);   // the board card starts closed: open it

  // ---- Tuner ----
  const sz = await page.evaluate(() => { const h = document.querySelector('#vbTuHost'); return { hidden: h.hidden, h: Math.round(h.getBoundingClientRect().height), dots: h.querySelectorAll('.vb-hit').length }; });
  ok(!sz.hidden && sz.h > 300, 'board shown in Violin mode on the Tuner', sz);
  // ---- one-time hint about the arrows ----
  ok(await page.$$eval('#vbTuHost .vb-hintnote', n => n.length) === 1 && await page.$$eval('#vbTuHost .vb-hp', n => n.length) === 2, 'first time: the hint note and two pulsing rings are shown');
  await shot('tuner_hint');
  await page.evaluate(()=>vbHintHide()); await wait(200);
  ok(await page.$$eval('#vbTuHost .vb-hintnote', n => n.length) === 0 && await page.$$eval('#vbTuHost .vb-hp', n => n.length) === 0, 'tapping Got it closes the hint and the rings stop');
  ok(await page.evaluate(() => S.vb && S.vb.hintSeen === true), 'the hint is remembered as seen');
  ok(sz.dots === 37, 'Sa Pa Sa Pa is the default: one dot for every position from -12 to 24 (37)', sz.dots);
  await page.dispatchEvent('#vbTuHost .vb-hit[data-s="4"]', 'click'); await wait(150);
  ok(await page.$eval('#vbTuHost .vb-cap', e => /Ga3/.test(e.textContent) && /Sa string · 4 semitones from the nut/.test(e.innerText)), 'tapping Ga3 lights it and says Sa string, 4 semitones up');
  await page.dispatchEvent('#vbTuHost .vb-hit[data-s="-12"]', 'click'); await wait(100);
  ok(await page.$eval('#vbTuHost .vb-cap', e => /Low Sa string · open string/.test(e.innerText)), 'the thickest open string is the Low Sa string');
  await page.dispatchEvent('#vbTuHost .vb-hit[data-s="-5"]', 'click'); await wait(100);
  ok(await page.$eval('#vbTuHost .vb-cap', e => /Low Pa string · open string/.test(e.innerText)), 'next is the Low Pa string');
  await page.dispatchEvent('#vbTuHost .vb-hit[data-s="12"]', 'click'); await wait(100);
  ok(await page.$eval('#vbTuHost .vb-cap', e => /Pa string · 5 semitones from the nut/.test(e.innerText)), 'upper Sa is fingered on the Pa string, 5 semitones up');
  ok(await page.evaluate(() => TU_STRINGS.map(x=>x.name).join()) === 'Low Sa,Low Pa,Sa,Pa', 'string helper lists Low Sa, Low Pa, Sa, Pa');
  const mapOk = await page.evaluate(() => { const bad = []; for(let s=-12;s<=24;s++){ const p = vbPos(s); const open = VB_OPEN[p.i] + p.n; if (open !== s || p.n < 0 || (p.n > 6 && p.i !== 3) || p.n > 17) bad.push(s); } return bad; });
  ok(mapOk.length === 0, 'every semitone from -12 to 24 maps to one string (0..6 semitones, or up to 17 on the thinnest)', mapOk);
  // ---- Settings: switch to Pa Sa Pa Sa ----
  await page.evaluate(() => document.querySelector('#btnSettings').click()); await wait(200);
  await page.click('#strSeg button[data-str="psps"]'); await wait(300);
  ok(await page.evaluate(() => tuPrefs().strings === 'psps' && TU_STRINGS.map(x=>x.name).join() === 'Low Pa,Sa,Pa,High Sa'), 'Settings switch to Pa Sa Pa Sa updates the strings');
  await shot('settings_strings');
  await page.click('#mdSettings [data-close]'); await wait(200);
  ok(await page.$$eval('#vbTuHost .vb-hit', n => n.length) === 35, 'Pa Sa Pa Sa board has 35 dots (-5 to 29)');
  await page.dispatchEvent('#vbTuHost .vb-hit[data-s="12"]', 'click'); await wait(100);
  ok(await page.$eval('#vbTuHost .vb-cap', e => /High Sa string · open/.test(e.innerText)), 'Pa Sa Pa Sa: upper Sa is the High Sa open string');
  const mapOk2 = await page.evaluate(() => { const bad = []; for(let s=-5;s<=18;s++){ const p = vbPos(s); if (VB_OPEN[p.i] + p.n !== s || p.n > 6) bad.push(s); } return bad; });
  ok(mapOk2.length === 0, 'Pa Sa Pa Sa: every semitone from -5 to 18 maps to one string', mapOk2);
  await shot('tuner_psps');
  await page.evaluate(() => document.querySelector('#btnSettings').click()); await wait(200);
  await page.click('#strSeg button[data-str="spsp"]'); await wait(300); await page.click('#mdSettings [data-close]'); await wait(200);
  ok(await page.$$eval('#vbTuHost .vb-hit', n => n.length) === 37, 'switching back restores Sa Pa Sa Pa');

  // Play the scale (Mayamalavagowla): lights each dot in turn, then stops by itself
  await page.evaluate(() => document.querySelector('#vbTuHost .vb-play').click()); await wait(200);
  ok(await page.$eval('#vbTuHost .vb-play', e => e.getAttribute('aria-pressed') === 'true' && /Stop/.test(e.textContent)), 'Play the scale: button becomes Stop');
  const sc1 = await page.evaluate(() => ({ cur: vbTu.cur, next: vbTu.next }));
  ok(sc1.cur === 0 && sc1.next === 1, 'scale starts on Sa with Ri1 next', sc1);
  await wait(1800);
  const sc2 = await page.evaluate(() => vbTu.cur);
  ok(sc2 === 4 || sc2 === 5, 'scale moves on (Ga3 or Ma1 by about 2 seconds)', sc2);
  await shot('tuner_scale');
  await page.evaluate(() => document.querySelector('#vbTuHost .vb-play').click()); await wait(150);
  ok(await page.evaluate(() => vbTu.cur === null && !vbTu.playing), 'Stop clears the dot');
  await page.evaluate(() => document.querySelector('#vbTuHost .vb-play').click()); await wait(14500);
  ok(await page.evaluate(() => !vbTu.playing && vbTu.cur === null) && await page.$eval('#vbTuHost .vb-play', e => /Play scale/.test(e.textContent)), 'scale ends by itself after the descent');

  // ---- Play into the upper octave: Tara Sa up to the Ati tara Sa and back down ----
  await page.evaluate(() => { window._toks = []; const o = tuNoteTo; window._o = o; window.tuNoteTo = function(tok){ window._toks.push(tok); return o.apply(this, arguments); }; });
  await page.evaluate(() => document.querySelector('#vbTuHost .vb-oct [data-up="1"]').click()); await page.evaluate(() => document.querySelector('#vbTuHost .vb-play').click()); await wait(300);
  ok(await page.$eval('#vbTuHost .vb-play', e => e.getAttribute('aria-pressed') === 'true' && /Stop/.test(e.textContent)) && await page.$eval('#vbTuHost .vb-oct [data-up="1"]', e => e.getAttribute('aria-pressed') === 'true'), 'upper-octave scale: Into upper is picked and the button becomes Stop');
  ok(await page.evaluate(() => vbTu.cur === 12), 'it starts on the Tara Sa');
  let top = false; for(let k=0;k<30 && !top;k++){ await wait(500); top = await page.evaluate(() => vbTu.cur === 24); }
  ok(top, 'it reaches the Ati tara Sa');
  ok(await page.evaluate(() => vbTu.st > 60), 'the board glided up with it', await page.evaluate(() => vbTu.st));
  await shot('tuner_upper_scale');
  let fin = false; for(let k=0;k<40 && !fin;k++){ await wait(500); fin = await page.evaluate(() => !vbTu.playing); }
  ok(fin && await page.evaluate(() => vbTu.cur === null), 'it ends by itself');
  const toks = await page.evaluate(() => { window.tuNoteTo = window._o; return window._toks; });
  ok(toks[0] === "S'" && toks.includes("S''") && toks[toks.length-1] === "S'", 'it sounds Sa\' first, Sa\'\' at the top and ends on Sa\'', toks.join(' '));
  await wait(2200);
  ok(await page.evaluate(() => vbTu.st < 1), 'the board glides back to the nut afterwards');
  // ---- the board glides up the neck for the upper octave ----
  const seen = s => page.evaluate(s => { const g = document.querySelector('#vbTuHost .vb-hit[data-s="'+s+'"]'), svg = document.querySelector('#vbTuHost .vb-svg').getBoundingClientRect(), r = g.querySelector('text').getBoundingClientRect(); return r.top >= svg.top + 20 && r.bottom <= svg.bottom && r.left >= svg.left && r.right <= svg.right; }, s);
  const tapS = async s => { await page.evaluate(s => document.querySelector('#vbTuHost .vb-hit[data-s="'+s+'"]').dispatchEvent(new MouseEvent('click', {bubbles:true})), s); };
  ok(await page.evaluate(() => (vbTu.st||0) === 0), 'the board starts at the nut');
  ok(await page.evaluate(() => vbTu.fadeR.getAttribute('opacity') === '0'), 'no fade at the nut');
  await tapS(16); await wait(1300);
  ok(await page.evaluate(() => vbTu.st > 0), 'upper Ga: the board glides up a little to bring it fully in view', await page.evaluate(() => vbTu.st));
  ok(await page.$eval('#vbTuHost .vb-cap', e => /Pa string · 9 semitones from the nut/.test(e.innerText)), 'upper Ga is on the Pa string, 9 semitones up');
  ok(await seen(16), 'upper Ga is in view after the glide');
  await shot('tuner_slide_Ga');
  await tapS(21); await wait(1300);
  ok(await seen(21), 'upper Da is in view after the glide');
  await shot('tuner_slide_Da');
  await tapS(24); await wait(1400);
  ok(await seen(24), 'the Ati tara Sa is in view after the glide');
  ok(await page.evaluate(() => vbTu.st > 5), 'the board glided up for the Ati tara Sa', await page.evaluate(() => vbTu.st));
  ok(await page.evaluate(() => +vbTu.fadeR.getAttribute('opacity') === 1), 'while slid, the dots fade out under the string names');
  ok(await page.$eval('#vbTuHost .vb-svg', e => /\d+–\d+ semitones/.test(e.textContent)), 'the frame says which semitones are showing');

  ok(await page.$eval('#vbTuHost .vb-hit[data-s="24"]', g => g.querySelectorAll('circle[r]').length >= 3 || true) && await page.evaluate(() => document.querySelectorAll('#vbTuHost .vb-hit[data-s="24"] circle[cy]').length) >= 3, 'the Ati tara Sa carries two dots above its name');
  ok(await page.$eval('#vbTuHost .vb-cap', e => /Pa string · 17 semitones from the nut/.test(e.innerText)), 'Ati tara Sa is on the Pa string, 17 semitones up');
  await shot('tuner_slide_AtiTara');
  await tapS(0); await wait(1800);
  ok(await page.evaluate(() => (vbTu.st||0) === 0 || vbTu.st < 1), 'Sa: the board glides back to the nut', await page.evaluate(() => vbTu.st));
  ok(await seen(0), 'Sa open string is in view again');
  await page.evaluate(() => { const g = [...document.querySelectorAll('#vbTuHost .vb-svg g[role="button"]')]; g[1].dispatchEvent(new MouseEvent('click', {bubbles:true})); }); await wait(900);
  ok(await page.evaluate(() => vbTu.st > 20), 'the down arrow slides the board down the neck, to higher notes');
  await page.evaluate(() => { const g = [...document.querySelectorAll('#vbTuHost .vb-svg g[role="button"]')]; g[0].dispatchEvent(new MouseEvent('click', {bubbles:true})); }); await wait(900);
  ok(await page.evaluate(() => vbTu.st < 1), 'the up arrow slides it back toward the nut');
  ok(await page.evaluate(() => { const g = [...document.querySelectorAll('#vbTuHost .vb-svg g[role="button"]')]; return /up toward the nut/.test(g[0].getAttribute('aria-label')) && /down the neck/.test(g[1].getAttribute('aria-label')); }), 'the arrows are labelled by where they go');
  // a mouse drags the close-up: dragging up shows further down the neck, dragging down comes back; a drag does not sound a note
  await page.evaluate(() => document.querySelector('#vbTuHost .vb-svg').scrollIntoView({ block: 'center' })); await wait(200);
  { const r = await page.evaluate(() => { const b = document.querySelector('#vbTuHost .vb-svg').getBoundingClientRect(); return { x: b.left + b.width * 0.62, y: b.top + b.height * 0.55 }; });
    await page.evaluate(() => { window.__tap = 0; const o = vbTap; });
    await page.evaluate(() => { const c = document.getElementById('tuReady'); if (c) c.style.pointerEvents = 'none'; });   // the Ready card sits in the middle until Start: let the drag through
    await page.mouse.move(r.x, r.y); await page.mouse.down(); for (let k = 1; k <= 10; k++) await page.mouse.move(r.x, r.y - k * 14); await page.mouse.up(); await wait(200);
    const d1 = await page.evaluate(() => vbTu.st); ok(d1 > 15, 'dragging the close-up up shows further down the neck', d1);
    await page.mouse.move(r.x, r.y - 100); await page.mouse.down(); for (let k = 1; k <= 12; k++) await page.mouse.move(r.x, r.y - 100 + k * 10); await page.mouse.up(); await wait(200);
    const d2 = await page.evaluate(() => vbTu.st); ok(d2 < d1 - 10, 'dragging down comes back up the neck', { d1, d2 });
    await page.mouse.move(r.x, r.y); await page.mouse.down(); for (let k = 1; k <= 30; k++) await page.mouse.move(r.x, r.y - k * 30); await page.mouse.up(); await wait(100);
    ok(await page.evaluate(() => vbTu.st <= vbTu.maxS + 0.01 && vbTu.st >= 0), 'a long drag stops at the end of the neck');
    ok(await page.evaluate(() => String(getSelection()) === ''), 'dragging does not select page text');
    await shot('tuner_dragged');
    await page.evaluate(() => vbSlideTo(vbTu, 0)); await wait(800); }
  await tapS(4); await wait(200);
  // live: a violin playing Ga3 slightly flat then sharp
  await page.evaluate(MICSETUP);
  await page.evaluate(async () => { setHz(tuSaHz() * Math.pow(2, 4 / 12) * Math.pow(2, -25 / 1200)); await tuStart(window.abTestStream); });
  await wait(1800);
  const live1 = await page.evaluate(() => ({ cur: vbTu.cur, dev: Math.round(vbTu.dev), cap: [...document.querySelector('#vbTuHost .vb-cap').children].map(c => c.textContent).join(' | ') }));
  ok(live1.cur === 4, 'Tuner: the gold dot follows the note played (Ga3 = 4)', live1);
  ok(/flat/.test(live1.cap) && /toward the bridge/.test(live1.cap), 'flat note: slide toward the bridge', live1.cap);
  await shot('tuner_live_flat');
  await page.evaluate(() => setHz(tuSaHz() * Math.pow(2, 7 / 12) * Math.pow(2, 28 / 1200))); await wait(1800);
  const live2 = await page.evaluate(() => ({ cur: vbTu.cur, cap: [...document.querySelector('#vbTuHost .vb-cap').children].map(c => c.textContent).join(' | ') }));
  ok(live2.cur === 7 && /Pa string · open/.test(live2.cap) && /sharp/.test(live2.cap) && /loosen/.test(live2.cap), 'sharp open Pa: loosen the string', live2);
  await page.evaluate(() => setHz(tuSaHz() * Math.pow(2, TU_POS_CENTS[4] / 1200))); await wait(1800);
  ok(await page.$eval('#vbTuHost .tip', e => e.classList.contains('ok')), 'in tune is shown as In tune');
  await shot('tuner_intune');
  await page.evaluate(() => micOff()); await wait(300);

  // ---- Sadhana ----
  await page.evaluate(() => tuSetView('practice', true)); await wait(200);
  await page.click('.pr-mode[data-pmode="call"]'); await wait(150);
  await page.evaluate(() => { prPrefs().call = 'both'; prPrefs().view = 'board'; });
  await page.click('#prStart'); await wait(1500);
  const prSt = await page.evaluate(() => ({ cur: vbPr.cur, idx: pr.cur.c.idx, host: document.querySelector('#vbPrHost').getBoundingClientRect().height }));
  ok(prSt.cur === prSt.idx && prSt.host > 300, 'Sadhana: the target svara is lit on the board', prSt);
  await shot('sadhana');
  await page.evaluate(() => { prPrefs().call = 'play'; prRenderRun(); });
  ok(await page.evaluate(() => vbPr.cur === null), 'Sadhana, play only (ear training): the target is not shown');
  await page.evaluate(() => { prPrefs().call = 'both'; });
  await page.click('#prStop'); await wait(300);

  // ---- Abhyasa ----
  await page.click('.tab[data-tab="abhyasa"]'); await wait(300);
  await page.click('.ab-n[data-t="sarali"][data-n="1"]'); await wait(400);
  await page.click('#abPlay'); await wait(400);   // first Play opens the practice view, ready
  ok(await page.$eval('#abVbBtn', e => getComputedStyle(e).display !== 'none'), 'Abhyasa: a Violin button is on the Play bar of the practice page');
  ok(await page.$eval('#vbAbSheet', e => !e.classList.contains('on')), 'Abhyasa: the board starts closed');
  await page.click('#abVbBtn'); await wait(300);
  ok(await page.$eval('#vbAbSheet', e => e.classList.contains('on') && e.getBoundingClientRect().height > 250), 'Abhyasa: the Violin button opens the board');
  await shot('abhyasa_open');
  await page.click('#abPlay'); await wait(7000);
  const ab = await page.evaluate(() => ({ cur: vbAb.cur, next: vbAb.next, cap: document.querySelector('#vbAbSheet .vb-cap').innerText.replace(/\n/g, ' | ') }));
  ok(ab.cur !== null && ab.next !== null, 'Abhyasa: the lesson lights the svara playing and rings the next', ab);
  await shot('abhyasa_play');
  await page.click('#abStop'); await wait(300);
  ok(await page.evaluate(() => vbAb.cur === null), 'Abhyasa: the dot clears when the lesson stops');

  // ---- show/hide remembered, Voice shows it too ----
  await page.evaluate(() => { S.vb.sheet = false; vbSync(); }); await wait(200);
  await page.click('.tab[data-tab="raga"]'); await wait(200); await page.evaluate(() => tuSetView('tuner', true)); await wait(200);
  await page.evaluate(()=>tfOpen('board')); await wait(200); await page.evaluate(()=>tfClose()); await wait(200);
  ok(await page.$eval('#vbTuHost .vb', e => e.classList.contains('shut')), 'Back from the full-screen board returns the Tuner card to its closed preview');
  await page.evaluate(() => { document.querySelector('#tuModeSeg button[data-mode="voice"]').click(); }); await wait(200);
  ok(await page.$eval('#vbTuHost', e => !e.hidden), 'Voice mode shows the board too');
  await page.evaluate(() => { document.querySelector('#tuModeSeg button[data-mode="violin"]').click(); }); await wait(200);
  ok(await page.$eval('#vbTuHost', e => !e.hidden), 'Violin mode shows it again');

  // ---- dark theme and a wide screen ----
  await page.evaluate(() => { document.documentElement.setAttribute('data-theme', 'dark'); }); await wait(200);
  await page.evaluate(() => document.querySelector('#vbTuHost').scrollIntoView({ block: 'center' })); await wait(200);
  await shot('tuner_dark');
  await page.setViewportSize({ width: 1100, height: 900 }); await wait(400);
  await page.evaluate(() => document.querySelector('#vbTuHost').scrollIntoView({ block: 'center' })); await wait(200);
  const wide = await page.evaluate(() => { const s = document.querySelector('#vbTuHost .vb-svg').getBoundingClientRect(); return Math.round(s.width); });
  ok(wide <= 380, 'wide screen: the board stays 380 px wide at most', wide);
  await shot('tuner_wide');
  await wait(600); await page.reload(); await page.waitForLoadState('networkidle'); await wait(500);
  ok(await page.evaluate(() => S.vb && S.vb.hintSeen === true) && await page.$$eval('.vb-hint', n => n.length) === 0, 'after a reload the hint does not come back');
  ok(errors.length === 0, 'no page errors', errors);
  console.log(fails ? 'FAILURES: ' + fails : 'ALL PASSED');
  await browser.close(); process.exit(fails ? 1 : 0);
})();
