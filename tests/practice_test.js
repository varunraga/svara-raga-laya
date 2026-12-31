// Practice (Raga tab): the Tuner | Practice switch, the shared checker, Svara call, Scale walk and Hold a note.
// A scripted "student" answers through the tuner's real listening path (test microphone in the page).
// Run: python3 -m http.server 8765 &  then  node tests/practice_test.js [screenshotDir]
const { chromium, devices } = require('playwright');
const SETUP = require('./testmic');
const until = require('./until');
const URL = 'http://localhost:8765/index.html';
const out = process.argv[2] || '/tmp/srl_practice';
require('fs').mkdirSync(out, { recursive: true });
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));

async function run(name, ctxOpts, shots) {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(require('./autoready')); await page.goto(URL); await page.waitForLoadState('networkidle');
  await page.click('.tab[data-tab="raga"]'); await wait(200);
  const P = () => page.evaluate(() => pr && pr.cur ? { phase: pr.phase, i: pr.i, tries: pr.cur.tries, idx: pr.cur.c.idx, tok: pr.cur.c.tok, oct: pr.cur.c.oct, results: pr.results.length } : { phase: pr ? pr.phase : null });
  const targetCents = () => page.evaluate(() => pr.cur.c.oct * 1200 + TU_POS_CENTS[TU_TOKEN_POS[pr.cur.c.tok]]);
  const quiet = async () => { await page.evaluate(() => T.off()); await wait(350); };
  const chip = async (id, v) => { await page.click(`.pr-chipset[data-chipfor="${id}"] .pr-ch[data-v="${v}"]`); await wait(60); };
  const pickMode = async (m) => { if (await page.isVisible('#prBack')) { await page.click('#prBack'); await wait(80); } await page.click(`.pr-mode[data-pmode="${m}"]`); await wait(120); };
  const afterCall = () => until(page, () => performance.now() > tuToneUntil + 50, 8000);
  const play = (cents) => page.evaluate(([c]) => T.tone(T.at(c)), [cents]);
  const nextCall = async (i) => { await until(page, ([i]) => pr && pr.phase === 'ask' && pr.i === i, 9000, [i]); await afterCall(); };

  // ----- switch and home -----
  ok(await page.isVisible('#tuViewSeg') && await page.isVisible('#tuView') && !(await page.isVisible('#prView')), name + ': Tuner | Practice switch shows, Tuner first');
  await page.click('#tuViewSeg button[data-view="practice"]'); await wait(150);
  ok(await page.isVisible('#prHome') && !(await page.isVisible('#tuView')), name + ': Practice shows its home');
  const pick = await page.evaluate(() => ({ cards: $$('.pr-mode').filter(c => c.getBoundingClientRect().height >= 90).map(c => c.dataset.pmode), icons: $$('#prPick .pr-mode .pr-ic svg, #prPick .pr-mode .pr-ic .ic-mk').length, settings: $('#prSetup').getBoundingClientRect().height, tp: $('#tuTp').getBoundingClientRect().height, start: $('#prStart').getBoundingClientRect().height, cur: $('.pr-mode[aria-current="true"]').dataset.pmode }));
  ok(pick.cards.join() === 'call,sing,walk,hold,name,tune,dict' && pick.icons === 7 && pick.settings === 0 && pick.tp === 0 && pick.start === 0 && pick.cur === 'call', name + ': Practice first shows only the seven types, as big cards with icons (no settings, no Tanpura, no Start yet)', pick);
  if (shots) await page.screenshot({ path: `${out}/${name}_pick.png` });
  await pickMode('call');
  const setup = await page.evaluate(() => ({ title: $('#prHeadTitle').textContent, ic: !!$('#prHeadIc svg, #prHeadIc .ic-mk'), tpH: $('#tuTp').getBoundingClientRect().height, cards: $('#prPick').getBoundingClientRect().height, chips: $$('.pr-chipset[data-chipfor="prCall"] .pr-ch').map(b => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')) }));
  ok(setup.title === 'Svara call' && setup.ic && setup.tpH === 0 && setup.cards === 0, name + ': tapping Svara call opens its own page: header with icon, its settings, then Start (no Tanpura card)', setup);
  ok(setup.chips.join('|') === 'Show and play*|Show only|Play only (ear training)', name + ': settings are tap chips, the chosen one marked', setup.chips);
  ok(await page.evaluate(() => $('#prCall').value === 'both' && prPrefs().oct === 'm' && $('#prOct [aria-pressed="true"]').textContent === '✓ Middle' && $('#prRound').value === '10' && !$('#prAnyOct').checked), name + ': defaults: Show and play, middle octave, 10 svaras, any octave off');
  ok(await page.evaluate(() => $('#prNotes').disabled && $('#prNotes').value === 'all' && /12 svaras can be called/.test($('#prNoteLine').textContent)), name + ': with no raga chosen, all 12 notes are used');
  const small = await page.evaluate(() => ['#tuViewSeg button', '.pr-chipset[data-chipfor="prCall"] .pr-ch', '#prOct .pr-ch', '.pr-chipset[data-chipfor="prRound"] .pr-ch', '#prStart', '#prBack', '#prAnyOctRow'].map(s => [s, Math.round($(s).getBoundingClientRect().height)]).filter(x => x[1] < 40));
  ok(small.length === 0, name + ': practice controls are touch size', small);
  await page.evaluate(() => { tuPrefs().raga = 'janya-mohanam'; tuLoadRaga(); tuRender(); prRenderHome(); });
  ok(await page.evaluate(() => !$('#prNotes').disabled && $('#prNotes').value === 'raga' && /5 svaras can be called from Mohanam/.test($('#prNoteLine').textContent)), name + ': with Mohanam, the 5 notes of Mohanam are called');
  await page.click('#prOct [data-o="u"]'); await wait(60);
  ok(await page.evaluate(() => /9 svaras can be called/.test($('#prNoteLine').textContent)), name + ': middle and upper octaves give 9 (upper Pa is the top, so upper Da2 is left out)');
  await page.click('#prOct [data-o="u"]'); await wait(60);
  await page.click('.pr-chipset[data-chipfor="prRound"] [data-step="1"]'); await wait(60);
  ok(await page.evaluate(() => $('#prRound').value === '15' && prPrefs().round === 15 && /15 svaras/.test($('.pr-chipset[data-chipfor="prRound"] b').textContent)), name + ': Round + goes to 15 svaras');
  await page.click('.pr-chipset[data-chipfor="prRound"] [data-step="-1"]'); await wait(60);
  await page.click('.pr-chipset[data-chipfor="prRound"] [data-step="-1"]'); await wait(60);
  ok(await page.evaluate(() => $('#prRound').value === '5' && $('.pr-chipset[data-chipfor="prRound"] [data-step="-1"]').disabled), name + ': and − goes down to 5 (the smallest, so − is off)');
  await page.click('.pr-chipset[data-chipfor="prRound"] [data-step="1"]'); await wait(60);
  if (shots) await page.screenshot({ path: `${out}/${name}_home.png`, fullPage: true });

  // ----- start a round (test microphone) -----
  await page.evaluate(SETUP); await wait(300);
  await page.click('#prStart'); await wait(100);
  let p = await P();
  ok(p.phase === 'ask' && p.i === 0 && await page.isVisible('#prRun') && await page.evaluate(() => $('#prProg').textContent === '1 of 10'), name + ': Start practice calls the first svara (1 of 10)', p);
  ok(await page.evaluate(() => $('#prLine').getBoundingClientRect().height === 0 && $('#prTrace').getBoundingClientRect().height === 0), name + ': Svara call shows no walk line and no pitch-line space');
  ok(await page.evaluate(() => tuToneUntil > performance.now() && ['S', 'R2', 'G3', 'P', 'D2'].includes(pr.cur.c.tok) && $('#prBig').textContent === TU_SHORT[pr.cur.c.tok]), name + ': Show and play: the name shows and the flute plays it; only Mohanam notes are called');
  ok(await page.evaluate(() => { const o = getComputedStyle($('.pr-orb')); return o.borderTopColor === 'rgb(255, 176, 32)' && o.backgroundColor !== o.borderTopColor; }), name + ': while asking, the svara sits in a soft marigold circle');
  // answering while the app's own note plays does not count
  await play(await targetCents()); await wait(500);
  ok((await P()).phase === 'ask', name + ': the app\'s own flute note never counts as an answer');
  await afterCall(); await quiet();
  // right
  await play((await targetCents()) + 4); await wait(1600);
  p = await P();
  ok(p.phase === 'right' && await page.evaluate(() => /^\+[345] cents$/.test($('#prMsg').textContent) && $('#prCard').classList.contains('right')), name + ': a right, steady answer shows Right and about +4 cents', [p.phase, await page.evaluate(() => $('#prMsg').textContent)]);
  if (shots) await page.screenshot({ path: `${out}/${name}_right.png` });
  const look = await page.evaluate(() => { const o = getComputedStyle($('.pr-orb')), ok = getComputedStyle(document.documentElement).getPropertyValue('--tuOk').trim(); return { orbBg: o.backgroundColor, ok, anim: getComputedStyle($('#prCard')).animationName, icon: !!$('#prRunIc svg, #prRunIc .ic-mk'), orbW: Math.round($('.pr-orb').getBoundingClientRect().width), bigIn: $('.pr-orb').contains($('#prBig')) }; });
  const hex = h => { const n = parseInt(h.replace('#', ''), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`; };
  ok(look.orbBg === hex(look.ok) && look.anim === 'prFlash' && look.icon && look.orbW >= 130 && look.bigIn, name + ': the svara sits in a circle that turns green, the card flashes green, the run shows the type icon', look);
  // the held note can't answer the next call
  await nextCall(1); await wait(1200);
  p = await P();
  ok(p.phase === 'ask' && p.results === 1, name + ': a note still held from the last answer does not answer the next call', p);
  await quiet();
  // a slide passing through does not answer; a steady note does
  await afterCall();
  const tc = await targetCents();
  await page.evaluate(([c]) => T.glide(T.at(c - 300), T.at(c + 300), 0.5), [tc]); await wait(450);
  ok((await P()).phase === 'ask', name + ': a slide passing through the svara does not answer');
  await quiet(); await play(tc); await wait(1600);
  ok((await P()).phase === 'right', name + ': then the steady note does');
  await quiet();
  // wrong: one step off, held wrong note counts once, three tries then it moves on
  await nextCall(2);
  const pool = await page.evaluate(() => pr.pool.map(c => c.idx));
  const c2 = await targetCents(), idx2 = (await P()).idx;
  const wrongIdx = pool.find(x => x !== idx2 && Math.abs(x - idx2) <= 3) ?? pool.find(x => x !== idx2);
  const wrongCents = await page.evaluate(([w]) => Math.floor(w / 12) * 1200 + TU_POS_CENTS[((w % 12) + 12) % 12], [wrongIdx]);
  await play(wrongCents); await wait(1600);
  p = await P();
  const msg = await page.evaluate(() => $('#prMsg').textContent);
  ok(p.phase === 'wrong' && p.tries === 1 && /^You played .+, which is (higher|lower)\. Try again\.$/.test(msg) && await page.evaluate(() => $('#prTries').textContent === 'Try 2 of 3'), name + ': a wrong svara says what was played, how far off, and Try again', [p, msg]);
  if (shots) await page.screenshot({ path: `${out}/${name}_wrong.png` });
  await wait(1200);
  ok((await P()).tries === 1, name + ': holding the same wrong note does not use up another try');
  await quiet(); await play(wrongCents); await wait(1600);
  await quiet(); await play(wrongCents); await wait(1600);
  p = await P();
  ok(p.phase === 'missed' && await page.evaluate(() => /Three tries used/.test($('#prMsg').textContent) && $('#prBig').textContent === TU_SHORT[pr.cur.c.tok]), name + ': after 3 wrong tries it shows the svara, plays it, and moves on', p);
  if (shots) await page.screenshot({ path: `${out}/${name}_missed.png` });
  await quiet();
  // octave: wrong octave says so; with Any octave counts it is right
  await nextCall(3); await wait(350);   // a moment of quiet first: straight after the app's own note, the same svara is taken for the app's
  await play((await targetCents()) + 1200); await wait(1600);
  ok((await P()).phase === 'wrong' && /an octave higher/.test(await page.evaluate(() => $('#prMsg').textContent)), name + ': the right svara an octave up says "an octave higher"');
  await quiet();
  await page.evaluate(() => { prPrefs().anyOct = true; });
  await play((await targetCents()) + 1200); await wait(1600);
  ok((await P()).phase === 'right', name + ': with Any octave counts on, the other octave is right');
  await page.evaluate(() => { prPrefs().anyOct = false; });
  await quiet();
  // skip
  await nextCall(4);
  await page.click('#prSkip'); await wait(150);
  ok((await P()).phase === 'missed' && await page.evaluate(() => /^Skipped/.test($('#prAsk').textContent)), name + ': Skip shows the svara and moves on');
  // finish the round with right answers
  for (let i = 5; i < 10; i++) { await nextCall(i); await play(await targetCents()); await until(page, () => pr.phase === 'right' || pr.phase === 'done', 4000); await quiet(); }
  await until(page, () => !$('#prSum').hidden, 5000);
  const sum = await page.evaluate(() => ({ hd: $('#prSumBig').textContent + ' ' + $('#prSumHd').textContent, sub: $('#prSumCtx').textContent, chips: $$('#prRows .rs-row').map(e => e.textContent), weak: $('#prTip').textContent }));
  ok(/^7 \/ 10 svaras found first time$/.test(sum.hd), name + ': summary: 7 of 10 right first time', sum.hd);
  ok(/1 missed/.test(sum.sub) && /1 skipped/.test(sum.sub) && !/cent/.test(sum.sub), name + ': summary: 1 missed (3 tries used) and 1 skipped, no cents', sum.sub);
  ok(sum.chips.length >= 2 && /Missed|Skipped/.test(sum.chips.join(' ')) && /^Work on /.test(sum.weak), name + ': a row per svara, with the missed ones marked, and one tip', sum);
  if (shots) await page.screenshot({ path: `${out}/${name}_summary.png`, fullPage: true });
  // practise weak svaras: a short round of only those
  await page.click('#prWeakBtn'); await wait(150);
  ok(await page.evaluate(() => pr && pr.list && pr.list.length === 10 && pr.n === 10 && pr.list.every(c => pr.list[0] && c) && $('#prProg').textContent === '1 of 10'), name + ': Practise weak svaras starts a round of 10 with only the weak svaras');
  const weakOnly = await page.evaluate(() => { const w = new Set(pr.list.map(c => c.idx)); return w.size <= 3; });
  ok(weakOnly, name + ': it uses at most the 3 weakest');
  // stop mid-round with nothing answered goes home
  await page.click('#prStop'); await wait(150);
  ok(await page.isVisible('#prHome') && await page.evaluate(() => pr === null), name + ': Stop before any answer goes back to the practice home');
  // Play only hides the name until answered
  await chip('prCall', 'play');
  await page.click('#prStart'); await wait(150);
  ok(await page.evaluate(() => $('#prBig').textContent === '?' && $('#prFull').textContent === '' && tuToneUntil > performance.now()), name + ': Play only: the flute plays and the name is hidden');
  await afterCall(); await wait(350); await play(await targetCents()); await wait(1600);
  ok(await page.evaluate(() => pr.phase === 'right' && $('#prBig').textContent === TU_SHORT[pr.cur.c.tok]), name + ': the name is shown once answered');
  await quiet();
  // Show only: no sound
  await page.click('#prStop'); await wait(150);
  ok(await page.isVisible('#prSum'), name + ': Stop after answering shows the summary so far');
  await page.click('#prDone');
  await chip('prCall', 'show');
  await page.evaluate(() => { tuToneUntil = 0; });
  await page.click('#prStart'); await wait(200);
  ok(await page.evaluate(() => tuToneUntil === 0 && $('#prBig').textContent === TU_SHORT[pr.cur.c.tok]), name + ': Show only: the name shows and nothing plays');
  if (shots) await page.screenshot({ path: `${out}/${name}_ask.png` });
  // leaving the tab stops the round
  await page.evaluate(() => document.querySelector('.tab[data-tab="laya"]').click()); await wait(200);
  ok(await page.evaluate(() => pr === null && !tuOn), name + ': leaving the Raga tab stops the round and the microphone');
  // remembered
  await page.evaluate(() => persistNow && persist());
  await page.reload(); await page.waitForLoadState('networkidle'); await page.click('.tab[data-tab="raga"]'); await wait(200);
  ok(await page.evaluate(() => !$('#prView').hidden && $('#prCall').value === 'show' && $('#tuViewSeg button[data-view="practice"]').getAttribute('aria-pressed') === 'true'), name + ': Practice and its settings are remembered');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ': no sideways overflow');
  ok(errors.length === 0, name + ': no page errors', errors);
  await browser.close();
}

async function runWalkHold(name, ctxOpts, shots) {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const darkShot = async (p) => { await page.evaluate(() => document.documentElement.setAttribute('data-theme','dark')); await page.screenshot({ path: p }); await page.evaluate(() => document.documentElement.setAttribute('data-theme','light')); };
  await page.goto(URL); await page.waitForLoadState('networkidle');
  await page.click('.tab[data-tab="raga"]'); await wait(200);
  await page.click('#tuViewSeg button[data-view="practice"]'); await wait(150);
  const cents = c => page.evaluate(([c]) => c.oct * 1200 + TU_POS_CENTS[TU_TOKEN_POS[c.tok]], [c]);
  const play = (c, amp) => page.evaluate(([c, a]) => T.tone(T.at(c), a), [c, amp || 0.25]);
  const quiet = async () => { await page.evaluate(() => T.off()); await wait(350); };
  const chip = async (id, v) => { await page.click(`.pr-chipset[data-chipfor="${id}"] .pr-ch[data-v="${v}"]`); await wait(60); };
  const pickMode = async (m) => { if (await page.isVisible('#prBack')) { await page.click('#prBack'); await wait(80); } await page.click(`.pr-mode[data-pmode="${m}"]`); await wait(120); };
  const rows = () => page.evaluate(() => $$('#prHome .pr-row').filter(r => r.getBoundingClientRect().height > 0).map(r => r.querySelector('span').firstChild.textContent));   // what is really on screen

  // ----- Scale walk: home -----
  await pickMode('walk');
  ok(await page.evaluate(() => $('.pr-mode[data-pmode="walk"]').getAttribute('aria-current') === 'true' && $('#prHeadTitle').textContent === 'Scale walk' && prPrefs().mode === 'walk'), name + ': Scale walk can be chosen');
  ok(JSON.stringify(await rows()) === JSON.stringify(['How each note is given','Direction','Pattern','Any octave counts']), name + ': Scale walk shows only its own settings', await rows());
  ok(await page.evaluate(() => /Choose a raga first/.test($('#prNoteLine').textContent)), name + ': with no raga it asks for one');
  await page.click('#prStart'); await wait(250);
  ok(await page.evaluate(() => $('#mdRaga').classList.contains('show') && pr === null), name + ': Start with no raga opens the raga list');
  await page.evaluate(() => closeModal('mdRaga'));
  await page.evaluate(() => { tuPrefs().raga = 'janya-begada'; tuLoadRaga(); tuRender(); });
  const line = await page.evaluate(() => $('#prNoteLine').textContent);
  ok(line === '16 notes in Begada: S G3 R2 G3 M1 P D2 P Ṡ N3 D2 P M1 G3 R2 S'.replace('Ṡ', 'Ṡa').replace(/\bṠa\b/, 'Ṡa') || /^16 notes in Begada: Sa Ga3 Ri2 Ga3 Ma1 Pa Da2 Pa Ṡa Ni3 Da2 Pa Ma1 Ga3 Ri2 Sa$/.test(line), name + ': Begada\'s walk: its zig-zag up, down from upper Sa (asked once), 16 notes', line);
  if (shots) await page.screenshot({ path: `${out}/${name}_walk_home.png`, fullPage: true });

  // ----- Scale walk: run (Show only, so the test doesn't wait for the flute) -----
  await chip('prCall', 'show');
  await page.evaluate(SETUP); await wait(300);
  await page.click('#prStart'); await wait(700); await page.click('#prRdyGo').catch(() => {}); await wait(900);
  ok(await page.evaluate(() => $('#prTrace').getBoundingClientRect().height === 0), name + ': no empty pitch line space in the walk card');
  ok(await page.evaluate(() => pr && pr.kind === 'walk' && pr.n === 16 && !$('#prLine').hidden && $$('#prLine .pr-step').length === 16 && $('#prLine .pr-step').classList.contains('now') && $('#prProg').textContent === '1 of 16' && $('#prAsk').textContent === 'Going up'), name + ': the walk shows the whole line, the first note marked, "Going up · note 1 of 16"');
  const seq = await page.evaluate(() => pr.list.map(c => ({ tok: c.tok, oct: c.oct, idx: c.idx })));
  for (let i = 0; i < 16; i++) {
    await page.waitForFunction(([i]) => pr.i === i && pr.phase === 'ask', [i], { timeout: 4000 });
    const want = await cents(seq[i]);
    if (i === 1) {   // a wrong note at Ga3 (the first zig): Ma1
      await play(want + 112); await page.waitForFunction(() => pr.phase === 'wrong', null, { timeout: 4000 });
      const m = await page.evaluate(() => $('#prMsg').textContent);
      ok(m === 'You played Ma1, which is higher. Go down to Ga3.', name + ': a wrong note says what was played and which way to go', m);
      if (shots) await page.screenshot({ path: `${out}/${name}_walk_wrong.png` });
    }
    if (i === 9) ok(await page.evaluate(() => $('#prProg').textContent === '10 of 16' && $('#prAsk').textContent === 'Coming down' && pr.cur.c.tok === 'N3'), name + ': after upper Sa it turns to coming down (upper Sa not asked twice)');
    if (i > 0 && seq[i].idx === seq[i - 1].idx) await quiet();   // the same note twice in a row needs a fresh stroke
    await play(want + (i % 3) - 1);
    await page.waitForFunction(([i]) => pr.phase === 'done' || (pr.results.length > i), [i], { timeout: 5000 });
    if (i === 4 && shots) { await wait(100); await page.screenshot({ path: `${out}/${name}_walk_run.png` }); await darkShot(`${out}/${name}_walk_run_dark.png`); }
  }
  await page.waitForFunction(() => !$('#prSum').hidden, null, { timeout: 5000 });
  const sum = await page.evaluate(() => ({ hd: $('#prSumBig').textContent + ' ' + $('#prSumHd').textContent, chips: ($('#prAll').click(), $$('#prRows .rs-row b').map(e => e.textContent)), weakHidden: $('#prWeakBtn').hidden }));
  ok(sum.hd === '15 / 16 svaras found first time', name + ': walk summary: 15 of 16 right first time (one note needed a second try)', sum.hd);
  ok(await page.evaluate(() => $('#prWeakBtn').getBoundingClientRect().height === 0), name + ': the walk summary has no empty graph space and no weak-svaras button');
  ok(sum.chips.length === 16 && sum.chips.join(' ') === 'Sa Ga3 Ri2 Ga3 Ma1 Pa Da2 Pa Ṡa Ni3 Da2 Pa Ma1 Ga3 Ri2 Sa' && sum.weakHidden, name + ': the summary shows the walk in its own order, note by note', sum);
  if (shots) await page.screenshot({ path: `${out}/${name}_walk_summary.png`, fullPage: true });
  await quiet();
  await page.click('#prDone');
  // a student playing straight through at a steady pace (0.8 s a note) without waiting for the app
  await page.click('#prStart'); await page.click('#prRdyGo').catch(() => {}); await wait(150);
  for (let i = 0; i < 16; i++) { if (i > 0 && seq[i].idx === seq[i - 1].idx) { await page.evaluate(() => T.off()); await wait(250); } await play(await cents(seq[i])); await wait(1300); }
  await page.waitForFunction(() => !$('#prSum').hidden, null, { timeout: 5000 }).catch(() => {});
  const pace = await page.evaluate(() => $('#prSumBig').textContent);
  ok(pace === '16 / 16', name + ': played straight through at 0.8 s a note, without waiting, every note counts', pace);
  await quiet(); await page.click('#prDone');
  await chip('prDir', 'up');
  ok(await page.evaluate(() => /^9 notes in Begada/.test($('#prNoteLine').textContent)), name + ': Going up only is the 9 notes of the arohanam');
  await chip('prDir', 'down');
  ok(await page.evaluate(() => /^8 notes in Begada: Ṡa Ni3/.test($('#prNoteLine').textContent)), name + ': Coming down only starts from upper Sa');
  await chip('prDir', 'both');
  // Show and play gives each note first
  await chip('prCall', 'both'); await page.evaluate(() => { tuToneUntil = 0; });
  await page.click('#prStart'); await page.click('#prRdyGo').catch(() => {}); await wait(150);
  ok(await page.evaluate(() => tuToneUntil > performance.now()), name + ': with Show and play, each note of the walk is played first');
  await page.click('#prStop'); await wait(150);
  ok(await page.isVisible('#prHome'), name + ': Stop before any answer goes back home');

  // ----- Hold a note -----
  await page.evaluate(() => { tuPrefs().raga = 'janya-mohanam'; tuLoadRaga(); tuRender(); });
  await pickMode('hold');
  ok(JSON.stringify(await rows()) === JSON.stringify(['How the svara is given', 'What to hold', 'How many svaras', 'Hold for', 'Octaves', 'Any octave counts']), name + ': Hold a note shows only its own settings', await rows());
  ok(await page.evaluate(() => $$('#prHoldPick .pr-ch').map(o => o.dataset.t).join(' ') === 'all S R2 G3 P D2' && $('#prHoldPick [data-t="all"]').getAttribute('aria-pressed') === 'true' && $('#prHoldN').value === '7' && $('#prHoldLen').value === '8'), name + ': All svaras and the svaras of Mohanam; All svaras, 7 of them and 8 seconds to start with');
  await page.click('#prHoldPick [data-t="P"]'); await wait(60); ok(await page.evaluate(() => $('#prHoldN').value === '1' && /timer starts when you settle/.test($('#prNoteLine').textContent)), name + ': tapping Pa: just Pa, once, without a countdown');
  await chip('prHoldLen', '5'); await chip('prCall', 'show');
  const holdRound = async (fn) => {
    await quiet(); await page.click('#prStart'); await wait(150);
    await fn();
    await page.waitForFunction(() => !$('#prSum').hidden, null, { timeout: 12000 });
    const r = await page.evaluate(() => ({ hd: $('#prSumBig').textContent + ' ' + $('#prSumHd').textContent + ', ' + $('#prSumCtx').textContent, sub: $('#prRows .rs-more').innerText, tip: $('#prTip').textContent, path: $('#prRows .pr-trace .ln').getAttribute('d').length, graphH: $('#prRows .pr-trace').getBoundingClientRect().height }));
    await quiet(); await page.click('#prDone'); return r;
  };
  const pa = 702;
  // steady
  let r = await holdRound(async () => {
    ok(await page.evaluate(() => $('#prAsk').textContent === 'Hold this' && $('#prBig').textContent === 'Pa' && /timer starts/.test($('#prMsg').textContent) && $('#prSkip').getBoundingClientRect().height === 0 && $('#prLine').getBoundingClientRect().height === 0), name + ': Hold shows the svara and waits for you to settle (no walk line, no Skip on screen)');
    await play(386); await wait(700);
    ok(await page.evaluate(() => $('#prYou').textContent === 'You: Ga3. Find Pa.' && pr.phase === 'wait'), name + ': a different svara does not start the timer, and says so');
    await play(pa); await wait(2200);
    ok(await page.evaluate(() => pr.phase === 'hold' && /^\d\.\d s of 5 · in tune \d+%$/.test($('#prMsg').textContent) && $('#prTrace').getBoundingClientRect().height > 50), name + ': settling on Pa starts the timer, and the live pitch line is on screen');
    if (shots) { await page.screenshot({ path: `${out}/${name}_hold_run.png` }); await darkShot(`${out}/${name}_hold_run_dark.png`); }
  });
  const pct = x => +((x.hd.match(/^(\d+)%/) || [])[1]);
  const wob = x => /No wobble/.test(x.sub) ? 0 : +((x.sub.match(/Wobble: about (\d+)/) || [])[1]);
  const avg = x => { if (/Exactly on pitch/.test(x.sub)) return 0; const m = x.sub.match(/(\d+) cents? (flat|sharp) on average/) || []; return m[2] === 'flat' ? -m[1] : +m[1]; };
  ok(/of the time Pa was in tune, .*held for 5 seconds$/.test(r.hd) && pct(r) >= 95 && wob(r) <= 1 && Math.abs(avg(r)) <= 1 && /Steady and in tune/.test(r.tip) && r.path > 50 && r.graphH > 50, name + ': a steady Pa: in tune ' + pct(r) + '%, wobble ±' + wob(r) + ', "Steady and in tune", pitch line graph on screen', r);
  if (shots) { await quiet(); await page.click('#prStart'); await play(pa); await page.waitForFunction(() => !$('#prSum').hidden, null, { timeout: 12000 }); await page.screenshot({ path: `${out}/${name}_hold_summary.png`, fullPage: true }); await darkShot(`${out}/${name}_hold_summary_dark.png`); await quiet(); await page.click('#prDone'); }
  // wavering (±12 cents, 5 per second)
  r = await holdRound(async () => { await page.evaluate(([c]) => T.vibrato(T.at(c), 12, 5), [pa]); });
  await page.evaluate(() => { T.lfoG.gain.value = 0; });
  ok(pct(r) < 70 && wob(r) >= 9 && wob(r) <= 13 && /shook/.test(r.tip), name + ': a wavering Pa (±12 cents): in tune ' + pct(r) + '%, wobble ±' + wob(r) + ' (close to the real ±12), "The note shook"', r);
  // flat by 10
  r = await holdRound(async () => { await play(pa - 10); });
  ok(avg(r) >= -11 && avg(r) <= -9 && pct(r) === 0 && /a little flat/.test(r.tip), name + ': a Pa held 10 cents flat: average ' + avg(r) + ', in tune 0%, "a little flat"', r);
  // leaving the svara for part of the time
  r = await holdRound(async () => { await play(pa); await wait(2000); await page.evaluate(() => T.off()); await wait(1400); await play(pa); });
  ok(/broke off or left the svara once/.test(r.tip) && pct(r) < 85, name + ': stopping for part of the hold counts as not in tune, and says so', r);
  // stop during the hold goes home
  await page.click('#prStart'); await page.click('#prRdyGo'); await play(pa); await wait(1200); await page.click('#prStop'); await wait(150);
  ok(await page.isVisible('#prHome') && await page.evaluate(() => pr === null), name + ': Stop during a hold goes back home');
  await quiet();
  // remembered
  await page.evaluate(() => persist());
  await page.reload(); await page.waitForLoadState('networkidle'); await page.click('.tab[data-tab="raga"]'); await wait(200);
  ok(await page.evaluate(() => prPrefs().mode === 'hold' && $('#prHoldLen').value === '5' && $('.pr-mode[data-pmode="hold"]').getAttribute('aria-current') === 'true'), name + ': the chosen mode and its settings are remembered');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ': no sideways overflow');
  ok(errors.length === 0, name + ': no page errors', errors);
  await browser.close();
}

(async () => {
  await run('phone', { ...devices['Pixel 7'] }, true);
  await run('laptop', { viewport: { width: 1280, height: 800 } }, false);
  await runWalkHold('phone', { ...devices['Pixel 7'] }, true);
  await runWalkHold('laptop', { viewport: { width: 1280, height: 800 } }, false);
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
  process.exit(fails ? 1 : 0);
})();
