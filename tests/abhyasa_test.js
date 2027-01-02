// Abhyasa (Lessons) tab: lesson lists, notation in any raga, the raga picker, Listen, Your turn (marked by the tuner,
// with a scripted "student" through a test microphone) and Echo.
// Run: python3 -m http.server 8765 &  then  node tests/abhyasa_test.js [screenshotDir]
const { chromium } = require('playwright');
const until = require('./until');
const URL = 'http://localhost:8765/index.html';
const out = process.argv[2] || '/tmp/srl_abhyasa';
require('fs').mkdirSync(out, { recursive: true });
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const MIC = () => {   // test microphone: violin-like tone whose pitch is scheduled ahead on the audio clock
  const ctx = getSharedAudioCtx(), dest = ctx.createMediaStreamDestination(), bus = ctx.createGain(); bus.connect(dest);
  const harm = [1, 0.55, 0.4, 0.25, 0.15, 0.1];
  const oscs = harm.map((a, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); g.gain.value = 0; o.connect(g); g.connect(bus); o.start(); return { o, g, a, h: i + 1 }; });
  window.abTestStream = dest.stream;
  window.M = {
    note(f, t, d) { oscs.forEach(x => { x.o.frequency.setValueAtTime(f * x.h, t); x.g.gain.setTargetAtTime(0.25 * x.a / 2, t, 0.006); x.g.gain.setTargetAtTime(0, t + d - 0.03, 0.006); }); },
    hush() { const t = ctx.currentTime; oscs.forEach(x => { x.o.frequency.cancelScheduledValues(t); x.g.gain.cancelScheduledValues(t); x.g.gain.setValueAtTime(0, t); }); },
    // play the run's marked svaras; changes: {index in the run's events: cents to add}
    // opt.delay: the phone's own delay (every svara reaches the app that much later); opt.shift: {index: seconds late (+) or early (-)}
    playRun(changes = {}, skip = [], opt = {}) {
      const R = window.abRunInfo, sa = R.saHz, dl = opt.delay || 0, sh = opt.shift || {};
      R.ev.forEach((e, k) => { if (!e.score || !e.tok || skip.includes(k)) return;
        const c = tuOct(e.tok) * 1200 + TU_POS_CENTS[TU_TOKEN_POS[tuBase(e.tok)]] + (changes[k] || 0);
        M.note(sa * Math.pow(2, c / 1200), R.t0 + e.ts + 0.03 + dl + (sh[k] || 0), e.td - 0.02); });
    }
  };
};
async function run(name, vp, dark) {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream'] });
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light' });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL); await page.waitForLoadState('networkidle');
  const shot = async n => page.screenshot({ path: `${out}/${name}-${n}.png`, fullPage: false });
  ok(await page.textContent('.tab[data-tab="raga"] .t2') === 'Tuner & Sadhana', name + ': nav says Tuner & Sadhana');
  ok(await page.textContent('.tab[data-tab="abhyasa"]').then(t => /Abhyasa\s*Lessons/.test(t)), name + ': Abhyasa / Lessons tab');
  await page.click('.tab[data-tab="abhyasa"]'); await wait(200);
  ok(await page.$$eval('#abHome .ab-tcard .ab-th b', b => b.map(x => x.textContent).join('|')) === 'Sarali varisai|Jhanti varisai|Dhatu varisai|Mandra sthayi varisai|Tara sthayi varisai|Alankaras|Geethams|Swarajathis|Nottuswarams|Varnams', name + ': six lesson types, then Geethams, Swarajathis, Nottuswarams and Varnams, on one page');
  ok(await page.$$eval('#abHome .ab-n', b => b.length) === 107, name + ': 85 lesson numbers (7 + 35 alankaras), 10 pieces, 6 nottuswarams and 6 varnams');
  ok(await page.$$eval('#abHome .ab-grid.alk .ab-n small', b => b.map(x => x.textContent).join('|')) === 'Dhruva|Matya|Rupaka|Jhampa|Triputa|Ata|Eka', name + ': alankaras show their talas');
  ok(await page.$$eval('#paneAbhyasa h2, #paneAbhyasa .ab-sub', b => b.length) === 0, name + ': no heading or description on top');
  await shot('1-home');
  await page.click('.ab-n[data-t="sarali"][data-n="4"]'); await wait(200);
  ok(await page.textContent('#abLessonTitle') === 'Sarali varisai 4', name + ': lesson opens straight from its number');
  const ln = await page.$$eval('#abNotes .ab-nt', b => b.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
  ok(ln.length === 4 && ln[0] === '|| sa ri ga sa | ri ga | sa ri ||' && ln[2] === '|| sa ni da sa | ni da | sa ni ||', name + ': lines written like the lesson sheet', ln);
  ok(await page.isVisible('#abBar') && await page.isVisible('#abTpBtn') && await page.isVisible('#abTpVol'), name + ': floating bar with Tanpura, volume and Play');
  await shot('2-lesson');
  await page.evaluate(() => window.scrollTo(0, 99999)); await wait(100);
  const barTop = await page.$eval('#abBar', b => b.getBoundingClientRect().top), navTop = await page.$eval('.nav', b => b.getBoundingClientRect().top);
  ok(barTop < navTop && await page.isVisible('#abPlay'), name + ': Play stays on screen above the tabs when scrolled down');
  if (name !== 'phone') { await browser.close(); return errors; }

  // ---- data checks inside the page ----
  const d = await page.evaluate(() => {
    const mmg = tuAllRagas().find(r => r.id === 'mela15'), sh = tuAllRagas().find(r => r.id === 'mela29');
    const lens = {}; for (const t of ['sarali', 'jhanti', 'dhatu', 'mandra', 'tara', 'alankara']) lens[t] = Array.from({ length: abCount(t) }, (_, i) => abSeq(t, i + 1, mmg).length);
    const show = (t, n, r, a, b) => abSeq(t, n, r).slice(a, b).map(x => x ? x.tok : ',').join(' ');
    const mohana = tuAllRagas().find(r => r.id === 'janya-mohanam');
    return { lens, s1sh: show('sarali', 1, sh, 0, 16), a1: show('alankara', 1, mmg, 0, 14), a4: show('alankara', 4, mmg, 0, 10), a6: show('alankara', 6, mmg, 0, 14),
      mandra: show('mandra', 4, mmg, 16, 24), tara: show('tara', 4, mmg, 16, 24), jh7: show('jhanti', 7, mmg, 0, 8), moh: abSeq('alankara', 1, mohana).length / 14, mohL: show('alankara', 1, mohana, 14, 28),
      varisai: abRagaList('sarali').map(r => r.id), alk: abRagaList('alankara').map(r => r.name) };
  });
  ok(JSON.stringify(d.lens.sarali) === JSON.stringify([16, ...Array(14).fill(32)]), 'Sarali lengths', d.lens.sarali);
  ok(d.lens.jhanti.join() === '32,80,160,160,160,160,160,160,160,160,160,160,160', 'Jhanti lengths', d.lens.jhanti);
  ok(d.lens.dhatu.join() === '32,32,32,32,160,160' && d.lens.mandra.join() === '32,48,64,80' && d.lens.tara.join() === '32,48,64,80,96', 'Dhatu / Mandra / Tara lengths');
  ok(d.lens.alankara.join() === '140,100,60,100,70,140,40', 'Alankara lengths (10 lines each, in its own tala)', d.lens.alankara);
  ok(d.s1sh === "S R2 G3 M1 P D2 N3 S' S' N3 D2 P M1 G3 R2 S", 'Sarali 1 in Shankarabharanam uses its own svaras', d.s1sh);
  ok(d.a1 === 'S R1 G3 M1 G3 R1 S R1 G3 R1 S R1 G3 M1', 'Alankara 1 first line as on the sheet', d.a1);
  ok(d.a4 === 'S R1 G3 S R1 S R1 G3 M1 ,' && d.a6 === 'S R1 , G3 , S , R1 G3 , M1 , M1 ,', 'Alankara 4 and 6 keep their held aksharas', [d.a4, d.a6]);
  ok(d.mandra === "G3 R1 S N3, D1, P, D1, N3," && d.tara === "D1 N3 S' R1' G3' M1' G3' R1'", 'Mandra and tara notes in the right octave', [d.mandra, d.tara]);
  ok(d.jh7 === 'S , S R1 , R1 G3 G3', 'Jhanti 7 with its gaps', d.jh7);
  ok(d.moh === 6 && d.mohL === 'R2 G3 P D2 P G3 R2 G3 P G3 R2 G3 P D2', 'Mohana: 6 lines, notes taken from its own scale', [d.moh, d.mohL]);
  ok(d.varisai.length === 72 && d.varisai.every(x => /^mela\d+$/.test(x)), 'Varisai ragas: the 72 melakartas only', d.varisai.length);
  ok(['Mohanam', 'Hindolam', 'Sriranjani', 'Abhogi', 'Hamsadhwani', 'Madhyamavati'].every(n => d.alk.includes(n)) && !d.alk.includes('Bilahari') && !d.alk.includes('Arabhi') && !d.alk.includes('Begada') && d.alk.length > 72, 'Alankara ragas: melakartas plus same-up-and-down janyas', d.alk.length);

  // ---- a lesson page (Sarali 1) ----
  await page.click('#abHead'); await wait(200);
  ok(await page.isVisible('#abHome') && await page.isHidden('#abLesson'), 'on-screen back returns to the numbers');
  await page.click('.ab-n[data-t="sarali"][data-n="1"]'); await wait(200);
  ok(/Mayamalavagowla · 15/.test(await page.textContent('#abRagaName')), 'default raga Mayamalavagowla');
  ok(await page.textContent('#abLessonSub') === 'Adi tala · 8 beats', 'tala under the title', await page.textContent('#abLessonSub'));
  ok(await page.textContent('#abSaTxt') === 'C', 'Sa from the Tanpura');
  ok(await page.$$eval('#abMode button', b => b.map(x => x.textContent).join('|')) === 'Listen|Play along|Echo|Your turn|Step by step', 'four ways to practise');
  await page.click('#abMode button[data-v="turn"]'); await wait(60);
  ok(/only the tala beat/.test(await page.textContent('#abModeDesc')), 'Your turn explained');
  await page.click('#abSpeed button[data-v="4"]'); await wait(60);
  ok(await page.$$eval('#abMode button', b => b.map(x => x.textContent).join('|')) === 'Listen|Play along', '3rd speed: only Listen and Play along');
  await page.click('#abSpeed button[data-v="1"]'); await wait(60);
  ok(await page.$eval('#abMode button[aria-pressed="true"]', x => x.dataset.v) === 'turn', 'back to 1st speed keeps Your turn');
  // Sa chip changes the Tanpura
  await page.selectOption('#abSaSel', 'D'); await wait(100);
  ok(await page.evaluate(() => $('#tpPitch').value) === 'D' && await page.textContent('#abTpBtn').then(t => /D/.test(t)), 'Sa chip sets the Tanpura scale');
  await page.selectOption('#abSaSel', 'C'); await wait(100);
  // Tanpura from the bar
  await page.click('#abTpBtn'); await wait(500);
  ok(await page.evaluate(() => tpPlaying) && await page.getAttribute('#abTpBtn', 'aria-pressed') === 'true', 'Tanpura plays from the bar');
  ok(await page.isHidden('#tpFloatBar'), 'no second Tanpura bar on top of it');
  await page.click('#abTpBtn'); await wait(300);
  ok(await page.evaluate(() => !tpPlaying), 'and stops');
  // writing styles
  await page.click('#abWrite button[data-v="SRG"]'); await wait(60);
  ok(await page.$eval('#abNotes .ab-nt', x => x.textContent.replace(/\s+/g, ' ').trim()) === '|| S R G M | P D | N s ||' && await page.$$eval('#abNotes .dl.up', a => a.length) >= 1, 'S R G style with dots for upper Sa');
  await page.click('#abWrite button[data-v="kn"]'); await wait(60);
  ok(await page.$eval('#abNotes .ab-nt', x => x.textContent.replace(/\s+/g, ' ').trim()) === '|| ಸ ರಿ ಗ ಮ | ಪ ದ | ನಿ ಸ ||', 'Kannada style');
  await shot('3-kannada');
  await page.click('#abWrite button[data-v="sa"]');
  // the sound switches, in view
  ok(await page.isVisible('#abInst') && await page.$$eval('#abSound button', b => b.map(x => x.textContent).join('|')) === 'Piano|Synth|Violin' && await page.$eval('#abSound button[aria-pressed="true"]', b => b.dataset.v) === 'piano' && /Lesson played on/.test(await page.textContent('#abSoundRow')), 'Violin / Voice and "Lesson played on" (Piano first and chosen) are visible switches');
  await page.click('#abInst button[data-v="voice"]'); await wait(60);
  ok(await page.evaluate(() => tuMode) === 'voice', 'Voice chosen');
  await page.click('#abInst button[data-v="violin"]'); await wait(60);
  // svara style: svaras are always lower case; a dot below the first letter for the lower octave, a dot above for the upper
  const sty = await page.evaluate(() => [abSvara("N3,", 'sa'), abSvara("R1'", 'sa'), abSvara('G3', 'sa')]);
  ok(sty[0] === '<span class="dl dn">n</span>i' && sty[1] === '<span class="dl up">r</span>i' && sty[2] === 'ga', 'svara style: ṇi, Ṙi, ga', sty);
  ok(await page.$$eval('#abNotes .ab-lno', b => b.length) === 0, 'no line numbers on the lesson page');
  // raga picker
  await page.click('#abRagaBtn'); await wait(150);
  ok(await page.$$eval('#abRagaList .tu-rrow', r => r.length) === 72, 'picker shows 72 ragas for a varisai');
  await page.fill('#abRagaSearch', '29'); await wait(100);
  await page.click('#abRagaList .tu-rrow'); await wait(150);
  ok(/Dheerasankarabharanam/.test(await page.textContent('#abRagaName')), 'picked Shankarabharanam');
  // ---- Listen at a fast tempo ----
  await page.click('#abMode button[data-v="along"]');
  await page.evaluate(() => { const p = abPrefs(); p.bpm = 140; persistLazy(); abRenderLesson(); });   // the + button moves 1 BPM a click
  for (let i = 0; i < 20; i++) await page.click('#abBpmUp');
  ok(await page.inputValue('#abBpm') === '160', 'tempo up to 160');
  await page.click('#abPlay'); await wait(400);
  ok(await page.evaluate(() => abView === 'practice' && !abRun) && /^Ready/.test(await page.textContent('#abPinBeat')) && /Play/.test(await page.textContent('#abPlay')) && await page.isVisible('#abStop'), 'Listen opens the practice view without starting');
  await page.click('#abPlay'); await wait(2400);
  ok(/Pause/.test(await page.textContent('#abPlay')) && await page.$$eval('#abNotes .ab-s.cur', a => a.length) === 1, 'Play: playing with the current svara lit');
  ok(await page.evaluate(() => abSess.ticks.length > 0), 'the classic tala tick plays');
  ok(await page.isVisible('#abPin') && /^Beat \d of 8 · /.test(await page.textContent('#abPinBeat')), 'tala panel with the beat', await page.textContent('#abPinBeat'));
  ok(await page.$$eval('#abNotes .ab-nl.bx', r => r.length) === 2 && await page.$$eval('#abNotes .ab-nl[data-line="0"] .ab-bt', b => b.length) === 8, 'while playing: one box per beat, 8 a line');
  ok(await page.$$eval('#abNotes .ab-bt.beat', b => b.length) === 1, 'the current beat box is outlined');
  ok(await page.$eval('#abHandCanvas', c => { const k = c.querySelector('canvas'); if (!k || !k.width) return false; const d = k.getContext('2d').getImageData(0, 0, k.width, k.height).data; let n = 0; for (let i = 3; i < d.length; i += 4 * 97) if (d[i] > 0) n++; return n > 50; }), 'the Tala tab hand picture is drawn');
  await shot('4-listen');
  await page.click('#abPlay'); await wait(200);
  const pz = await page.evaluate(() => [!!abRun, abSess.startAt]);
  ok(!pz[0] && pz[1] > 0 && /^Paused/.test(await page.textContent('#abPinBeat')), 'Pause holds the point', pz);
  await page.click('#abNotes .ab-nl[data-line="1"] button.ab-s'); await wait(100);
  ok(await page.evaluate(() => abSess.startAt) === 8 && await page.$$eval('#abNotes .ab-s.start', a => a.length) === 1, 'tapping a svara makes it the starting point');
  await page.click('#abPlay'); await wait(900);
  ok(await page.evaluate(() => abRunInfo.startAt) === 8, 'Play starts from the tapped svara');
  await until(page, () => !abRun, 15000);
  ok(await page.evaluate(() => abView) === 'practice' && /Play/.test(await page.textContent('#abPlay')), 'at the end it stays in the practice view, ready');
  await page.click('#abStop'); await wait(150);
  ok(await page.isVisible('#abSetup') && await page.evaluate(() => abView) === 'settings', 'Stop goes back to the settings');

  // ---- Your turn, marked through the tuner ----
  await page.evaluate(MIC);
  await page.click('#abMode button[data-v="turn"]');
  await page.evaluate(() => { const p = abPrefs(); p.bpm = 112; persistLazy(); abRenderLesson(); });
  for (let i = 0; i < 12; i++) await page.click('#abBpmDown');
  ok(await page.inputValue('#abBpm') === '100', 'tempo 100');
  await page.click('#abPlay'); await page.click('#abPlay'); await until(page, () => !!abRun && tuOn, 5000);
  // student: index 2 wrong (plays Ma instead of Ga), index 5 flat by 30 cents, index 9 not played; the phone adds 0.25 s of delay to everything
  await page.evaluate(() => M.playRun({ 2: 112 + 6, 5: -30 }, [9], { delay: 0.25 }));
  await wait(1500); await shot('5-turn');
  await until(page, () => !abRun, 25000);
  const res = await page.evaluate(() => ({ view: abView, marks: Object.fromEntries(Object.entries(abResult.marks).map(([k, m]) => [k, m.c + (m.text ? ':' + m.text : '')])), off: abResult.off, page: $('#abResPage').innerText, title: $('#abLessonTitle').textContent, setup: !$('#abSetup').hidden, book: $('.ab-book').offsetParent !== null, bar: getComputedStyle($('#abBar')).display }));
  ok(res.view === 'result' && res.title === 'Your result' && !res.setup && !res.book && res.bar === 'none', 'when the turn ends a separate results page opens (no settings, lesson lines or play bar)', res);
  ok(res.marks[2] && /^off:wrong svara \(heard Ma1\)/.test(res.marks[2]), 'wrong svara marked red, with what was heard', res.marks[2]);
  ok(/^near:flat by (2[5-9]|3[0-5]) cents$/.test(res.marks[5]), 'flat svara marked amber, with how flat', res.marks[5]);
  ok(res.marks[9] === 'off:not heard', 'missed svara marked red', res.marks[9]);
  const good = Object.entries(res.marks).filter(([k]) => !['2', '5', '9'].includes(k)).map(([, v]) => v);
  ok(good.length === 13 && good.every(v => v === 'ok'), 'the phone delay is not counted as late: the other 13 svaras green', good);
  ok(res.off > 0.2 && res.off < 0.42, 'the phone delay is measured from the playing', res.off);
  ok(/13 \/ 16/.test(res.page) && /Shruti \(pitch\)\s*13 \/ 16/.test(res.page) && /Laya \(timing\)\s*14 \/ 16/.test(res.page), 'score, shruti and laya shown separately', res.page.slice(0, 200));
  ok(!/delay/.test(res.page), 'an ordinary delay is not mentioned');
  ok(/Line 1\s*6 of 8 right/.test(res.page) && /A little flat/.test(res.page) && /You (sang|played) Ma1 instead/.test(res.page) && /Line 2\s*7 of 8 right/.test(res.page) && /Not heard/.test(res.page), 'line by line: a comment for each svara that was not green', res.page);
  await page.evaluate(() => window.scrollTo(0, 0)); await shot('6-result');
  // Back (title bar) returns to the lesson, its svaras still coloured
  await page.click('#abHead'); await wait(150);
  ok(await page.evaluate(() => abView === 'practice' && $('#abLessonTitle').textContent === abLessonName(abType, abN) && $('#abResPage').hidden && document.querySelectorAll('#abNotes .ab-s.c-off').length === 2), 'Back goes from the results to the lesson, svaras still coloured', await page.evaluate(() => [abView, $('#abLessonTitle').textContent, $('#abResPage').hidden, document.querySelectorAll('#abNotes .c-off').length, document.querySelectorAll('#abNotes .ab-s').length]));
  await page.click('#abStop'); await wait(100);

  // late and early svaras (after the delay is taken off)
  await page.click('#abPlay'); await page.click('#abPlay'); await until(page, () => !!abRun && tuOn, 5000);
  await page.evaluate(() => M.playRun({}, [], { delay: 0.2, shift: { 3: 0.35, 10: -0.4 } }));
  await until(page, () => !abRun, 25000);
  const lt = await page.evaluate(() => Object.fromEntries(Object.entries(abResult.marks).filter(([, m]) => m.c !== 'ok').map(([k, m]) => [k, m.c + ':' + m.text])));
  
  ok(/^near:late by 0\.[234]\d? s$/.test(lt[3] || '') && /^near:early by 0\.[234]\d? s$/.test(lt[10] || '') && Object.keys(lt).length === 2, 'a late svara and an early svara are marked, nothing else', lt);
  ok(await page.evaluate(() => /Laya \(timing\)\s*14 \/ 16/.test($('#abResPage').innerText) && /Shruti \(pitch\)\s*16 \/ 16/.test($('#abResPage').innerText)), 'timing mistakes count against laya only');
  await shot('6b-result-timing');
  await page.click('#abHead'); await wait(100);
  ok(await page.evaluate(() => abView === 'practice'), '"Back to the lesson" returns to the lesson');
  await page.click('#abStop'); await wait(100);

  // ---- Echo ----
  ok(await page.evaluate(() => !tuOn), 'microphone off when you leave the practice view');
  await page.click('#abMode button[data-v="echo"]');
  await page.evaluate(() => { const p = abPrefs(); p.bpm += 40; persistLazy(); abRenderLesson(); });   // the + button moves 1 BPM a click
  await page.click('#abPlay'); await page.click('#abPlay'); await until(page, () => !!abRun && tuOn, 5000);
  const plan = await page.evaluate(() => ({ app: abRunInfo.ev.filter(e => e.play).length, you: abRunInfo.ev.filter(e => e.score).length }));
  ok(plan.app === 16 && plan.you === 16, 'Echo: the app plays each line, then you', plan);
  await page.evaluate(() => M.playRun({}, [], { delay: 0.15 }));
  await until(page, () => !abRun, 30000);
  ok(await page.evaluate(() => abView === 'result' && /16 \/ 16/.test($('#abResPage').innerText) && /Every svara right/.test($('#abResPage').innerText)), 'Echo all right, shown on the results page', await page.evaluate(() => $('#abResPage').innerText.slice(0, 120)));
  await page.click('#abHead'); await page.click('#abStop');

  // ---- Next lesson (inside a type only) ----
  const nav = () => page.evaluate(() => ({ prev: $('#abPrev span').textContent, next: $('#abNext span').textContent, p: $('#abPrev').disabled, n: $('#abNext').disabled, title: $('#abLessonTitle').textContent, shown: !$('#abNav').hidden && $('#abNav').getBoundingClientRect().height > 0 }));
  await page.evaluate(() => abOpenLesson('sarali', 1)); await wait(100);
  let nv = await nav(); ok(nv.shown && nv.p && nv.prev === 'None' && !nv.n && nv.next === 'Sarali varisai 2', 'first lesson: Previous is faded, Next names the next lesson', nv);
  const set0 = await page.evaluate(() => JSON.stringify([abPrefs().speed, abPrefs().bpm, abPrefs().mode, abPrefs().sound, abPrefs().raga]));
  await page.click('#abNext'); await wait(150); nv = await nav(); ok(nv.title === 'Sarali varisai 2' && nv.prev === 'Sarali varisai 1' && nv.next === 'Sarali varisai 3', 'Next opens Sarali 2, with both neighbours named', nv);
  ok(await page.evaluate(() => JSON.stringify([abPrefs().speed, abPrefs().bpm, abPrefs().mode, abPrefs().sound, abPrefs().raga])) === set0 && await page.evaluate(() => scrollY) === 0, 'the settings stay the same and the page starts at the top');
  await page.click('#abPrev'); await wait(150); ok((await nav()).title === 'Sarali varisai 1', 'Previous goes back to Sarali 1');
  const ends = await page.evaluate(() => { const o = []; for (const t of AB_TYPES) { const ns = abNums(t.id); let n = 0; abOpenLesson(t.id, ns[0]); while (!$('#abNext').disabled && n < 60) { $('#abNext').click(); n++; if (abType !== t.id) o.push(t.id + ' left its kind'); } if (n !== ns.length - 1 || abN !== ns[ns.length - 1]) o.push([t.id, n, abN]); n = 0; while (!$('#abPrev').disabled && n < 60) { $('#abPrev').click(); n++; } if (n !== ns.length - 1 || abN !== ns[0]) o.push([t.id, 'back', n, abN]); } return o; });
  ok(ends.length === 0, 'every kind: Next walks to its last lesson and Previous back to its first, never into another kind', ends);
  await page.evaluate(() => { abOpenLesson('sarali', 3); abOpenPractice(); }); await wait(150); ok(!(await nav()).shown, 'not shown on the practice page');
  await page.evaluate(() => { navBackStep(); }); await wait(100); nv = await nav(); const bk = await page.evaluate(() => { navBackStep(); return abStage; }); ok(nv.shown && nv.title === 'Sarali varisai 3' && bk === 'home', 'Back: practice, settings, then the lesson numbers', [nv, bk]);

  // ---- Trikalam ----
  await page.evaluate(() => abOpenLesson('jhanti', 3)); await wait(100);
  await page.click('#abMode button[data-v="along"]');
  await page.evaluate(() => { const p = abPrefs(); p.bpm = 60; p.faster = false; abRenderLesson(); });
  await page.click('#abSpeed button[data-v="tri"]'); await wait(100);
  ok(await page.evaluate(() => [...document.querySelectorAll('#abTri button')].map(b => b.querySelector('b').textContent + (b.getAttribute('aria-checked') === 'true' ? '*' : '')).join('|')) === 'Lines 1 to 2 in 1st speed, 3 to 6 in 2nd speed, 7 to 10 in 3rd speed*|Every line in 1st, then 2nd, then 3rd speed', 'Trikalam on Jhanti 3: the short way (chosen) and every line');
  ok(await page.evaluate(() => !document.querySelector('#abMode button[data-v="echo"]')), 'no Echo in Trikalam');
  await shot('8-trikalam');
  const tri = await page.evaluate(() => { abOpenPractice(); const P = abSess.plan, beat = 60 / 60, per = abSess.B.per;
    const part = k => P.ev.filter(e => e.part === k); const lines = k => [...new Set(part(k).map(e => e.line))].join(',');
    return { per, end: P.end, beats: P.beats.length, l0: lines(0), l1: lines(1), l2: lines(2), sp: [0, 1, 2].map(k => part(k)[0].sp), lastBeat: P.beats[P.beats.length - 1].n }; });
  ok(tri.l0 === '0,1' && tri.l1 === '2,3,4,5' && tri.l2 === '6,7,8,9' && tri.sp.join() === '1,2,4', 'lines 1-2 in 1st, 3-6 in 2nd, 7-10 in 3rd', tri);
  ok(Math.abs(tri.end - 5 * 16) < 1e-6 && tri.beats === 80 && tri.lastBeat === 15, 'exactly 5 cycles of 16 beats: it ends on samam', tri);
  await page.evaluate(() => abExitPractice());
  await page.evaluate(() => { abOpenLesson('sarali', 4); }); await wait(100);
  ok(await page.evaluate(() => abPrefs().tri && /^Every line in 1st, then 2nd, then 3rd speed · 7 tala cycles/.test($('#abTri').textContent) && !$('#abTri button')), 'Sarali: Trikalam is every line in each speed (7 cycles), no short way', await page.textContent('#abTri'));
  // Your turn in Trikalam: 1st and 2nd speed marked, 3rd not
  await page.click('#abMode button[data-v="turn"]');
  await page.evaluate(() => { abPrefs().bpm = 100; abRenderLesson(); });
  await page.click('#abPlay'); await page.click('#abPlay'); await until(page, () => !!abRun && tuOn, 5000);
  ok(await page.evaluate(() => { const ev = abRunInfo.ev.filter(e => e.tok); return ev.filter(e => e.sp === 4).every(e => !e.score) && ev.filter(e => e.sp < 4).every(e => e.score); }), 'Trikalam Your turn: 1st and 2nd speed are marked, 3rd speed is not');
  await page.evaluate(() => M.playRun({}, [], { delay: 0.2 }));
  await until(page, () => !abRun, 40000);
  const tr = await page.evaluate(() => ({ view: abView, txt: $('#abResPage').innerText }));
  ok(tr.view === 'result' && /64 \/ 64/.test(tr.txt) && /3rd speed is not marked/.test(tr.txt) && /Every svara right/.test(tr.txt), 'Trikalam results: all 64 marked svaras (32 in 1st, 32 in 2nd) right, 3rd speed noted', tr.txt.slice(0, 260));
  await page.click('#abHead'); await page.click('#abStop');

  // ---- Get faster ----
  await page.evaluate(() => abOpenLesson('sarali', 1)); await wait(100);
  await page.click('#abSpeed button[data-v="1"]');
  await page.evaluate(() => { const p = abPrefs(); p.bpm = 100; abRenderLesson(); });
  await page.click('#abFast button[data-v="on"]'); await wait(80);
  for (let i = 0; i < 4; i++) await page.click('#abToDown');
  ok(await page.textContent('#abTo') === '110' && /^100, 105, 110: 3 times through, then it stops$/.test(await page.textContent('#abFastSum')), 'Get faster: +5 each time up to 110 (3 rounds)', await page.textContent('#abFastSum'));
  await shot('9-faster');
  await page.click('#abPlay'); await page.click('#abPlay'); await until(page, () => !!abRun && tuOn, 5000);
  const fz = await page.evaluate(() => { const ev = abRunInfo.ev; return { rounds: [...new Set(ev.map(e => e.round))].length, bpm: [0, 1, 2].map(r => ev.find(e => e.round === r).ts), d: [0, 1, 2].map(r => { const x = ev.filter(e => e.round === r); return +(x[1].ts - x[0].ts).toFixed(4); }) }; });
  ok(fz.rounds === 3 && fz.d.join() === [60 / 100, 60 / 105, 60 / 110].map(x => +x.toFixed(4)).join(), 'each round is faster: 100, 105, 110', fz);
  await page.evaluate(() => M.playRun({ 20: -35 }, [], { delay: 0.2 }));
  await until(page, () => !abRun, 40000);
  const fr = await page.evaluate(() => $('#abResPage').innerText);
  ok(/Round by round/.test(fr) && /Round 1\s*100 beats a minute\s*16 \/ 16/.test(fr) && /Round 2\s*105 beats a minute\s*15 \/ 16/.test(fr) && /Round 3\s*110 beats a minute\s*16 \/ 16/.test(fr) && /round 2 \(105\)/.test(fr), 'results round by round, the flat svara in round 2', fr.slice(0, 400));
  await shot('9b-faster-result');
  await page.click('#abHead'); await page.click('#abStop');
  await page.evaluate(() => { const p = abPrefs(); p.faster = false; p.tri = ''; p.speed = 1; p.bpm = 140; persistLazy(); abRenderLesson(); });

  // ---- Bigger svaras ----
  await page.evaluate(() => abOpenLesson('sarali', 2)); await wait(100);
  const fs0 = await page.$eval('#abNotes .ab-nt', e => parseFloat(getComputedStyle(e).fontSize));
  await page.click('#abSize button[data-v="2"]'); await wait(80);
  const fs2 = await page.$eval('#abNotes .ab-nt', e => parseFloat(getComputedStyle(e).fontSize));
  ok(fs2 >= fs0*1.3 && await page.evaluate(() => abPrefs().size === 2), 'A++ makes the svaras bigger and is remembered', [fs0, fs2]);
  await shot('10-size');
  await page.click('#abSize button[data-v="0"]');

  // ---- Step by step ----
  await page.evaluate(() => abOpenLesson('sarali', 1)); await wait(100);
  await page.evaluate(() => { const p = abPrefs(); p.bpm = 140; p.tri = ''; p.speed = 1; p.faster = false; p.tisra = false; abRenderLesson(); });
  await page.click('#abMode button[data-v="steps"]');
  await page.click('#abPlay'); await page.click('#abPlay'); await until(page, () => !!abRun && tuOn, 5000);
  const stp = await page.evaluate(() => { const ev = abRunInfo.ev.filter(e => e.tok), P = abSess.plan; return { stages: [...new Set(P.ev.map(e => e.stage))].join(), play: P.ev.filter(e => e.stage !== 'turn').every(e => e.play && !e.score), turn: P.ev.filter(e => e.stage === 'turn' && abSess.B.seq[e.i]).every(e => e.score && !e.play), beats: P.beats.length, n: abSess.B.seq.length }; });
  ok(stp.stages === 'listen,along,turn' && stp.play && stp.turn && stp.beats === 3 * 16 && stp.n === 16, 'Step by step: Listen, Play along, then Your turn (only that part marked), tala continuous', stp);
  await page.evaluate(() => M.playRun({}, [], { delay: 0.15 }));
  await until(page, () => !abRun, 40000);
  ok(await page.evaluate(() => abView === 'result' && /16 \/ 16/.test($('#abResPage').innerText)), 'Step by step: the Your turn part is marked', await page.evaluate(() => $('#abResPage').innerText.slice(0, 80)));
  // ---- Hear yourself ----
  const hr = await page.evaluate(() => { const ms = abResult.all, [a, z] = abHearSpan(ms), r = abRec;
    let e = 0, n = 0; for (const c of r.chunks) if (c.t >= a && c.t < z) for (const v of c.d) { e += v * v; n++; }
    return { rec: r.chunks.length, secs: Math.round(r.len / r.sr), rms: Math.sqrt(e / Math.max(1, n)) / 32767, all: !!$('#abHearAll'), per: document.querySelectorAll('#abResPage .ab-hear').length }; });
  ok(hr.rec > 0 && hr.rms > 0.01 && hr.all, 'Hear yourself: the turn is recorded in memory and can be played', hr);
  await page.click('#abHearAll'); await wait(150);
  ok(await page.evaluate(() => !!abHear && $('#abHearAll').classList.contains('on') && /Stop/.test($('#abHearAll').textContent)), 'Hear yourself plays; the button turns into Stop');
  await shot('14-hear');
  await page.click('#abHearAll'); await wait(80);
  ok(await page.evaluate(() => !abHear && /Hear yourself/.test($('#abHearAll').textContent)), 'tapping again stops it');
  await page.click('#abHead'); await wait(80);
  ok(await page.evaluate(() => abRec === null), 'leaving the results page drops the recording');
  await page.click('#abStop');

  // ---- Practise one line ----
  await page.click('#abMode button[data-v="turn"]');
  await page.click('#abPlay'); await wait(150);
  await page.click('#abNotes .ab-nl[data-line="1"] .ab-lnb'); await wait(80);
  ok(await page.isVisible('#abNotes .ab-nl[data-line="1"] .ab-lact'), 'tapping "Line 2" offers Practise this line / Start from here');
  await shot('11-line-menu');
  await page.click('#abNotes .ab-nl[data-line="1"] .ab-lact [data-act="line"]'); await until(page, () => !!abRun && tuOn, 5000);
  const lp = await page.evaluate(() => { const ev = abRunInfo.ev.filter(e => e.tok); return { lines: [...new Set(ev.map(e => e.i >= 8 && e.i < 16))].join(), reps: Math.max(...abSess.plan.ev.map(e => e.time)) + 1, sub: $('#abLessonSub').textContent }; });
  ok(lp.lines === 'true' && lp.reps === 12 && lp.sub === 'Practising line 2', 'only line 2, again and again (up to 12 times)', lp);
  await page.evaluate(() => M.playRun({ 9: -35 }, [], { delay: 0.15 }));
  await wait(9000);
  await page.click('#abStop'); await page.evaluate(() => M.hush()); await wait(300);
  const lr = await page.evaluate(() => ({ view: abView, txt: $('#abResPage').innerText }));
  ok(lr.view === 'result' && /Line 2 · time 2/.test(lr.txt), 'Stop during a marked line practice shows the results so far', lr.txt.slice(0, 300));
  await shot('12-line-result');
  await page.click('#abHead'); await page.click('#abStop'); await wait(80);
  ok(await page.evaluate(() => abView === 'practice' && abSess.only === null), 'Stop leaves the line first (whole lesson again)');
  await page.click('#abStop');
  // results page: Practise this line where 2 or more svaras went wrong
  await page.click('#abPlay'); await page.click('#abPlay'); await until(page, () => !!abRun && tuOn, 5000);
  await page.evaluate(() => M.playRun({ 9: -40, 11: 40 }, [], { delay: 0.15 }));
  await until(page, () => !abRun, 30000);
  await page.click('#abResPage .ab-rpl .ab-hear'); await wait(100);
  ok(await page.evaluate(() => !!abHear && abHear.btn.classList.contains('ab-hear')), 'each line card can play that line back');
  await shot('15-hear-line'); await page.click('#abResPage .ab-rpl .ab-hear');
  ok(await page.evaluate(() => document.querySelectorAll('#abResPage .ab-rpline').length === 1 && document.querySelector('#abResPage .ab-rpline').dataset.line === '1'), 'results: "Practise this line" on the line with 2 mistakes');
  await page.click('#abResPage .ab-rpline'); await until(page, () => !!abRun, 5000);
  ok(await page.evaluate(() => abSess.only === 1 && abView === 'practice'), 'it starts practising that line');
  await page.click('#abPlay'); await page.click('#abStop'); await page.click('#abStop'); await wait(100);

  // ---- Tisra nadai (Advanced) ----
  await page.click('#abMode button[data-v="along"]');
  ok(await page.evaluate(() => !$('#abAdv').open), 'Advanced is folded');
  await page.click('#abAdv summary'); await page.click('#abTisra button[data-v="on"]'); await wait(100);
  const ts = await page.evaluate(() => { abOpenPractice(); const P = abSess.plan; return { sp: abSess.B.sp, times: P.times, beats: P.beats.length, endsOnSamam: P.beats.length % abSess.B.beats.length === 0, n: P.ev.length, sub: $('#abNotesSub').textContent }; });
  ok(ts.sp === 3 && ts.times === 3 && ts.endsOnSamam && ts.n === 16 * 3, 'Tisra nadai: 3 svaras a beat, three times through, ends on samam', ts);
  await page.evaluate(() => abExitPractice()); await page.evaluate(() => abRenderLesson());
  await shot('13-tisra');
  await page.click('#abTisra button[data-v="off"]');

  // ---- Daily routine ----
  const before = await page.evaluate(() => [abType, abN, abView, JSON.stringify(abPrefs())]);
  await page.evaluate(() => { abExitPractice(); if (tuOn) tuStop(); abShowStage('home'); window.scrollTo(0, 0); }); await wait(100);
  ok(await page.isVisible('#abRtSet'), 'home: Daily routine card with Set up routine');
  await page.click('#abRtSet'); await wait(150);
  await page.selectOption('#abRtList .ab-rtrow[data-k="0"] select[data-f="b"]', '2');
  await page.click('#abRtList .ab-rtrow[data-k="0"] [data-mode="along"]');
  await page.click('#abRtAdd');
  await page.selectOption('#abRtList .ab-rtrow[data-k="1"] select[data-f="a"]', '3');
  await page.click('#abRtList .ab-rtrow[data-k="1"] [data-mode="turn"]');
  await shot('16-routine-edit');
  await page.click('#abRtSave'); await wait(150);
  const rt = await page.evaluate(() => ({ r: JSON.stringify(abPrefs().routine), li: [...document.querySelectorAll('#abRt li')].map(x => x.textContent) }));
  ok(rt.r .replace(/,"bpm":\d+/g, '') === '[{"t":"sarali","a":1,"b":2,"sp":1,"mode":"along"},{"t":"sarali","a":3,"b":3,"sp":1,"mode":"turn"}]' && /"bpm":\d+/.test(rt.r) && rt.li.length === 2, 'routine saved on the phone and listed on the card', rt);
  await shot('17-routine-card');
  await page.evaluate(() => { const p = abPrefs(); p.bpm = 160; p.speed = 2; p.mode = 'along'; persistLazy(); });
  await page.click('#abRtStart'); await until(page, () => !!abRun, 5000);
  ok(await page.evaluate(() => abSess.mode === 'along' && abN === 1 && abSess.B.sp === 1 && $('#abLessonSub').textContent === 'Daily routine · 1 of 3' && tpPlaying), 'Start routine: lesson 1, Listen, 1st speed, with the Tanpura');
  await shot('18-routine-run');
  await until(page, () => abRoutine && abRoutine.k === 1 && !!abRun, 30000);
  ok(await page.evaluate(() => abN === 2 && abSess.mode === 'along'), 'goes on to the next lesson by itself');
  await until(page, () => abRoutine && abRoutine.k === 2 && !!abRun && tuOn, 30000);
  await page.evaluate(() => M.playRun({ 4: 45 }, [], { delay: 0.15 }));
  await until(page, () => !abRoutine, 30000);
  const fin = await page.evaluate(() => ({ title: $('#abLessonTitle').textContent, txt: $('#abResPage').innerText, prefs: [abPrefs().speed, abPrefs().mode, abPrefs().bpm], mic: tuOn }));
  ok(fin.title === 'Routine finished' && /31 of 32 right/.test(fin.txt) && /Sarali varisai 3[\s\S]*31 of 32 right/.test(fin.txt) && /Sarali varisai 1[\s\S]*Played/.test(fin.txt), 'routine results: every lesson listed, the marked one with its score', fin.txt);
  ok(fin.prefs.join() === '2,along,160' && !fin.mic, 'own settings back afterwards; microphone off', fin);
  await shot('19-routine-done');
  await page.click('#abRtHome'); await wait(100);
  ok(await page.evaluate(() => abStage === 'home' && !$('#abHome').hidden), 'Back to lessons');
  ok(await page.evaluate(() => { const c = $('#abRt'), f = document.querySelector('.ab-find').getBoundingClientRect(), r = c.getBoundingClientRect(); return !!$('#abRtSet') && !$('#abRtChange') && /Choose the lessons/.test(c.textContent) && /Last time: Sarali varisai 1 to 2, Sarali varisai 3/.test(c.textContent) && $('#abRtStart').textContent === 'Same as last time' && r.top - f.bottom >= 8; }), 'a finished routine: the card is back to Set up routine, with Same as last time beside it, and a gap above it', await page.evaluate(() => $('#abRt').innerText));
  await shot('20-routine-card-after');
  // Stop in the middle ends the routine and puts the settings back
  await page.click('#abRtStart'); await until(page, () => !!abRun, 5000);
  await page.click('#abStop'); await wait(100);
  ok(await page.evaluate(() => !abRoutine && !abRun && abStage === 'home' && abPrefs().speed === 2 && abPrefs().mode === 'along'), 'Stop ends the routine; settings back');
  ok(await page.evaluate(() => /Start routine/.test($('#abRtStart').textContent) && !!$('#abRtChange')), 'a routine stopped half way stays on the card');
  // a big routine: 8 items, 40 lessons
  const big = await page.evaluate(async () => { const keep = JSON.stringify(abPrefs().routine), T = AB_TYPES.filter(x => !x.piece).map(x => x.id), vis = () => [...document.querySelectorAll('#abRt .ab-rtl li')].filter(e => e.offsetHeight).length, o = {};
    abPrefs().routine = [[0,1,10],[1,1,5],[2,1,4],[3,1,5],[4,1,3],[5,1,7],[0,11,14],[1,6,7]].map(([k, a, b], i) => ({ t: T[k], a, b, sp: 1, mode: i % 2 ? 'turn' : 'along' })); abPrefs().rtDone = false; abRenderHome();
    o.short = vis(); o.btn = $('#abRtMore').textContent; $('#abRtMore').click(); o.all = vis(); $('#abRtMore').click(); o.again = vis();
    const steps = []; abRtItems().forEach((x, g) => { for (let n = x.a; n <= x.b; n++) steps.push({ t: x.t, n, g, gn: abRtLabel(x).name, mode: x.mode }); }); const p = abPrefs();
    abRoutine = { steps, k: 40, saved: { speed: p.speed, tri: p.tri, tisra: p.tisra, faster: p.faster, mode: p.mode, type: abType, n: abN }, res: steps.map(s => ({ name: abLessonName(s.t, s.n), mode: s.mode, sp: 1, g: s.g, gn: s.gn, ...(s.mode === 'turn' ? { ok: 29, n: 32 } : {}) })) };
    abOpenPractice(); abRtFinish(); const R = $('#abResPage'); o.rows = R.querySelectorAll('.ab-rtres > li').length; o.sum = R.querySelectorAll('summary')[1].innerText.replace(/\n/g, ' '); o.top = $('#abRtHome').getBoundingClientRect().bottom < R.querySelector('.ab-rtres').getBoundingClientRect().top + 1; R.querySelectorAll('details')[1].open = true; o.inner = R.querySelectorAll('details')[1].querySelectorAll('li').length;
    abRtLeavePage(); o.last = $('.ab-rtlast').textContent; abPrefs().routine = JSON.parse(keep); abRenderHome(); return o; });
  ok(big.short === 3 && big.all === 8 && big.again === 3 && big.btn === 'Show all 8 (40 lessons)', 'a big routine: the card shows three, Show all opens the rest', big);
  ok(big.rows === 8 && big.top && big.inner === 5 && /Jhanti varisai 1 to 5.*145 of 160 right/.test(big.sum), 'a big routine finished: the buttons come first, the lessons are grouped, a tap opens them', big);
  ok(/^Last time: .+, .+ and 6 more \(40 lessons\)$/.test(big.last), 'a big routine afterwards: a short Last time line', big.last);
  await page.evaluate(b => { if (tpPlaying) tpStop(); Object.assign(abPrefs(), JSON.parse(b[3])); abOpenLesson(b[0], b[1]); if (b[2] !== 'settings') abOpenPractice(); }, before); await wait(100);

  // ---- the numbers carry no marks ----
  await page.click('#abHead'); await wait(200);
  ok(await page.isVisible('#abHome') && await page.$$eval('.ab-n.ok, .ab-n.am, .ab-n.last', b => b.length) === 0, 'the whole title bar goes back; numbers carry no marks');
  // ---- Jhanti in 2 kalai ----
  await page.click('.ab-n[data-t="jhanti"][data-n="2"]'); await wait(200);
  ok(await page.textContent('#abLessonSub') === 'Adi tala, 2 kalai · 16 beats', 'Jhanti in Adi tala, 2 kalai', await page.textContent('#abLessonSub'));
  const jl = await page.$$eval('#abNotes .ab-nt', b => b.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
  ok(jl.length === 5 && jl[0] === '|| sa sa ri ri ga ga ma ma | ri ri ga ga | ma ma pa pa ||' && await page.$$eval('#abNotes .ab-nt', b => b.every(x => x.querySelectorAll('.ab-gr').length === 2)), 'each Jhanti line is one cycle: the laghu, then the two dhrutams under it', jl[0]);
  await page.click('#abHead'); await page.click('.ab-n[data-t="jhanti"][data-n="7"]'); await wait(150);
  const j7 = await page.$eval('#abNotes .ab-nt', x => [...x.querySelectorAll('.ab-gc')].slice(0, 8).map(w => w.textContent));
  ok(j7.join('|') === 'sa|\u2013|sa|ri|\u2013|ri|ga|ga', 'Jhanti 7: a column for each svara, with a dash for the held one', j7);
  ok(await page.$eval('#abNotes .ab-s.h', h => h.parentNode.classList.contains('ab-gc') && h.parentNode.children.length === 1), 'the dash of a held svara has a column of its own');
  await page.click('#abSpeed button[data-v="2"]'); await wait(100);
  const j7b = await page.$$eval('#abNotes .ab-nt', b => { const r = [...b[0].querySelectorAll('.ab-gr')]; return [b.length, r.length, r.map(x => x.querySelectorAll('.ab-gc').length).join(), r.map(x => [...x.querySelectorAll('.ab-bar')].map(y => y.textContent).join('')).join(' ')]; });
  ok(j7b[2] === '8,8,8,8' && j7b[3] === '|| | | ||', '2nd speed: the laghu on two rows of eight, each dhrutam on its own', j7b);
  await page.click('#abSpeed button[data-v="1"]'); await page.click('#abHead'); await page.click('.ab-n[data-t="jhanti"][data-n="2"]'); await wait(150);
  await page.click('#abMode button[data-v="along"]'); await page.click('#abPlay'); await page.click('#abPlay'); await wait(1500);
  const g = await page.evaluate(async () => { const seen = []; for (let i = 0; i < 10; i++) { seen.push($('#abPinBeat').textContent); await new Promise(r => setTimeout(r, 190)); } return seen; });
  await page.evaluate(() => window.scrollTo(0, 99999)); await wait(150);
  ok(await page.evaluate(() => window.scrollY) > 200 && await page.$eval('#abPin', p => p.getBoundingClientRect().top) < 80, 'tala panel stays pinned at the top when scrolled down');
  await shot('5-jhanti');
  ok(g.some(t => /^Beat 2 of 16 · Clap/.test(t)) && g.some(t => /^Beat 3 of 16 · Little finger/.test(t)), 'every action twice: beat 2 is the second clap', g);
  // ---- the Back button (as in most Android apps) ----
  await page.goBack(); await wait(250);
  ok(await page.evaluate(() => !abRun && abView === 'settings') && await page.isVisible('#abSetup'), 'Back from the practice view: the settings');
  await page.goBack(); await wait(250);
  ok(await page.isVisible('#abHome'), 'Back again: the lesson numbers');
  await page.click('.ab-n[data-t="sarali"][data-n="3"]'); await wait(150);
  await page.click('.tab[data-tab="laya"]'); await wait(150); await page.click('.tab[data-tab="raga"]'); await wait(150); await page.click('.tab[data-tab="laya"]'); await wait(150);
  await page.goBack(); await wait(250);
  ok(await page.evaluate(() => $('.pane.on').dataset.pane) === 'raga', 'Back from Laya goes to Raga, whatever was opened before (tabs add no steps)');
  await page.click('.tab[data-tab="abhyasa"]'); await wait(150);
  ok(await page.isVisible('#abLesson') && await page.textContent('#abLessonTitle') === 'Sarali varisai 3', 'the tab remembers the open lesson');
  await page.click('#abRagaBtn'); await wait(150);
  await page.goBack(); await wait(250);
  ok(await page.isHidden('#mdAbRaga') && await page.isVisible('#abLesson'), 'Back closes a popup first');
  await page.click('#abRagaBtn'); await wait(150); await page.click('#mdAbRaga [data-close]'); await wait(200);
  await page.goBack(); await wait(250);
  ok(await page.isVisible('#abHome'), 'a popup closed by its X: the next Back goes up a level');
  await page.click('.ab-n[data-t="sarali"][data-n="3"]'); await wait(150);
  await page.click('.tab[data-tab="abhyasa"]'); await wait(150);
  ok(await page.isVisible('#abHome'), 'tapping the Abhyasa tab again goes to the lesson numbers');
  await page.goBack(); await wait(250);
  ok(await page.evaluate(() => $('.pane.on').dataset.pane) === 'laya', 'Back from the numbers: Laya');
  await page.goBack(); await wait(250); await page.goBack(); await wait(250);
  ok(await page.evaluate(() => $('.pane.on').dataset.pane) === 'svara', 'then Raga and Svara');
  await page.goBack(); await wait(300);
  ok(await page.isVisible('#toast') && /Press Back again to close the app/.test(await page.textContent('#toast')) && page.url().includes('index.html'), 'Back on Tanpura: asks to press Back again', await page.textContent('#toast'));
  await wait(2800);
  ok(await page.evaluate(() => history.state && history.state.srl) === 1, 'after a pause, the warning is ready again');
  await page.goBack(); await wait(300);
  ok(page.url().includes('index.html') && /Press Back again/.test(await page.textContent('#toast')), 'a Back after the pause warns again, not closes');
  // ---- alankara in Mohana ----
  await page.click('.tab[data-tab="abhyasa"]'); await page.click('.ab-n[data-t="alankara"][data-n="4"]'); await wait(150);
  ok(await page.textContent('#abLessonSub') === 'Jhampa tala (Mishra Jāthi) · 10 beats', 'Jhampa 10 beats', await page.textContent('#abLessonSub'));
  await page.click('#abRagaBtn'); await page.fill('#abRagaSearch', 'moha'); await page.click('#abRagaList .tu-rrow'); await wait(150);
  ok(await page.$$eval('#abNotes .ab-nl', r => r.length) === 6, 'Jhampa alankara in Mohana: 6 lines');
  await shot('7-alankara');
  await browser.close();
  return errors;
}
(async () => {
  for (const [name, vp, dark] of [['phone', { width: 390, height: 844 }, false], ['phone-dark', { width: 360, height: 780 }, true], ['laptop', { width: 1280, height: 800 }, false]]) {
    const errs = await run(name, vp, dark); ok(!errs.length, name + ': no page errors', errs);
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
