// Practice (Raga tab), piece 1: the Tuner | Practice switch, the shared checker and Svara call.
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
  await page.goto(URL); await page.waitForLoadState('networkidle');
  await page.click('.tab[data-tab="raga"]'); await wait(200);
  const P = () => page.evaluate(() => pr && pr.cur ? { phase: pr.phase, i: pr.i, tries: pr.cur.tries, idx: pr.cur.c.idx, tok: pr.cur.c.tok, oct: pr.cur.c.oct, results: pr.results.length } : { phase: pr ? pr.phase : null });
  const targetCents = () => page.evaluate(() => pr.cur.c.oct * 1200 + TU_POS_CENTS[TU_TOKEN_POS[pr.cur.c.tok]]);
  const quiet = async () => { await page.evaluate(() => T.off()); await wait(350); };
  const afterCall = () => until(page, () => performance.now() > tuToneUntil + 50, 8000);
  const play = (cents) => page.evaluate(([c]) => T.tone(T.at(c)), [cents]);
  const nextCall = async (i) => { await until(page, ([i]) => pr && pr.phase === 'ask' && pr.i === i, 9000, [i]); await afterCall(); };

  // ----- switch and home -----
  ok(await page.isVisible('#tuViewSeg') && await page.isVisible('#tuView') && !(await page.isVisible('#prView')), name + ': Tuner | Practice switch shows, Tuner first');
  await page.click('#tuViewSeg button[data-view="practice"]'); await wait(150);
  ok(await page.isVisible('#prHome') && !(await page.isVisible('#tuView')), name + ': Practice shows its home');
  ok(await page.evaluate(() => $('.pr-mode[data-pmode="call"]').getAttribute('aria-checked') === 'true' && $('.pr-mode[data-pmode="walk"]').disabled && $('.pr-mode[data-pmode="hold"]').disabled), name + ': Svara call is chosen; Scale walk and Hold a note say they come next');
  ok(await page.evaluate(() => $('#prCall').value === 'both' && $('#prOct').value === 'm' && $('#prRound').value === '10' && !$('#prAnyOct').checked), name + ': defaults: Show and play, middle octave, 10 svaras, any octave off');
  ok(await page.evaluate(() => $('#prNotes').disabled && $('#prNotes').value === 'all' && /12 svaras can be called/.test($('#prNoteLine').textContent)), name + ': with no raga chosen, all 12 notes are used');
  const small = await page.evaluate(() => ['#tuViewSeg button', '#prCall', '#prOct', '#prRound', '#prStart', '.pr-mode'].map(s => [s, Math.round($(s).getBoundingClientRect().height)]).filter(x => x[1] < 40));
  ok(small.length === 0, name + ': practice controls are touch size', small);
  await page.evaluate(() => { tuPrefs().raga = 'janya-mohanam'; tuLoadRaga(); tuRender(); prRenderHome(); });
  ok(await page.evaluate(() => !$('#prNotes').disabled && $('#prNotes').value === 'raga' && /5 svaras can be called from Mohanam/.test($('#prNoteLine').textContent)), name + ': with Mohanam, the 5 notes of Mohanam are called');
  await page.selectOption('#prOct', 'mu');
  ok(await page.evaluate(() => /9 svaras can be called/.test($('#prNoteLine').textContent)), name + ': middle and upper octaves give 9 (upper Pa is the top, so upper Da2 is left out)');
  await page.selectOption('#prOct', 'm');
  if (shots) await page.screenshot({ path: `${out}/${name}_home.png`, fullPage: true });

  // ----- start a round (test microphone) -----
  await page.evaluate(SETUP); await wait(300);
  await page.click('#prStart'); await wait(100);
  let p = await P();
  ok(p.phase === 'ask' && p.i === 0 && await page.isVisible('#prRun') && await page.evaluate(() => $('#prProg').textContent === '1 of 10'), name + ': Start practice calls the first svara (1 of 10)', p);
  ok(await page.evaluate(() => tuToneUntil > performance.now() && ['S', 'R2', 'G3', 'P', 'D2'].includes(pr.cur.c.tok) && $('#prBig').textContent === TU_SHORT[pr.cur.c.tok]), name + ': Show and play: the name shows and the flute plays it; only Mohanam notes are called');
  // answering while the app's own note plays does not count
  await play(await targetCents()); await wait(500);
  ok((await P()).phase === 'ask', name + ': the app\'s own flute note never counts as an answer');
  await afterCall(); await quiet();
  // right
  await play((await targetCents()) + 4); await wait(1000);
  p = await P();
  ok(p.phase === 'right' && await page.evaluate(() => /^\+[345] cents$/.test($('#prMsg').textContent) && $('#prCard').classList.contains('right')), name + ': a right, steady answer shows Right and about +4 cents', [p.phase, await page.evaluate(() => $('#prMsg').textContent)]);
  if (shots) await page.screenshot({ path: `${out}/${name}_right.png` });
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
  await quiet(); await play(tc); await wait(1000);
  ok((await P()).phase === 'right', name + ': then the steady note does');
  await quiet();
  // wrong: one step off, held wrong note counts once, three tries then it moves on
  await nextCall(2);
  const pool = await page.evaluate(() => pr.pool.map(c => c.idx));
  const c2 = await targetCents(), idx2 = (await P()).idx;
  const wrongIdx = pool.find(x => x !== idx2 && Math.abs(x - idx2) <= 3) ?? pool.find(x => x !== idx2);
  const wrongCents = await page.evaluate(([w]) => Math.floor(w / 12) * 1200 + TU_POS_CENTS[((w % 12) + 12) % 12], [wrongIdx]);
  await play(wrongCents); await wait(1000);
  p = await P();
  const msg = await page.evaluate(() => $('#prMsg').textContent);
  ok(p.phase === 'wrong' && p.tries === 1 && /^You played .+, which is (higher|lower)\. Try again\.$/.test(msg) && await page.evaluate(() => $('#prTries').textContent === 'Try 2 of 3'), name + ': a wrong svara says what was played, how far off, and Try again', [p, msg]);
  if (shots) await page.screenshot({ path: `${out}/${name}_wrong.png` });
  await wait(1200);
  ok((await P()).tries === 1, name + ': holding the same wrong note does not use up another try');
  await quiet(); await play(wrongCents); await wait(1000);
  await quiet(); await play(wrongCents); await wait(1000);
  p = await P();
  ok(p.phase === 'missed' && await page.evaluate(() => /Three tries used/.test($('#prMsg').textContent) && $('#prBig').textContent === TU_SHORT[pr.cur.c.tok]), name + ': after 3 wrong tries it shows the svara, plays it, and moves on', p);
  if (shots) await page.screenshot({ path: `${out}/${name}_missed.png` });
  await quiet();
  // octave: wrong octave says so; with Any octave counts it is right
  await nextCall(3);
  await play((await targetCents()) + 1200); await wait(1000);
  ok((await P()).phase === 'wrong' && /an octave higher/.test(await page.evaluate(() => $('#prMsg').textContent)), name + ': the right svara an octave up says "an octave higher"');
  await quiet();
  await page.evaluate(() => { prPrefs().anyOct = true; });
  await play((await targetCents()) + 1200); await wait(1000);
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
  const sum = await page.evaluate(() => ({ hd: $('#prSumHd').textContent, sub: $('#prSumSub').textContent, chips: $$('#prChips .pr-chip').map(e => e.textContent), weak: $('#prWeak').textContent }));
  ok(/^Round done · 7 of 10 right first time$/.test(sum.hd), name + ': summary: 7 of 10 right first time', sum.hd);
  ok(/2 missed/.test(sum.sub) && /average \d+ cents? off/.test(sum.sub), name + ': summary: 2 missed (3 tries used, skipped) and the average cents', sum.sub);
  ok(sum.chips.length >= 2 && /missed/.test(sum.chips.join(' ')) && /Weakest: /.test(sum.weak), name + ': a chip per svara, with the missed ones marked, and the weakest named', sum);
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
  await page.selectOption('#prCall', 'play');
  await page.click('#prStart'); await wait(150);
  ok(await page.evaluate(() => $('#prBig').textContent === '?' && $('#prFull').textContent === '' && tuToneUntil > performance.now()), name + ': Play only: the flute plays and the name is hidden');
  await afterCall(); await play(await targetCents()); await wait(1000);
  ok(await page.evaluate(() => pr.phase === 'right' && $('#prBig').textContent === TU_SHORT[pr.cur.c.tok]), name + ': the name is shown once answered');
  await quiet();
  // Show only: no sound
  await page.click('#prStop'); await wait(150);
  ok(await page.isVisible('#prSum'), name + ': Stop after answering shows the summary so far');
  await page.click('#prDone');
  await page.selectOption('#prCall', 'show');
  await page.evaluate(() => { tuToneUntil = 0; });
  await page.click('#prStart'); await wait(200);
  ok(await page.evaluate(() => tuToneUntil === 0 && $('#prBig').textContent === TU_SHORT[pr.cur.c.tok]), name + ': Show only: the name shows and nothing plays');
  if (shots) await page.screenshot({ path: `${out}/${name}_ask.png` });
  // leaving the tab stops the round
  await page.click('.tab[data-tab="laya"]'); await wait(200);
  ok(await page.evaluate(() => pr === null && !tuOn), name + ': leaving the Raga tab stops the round and the microphone');
  // remembered
  await page.evaluate(() => persistNow && persist());
  await page.reload(); await page.waitForLoadState('networkidle'); await page.click('.tab[data-tab="raga"]'); await wait(200);
  ok(await page.evaluate(() => !$('#prView').hidden && $('#prCall').value === 'show' && $('#tuViewSeg button[data-view="practice"]').getAttribute('aria-pressed') === 'true'), name + ': Practice and its settings are remembered');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ': no sideways overflow');
  ok(errors.length === 0, name + ': no page errors', errors);
  await browser.close();
}

(async () => {
  await run('phone', { ...devices['Pixel 7'] }, true);
  await run('laptop', { viewport: { width: 1280, height: 800 } }, false);
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
  process.exit(fails ? 1 : 0);
})();
