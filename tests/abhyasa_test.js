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
    // play the run's marked svaras; changes: {index in the run's events: cents to add}
    playRun(changes = {}, skip = []) {
      const R = window.abRunInfo, sa = R.saHz;
      R.ev.forEach((e, k) => { if (!e.score || !e.tok || skip.includes(k)) return;
        const c = tuOct(e.tok) * 1200 + TU_POS_CENTS[TU_TOKEN_POS[tuBase(e.tok)]] + (changes[k] || 0);
        M.note(sa * Math.pow(2, c / 1200), R.t0 + e.at * R.aks + 0.03, e.len * R.aks - 0.02); });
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
  ok(await page.$$eval('#abTypes .pr-mode', b => b.map(x => x.querySelector('b').textContent).join('|')) === 'Sarali varisai|Jhanti varisai|Dhatu varisai|Mandra sthayi varisai|Tara sthayi varisai|Alankaras', name + ': six lesson types');
  await shot('1-home');
  await page.click('[data-abtype="sarali"]'); await wait(150);
  const cards = await page.$$eval('#abLessons .ab-les', b => b.map(x => [...x.querySelectorAll('.ab-sv')].map(s => s.textContent)));
  ok(cards.length === 15, name + ': 15 Sarali lessons listed', cards.length);
  ok(cards[3][0] === 'S R G S | R G | S R' && cards[3][1].normalize('NFC') === 'Ṡ N D Ṡ | N D | Ṡ N'.normalize('NFC'), name + ': Sarali 4 shows its svaras (fixed Ṡ)', cards[3]);
  await shot('2-list');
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
  ok(d.lens.jhanti.join() === '32,80,160,160,160,160,160,160,160', 'Jhanti lengths', d.lens.jhanti);
  ok(d.lens.dhatu.join() === '32,32,32,32,160,160' && d.lens.mandra.join() === '32,48,64,80' && d.lens.tara.join() === '32,48,64,80', 'Dhatu / Mandra / Tara lengths');
  ok(d.lens.alankara.join() === '140,100,60,100,70,140,40', 'Alankara lengths (10 lines each, in its own tala)', d.lens.alankara);
  ok(d.s1sh === "S R2 G3 M1 P D2 N3 S' S' N3 D2 P M1 G3 R2 S", 'Sarali 1 in Shankarabharanam uses its own svaras', d.s1sh);
  ok(d.a1 === 'S R1 G3 M1 G3 R1 S R1 G3 R1 S R1 G3 M1', 'Alankara 1 first line as on the sheet', d.a1);
  ok(d.a4 === 'S R1 G3 S R1 S R1 G3 M1 ,' && d.a6 === 'S R1 , G3 , S , R1 G3 , M1 , M1 ,', 'Alankara 4 and 6 keep their held aksharas', [d.a4, d.a6]);
  ok(d.mandra === "G3 R1 S N3, D1, P, D1, N3," && d.tara === "D1 N3 S' R1' G3' M1' G3' R1'", 'Mandra and tara notes in the right octave', [d.mandra, d.tara]);
  ok(d.jh7 === 'S , S R1 , R1 G3 G3', 'Jhanti 7 with its gaps', d.jh7);
  ok(d.moh === 6 && d.mohL === 'R2 G3 P D2 P G3 R2 G3 P G3 R2 G3 P D2', 'Mohana: 6 lines, notes taken from its own scale', [d.moh, d.mohL]);
  ok(d.varisai.length === 72 && d.varisai.every(x => /^mela\d+$/.test(x)), 'Varisai ragas: the 72 melakartas only', d.varisai.length);
  ok(['Mohanam', 'Hindolam', 'Sriranjani', 'Abhogi', 'Hamsadhwani', 'Madhyamavati'].every(n => d.alk.includes(n)) && !d.alk.includes('Bilahari') && !d.alk.includes('Arabhi') && !d.alk.includes('Begada') && d.alk.length > 72, 'Alankara ragas: melakartas plus same-up-and-down janyas', d.alk.length);

  // ---- a lesson page ----
  await page.click('[data-abn="1"]'); await wait(200);
  ok(/Mayamalavagowla · 15/.test(await page.textContent('#abRagaName')), 'default raga Mayamalavagowla');
  ok(await page.textContent('#abTala') === 'Adi · 8 beats', 'tala Adi · 8 beats');
  ok(/C .*from the Tanpura/.test(await page.textContent('#abSa')), 'Sa from the Tanpura', await page.textContent('#abSa'));
  ok(await page.$$eval('#abMode .pr-ch', b => b.map(x => x.textContent).join('|')) === 'Listen|Play along|Your turn|Echo', 'four ways to practise');
  await page.click('#abMode .pr-ch[data-v="turn"]'); await wait(60);
  ok(/only the tala beat/.test(await page.textContent('#abModeDesc')), 'Your turn explained');
  ok(await page.isHidden('#abSoundRow'), 'no note-sound row for Your turn');
  await page.click('#abSpeed .pr-ch[data-v="4"]'); await wait(60);
  ok(await page.$$eval('#abMode .pr-ch', b => b.map(x => x.textContent).join('|')) === 'Listen|Play along', '3rd speed: only Listen and Play along');
  await page.click('#abSpeed .pr-ch[data-v="1"]'); await wait(60);
  ok(await page.$eval('#abMode .pr-ch[aria-pressed="true"]', x => x.dataset.v) === 'turn', 'back to 1st speed keeps Your turn');
  ok(await page.$eval('#abTpSlot', x => !!x.querySelector('#tuTp')), 'Tanpura strip on the lesson page');
  await shot('3-lesson');
  // raga picker
  await page.click('#abRagaBtn'); await wait(150);
  ok(await page.$$eval('#abRagaList .tu-rrow', r => r.length) === 72, 'picker shows 72 ragas for a varisai');
  await page.fill('#abRagaSearch', '29'); await wait(100);
  await page.click('#abRagaList .tu-rrow'); await wait(150);
  ok(/Dheerasankarabharanam/.test(await page.textContent('#abRagaName')), 'picked Shankarabharanam');
  ok(await page.$$eval('#abNotes .ab-a', a => a.slice(0, 8).map(x => x.textContent.normalize('NFC')).join(' ')) === 'S R G M P D N Ṡ'.normalize('NFC'), 'notation shown');
  // ---- Listen at a fast tempo ----
  await page.click('#abMode .pr-ch[data-v="listen"]');
  for (let i = 0; i < 20; i++) await page.click('#abBpmUp');
  ok(await page.textContent('#abBpm') === '160', 'tempo up to 160');
  await page.click('#abStart'); await wait(2200);
  ok(await page.isVisible('#abStop') && await page.$$eval('#abNotes .ab-a.cur', a => a.length) === 1, 'Listen: playing with the current svara lit');
  ok(await page.evaluate(() => window.tuLastNote && !!window.tuLastNote.voice), 'Listen: the app plays notes');
  await shot('4-listen');
  await until(page, () => !abRun, 15000);
  ok(await page.isVisible('#abStart') && await page.isHidden('#abResult'), 'Listen ends back on the lesson page');

  // ---- Your turn, marked through the tuner ----
  await page.evaluate(MIC);
  await page.click('#abMode .pr-ch[data-v="turn"]');
  for (let i = 0; i < 12; i++) await page.click('#abBpmDown');
  ok(await page.textContent('#abBpm') === '100', 'tempo 100');
  await page.click('#abStart'); await until(page, () => !!window.abRunInfo && tuOn, 5000);
  // student: index 2 wrong (plays Ma instead of Ga), index 5 flat by 30 cents, index 9 not played
  await page.evaluate(() => M.playRun({ 2: 112 + 6, 5: -30 }, [9]));
  await wait(1500); await shot('5-turn');
  await until(page, () => !abRun, 25000);
  const res = await page.evaluate(() => ({ marks: Object.fromEntries(Object.entries(abResult.marks).map(([k, m]) => [k, m.c + (m.why ? ':' + m.why : '')])), big: $('#abResBig').textContent, again: $('#abAgainList').textContent }));
  ok(res.marks[2] && res.marks[2].startsWith('off:Wrong'), 'wrong svara marked red', res.marks[2]);
  ok(res.marks[5] === 'near:A little flat', 'flat svara marked amber', res.marks[5]);
  ok(res.marks[9] === 'off:Not heard', 'missed svara marked red', res.marks[9]);
  const good = Object.entries(res.marks).filter(([k]) => !['2', '5', '9'].includes(k)).map(([, v]) => v);
  ok(good.length === 13 && good.every(v => v === 'ok'), 'the other 13 svaras green', good);
  ok(res.big === '13 of 16 right', 'score shown', res.big);
  ok(/Line 1/.test(res.again) && /heard Ma1/.test(res.again), 'lines to practise again, with what was heard', res.again);
  ok(await page.evaluate(() => !tuOn), 'microphone off afterwards');
  await page.evaluate(() => window.scrollTo(0, 0)); await shot('6-result');
  await page.evaluate(() => $('#abResult').scrollIntoView()); await shot('6b-result');

  // ---- Echo ----
  await page.click('#abDone'); await wait(100);
  await page.click('#abMode .pr-ch[data-v="echo"]');
  for (let i = 0; i < 8; i++) await page.click('#abBpmUp');
  await page.click('#abStart'); await until(page, () => !!window.abRunInfo && tuOn, 5000);
  const plan = await page.evaluate(() => ({ app: abRunInfo.ev.filter(e => e.play).length, you: abRunInfo.ev.filter(e => e.score).length }));
  ok(plan.app === 16 && plan.you === 16, 'Echo: the app plays each line, then you', plan);
  await page.evaluate(() => M.playRun());
  await until(page, () => !abRun, 30000);
  ok(await page.textContent('#abResBig') === '16 of 16 right', 'Echo all right', await page.textContent('#abResBig'));
  ok(await page.isHidden('#abAgainBox'), 'nothing to practise again');
  await page.click('#abDone');

  // ---- leaving the tab stops a run ----
  await page.click('#abMode .pr-ch[data-v="listen"]'); await page.click('#abStart'); await wait(600);
  await page.click('.tab[data-tab="raga"]'); await wait(200);
  ok(await page.evaluate(() => !abRun), 'switching tab stops the lesson');
  ok(await page.evaluate(() => !!$('#tuTp').closest('#paneRaga')), 'Tanpura strip back on the Raga tab');
  // alankara list
  await page.click('.tab[data-tab="abhyasa"]'); await page.click('[data-ab-back="list"]'); await page.click('[data-ab-back="home"]'); await page.click('[data-abtype="alankara"]'); await wait(150);
  ok(await page.$$eval('#abLessons .ab-lt b', b => b.map(x => x.textContent).join('|')) === 'Dhruva tala|Matya tala|Rupaka tala|Jhampa tala|Triputa tala|Ata tala|Eka tala', 'alankaras with their talas');
  await page.click('[data-abn="4"]'); await wait(150);
  ok(await page.textContent('#abTala') === 'Jhampa (Mishra jati) · 10 beats', 'Jhampa 10 beats', await page.textContent('#abTala'));
  await page.click('#abRagaBtn'); await page.fill('#abRagaSearch', 'moha'); await page.click('#abRagaList .tu-rrow'); await wait(150);
  ok(await page.$$eval('#abNotes .ab-row', r => r.length) === 6, 'Jhampa alankara in Mohana: 6 lines');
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
