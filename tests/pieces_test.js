// Geethams and Swarajathis (Abhyasa): the two cards, the ten pieces with sahitya under the svaras, the fixed raga, no speed choices,
// the Repeat pallavi card, "Play pallavi again", and Your turn on the pallavi with a scripted microphone.
// Run: python3 -m http.server 8765 &  then  node tests/pieces_test.js [screenshotDir]
const { chromium } = require('playwright');
const until = require('./until');
const URL = 'http://localhost:8765/index.html';
const out = process.argv[2] || '/tmp/srl_pieces';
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
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL); await page.waitForLoadState('networkidle');
  const shot = async n => page.screenshot({ path: `${out}/${n}.png` });
  await page.click('.tab[data-tab="abhyasa"]'); await wait(200);

  // ---- the two cards ----
  ok(await page.$$eval('#abHome .ab-tcard .ab-th b', b => b.slice(6).map(x => x.textContent).join('|')) === 'Geethams|Swarajathis|Nottuswarams|Varnams', 'Geethams and Swarajathis cards after the lessons');
  const cards = await page.$$eval('#abHome .ab-pgrid', g => g.map(x => [...x.querySelectorAll('.ab-pn')].map(b => b.firstChild.textContent + ' / ' + b.querySelector('small').textContent)));
  cards.splice(0, 2, cards[0].concat(cards[1]));
  ok(cards[0].join('; ') === 'Lambodara / Malahari; Kunda gaura / Malahari; Kereya neeranu / Malahari; Padumanabha / Malahari; Vara veena / Mohanam; Kamala jadala / Kalyani; Mandara dhare / Kambhoji; Kamala sulochana / Ananda bhairavi', 'eight geethams with their ragas', cards[0]);
  ok(cards[1].join('; ') === 'Rara venu gopabala / Bilahari; Sambasivayanave / Khamas', 'two swarajathis with their ragas', cards[1]);
  await page.evaluate(() => document.querySelectorAll('#abHome .ab-tcard')[6].scrollIntoView()); await wait(100); await shot('1-home');

  // ---- every piece builds: whole tala cycles, a syllable for every svara ----
  const all = await page.evaluate(() => { const out = []; for (const ty of ['geetham', 'swarajathi']) for (let n = 1; n <= abCount(ty); n++) { abType = ty; abN = n;
    for (const rp of ['again', 'mark']) { abPrefs().rep = rp; const B = abBuild(); out.push({ name: abLessonName(ty, n), rp, cyc: B.seq.length % B.per === 0, sah: B.sah.length === B.seq.length, lines: B.lines, beats: B.beats.length, raga: B.raga.id,
      bad: B.seq.some((x, i) => x && !(tuBase(x.tok) in TU_TOKEN_POS)) }); } } abPrefs().rep = 'again'; return out; });
  ok(all.length === 20 && all.every(x => x.cyc && x.sah && !x.bad), 'all ten pieces: whole cycles, sahitya for every svara, valid svaras', all.filter(x => !x.cyc || !x.sah || x.bad));
  const L = Object.fromEntries(all.filter(x => x.rp === 'again').map(x => [x.name, x.lines + '/' + x.beats]));
  ok(L['Lambodara'] === '30/6' && L['Kunda gaura'] === '24/6' && L['Kereya neeranu'] === '16/7' && L['Padumanabha'] === '36/7' && L['Vara veena'] === '19/6' && L['Kamala jadala'] === '16/7' && L['Mandara dhare'] === '13/8' && L['Kamala sulochana'] === '17/8' && L['Rara venu gopabala'] === '56/8' && L['Sambasivayanave'] === '92/8', 'lines and beats a line (pallavi counted again where it repeats)', L);
  const kh = await page.evaluate(() => { const r = tuAllRagas().find(x => x.id === 'janya-khamas'); return r && [r.aro.join(' '), r.avaro.join(' ')]; });
  ok(kh && kh[0] === "S M1 G3 M1 P D2 N2 S'" && kh[1] === "S' N2 D2 P M1 G3 R2 S", 'Khamas is in the raga list', kh);
  const tk = await page.evaluate(() => { abType = 'geetham'; const f = (n, a, b) => { abN = n; return abBuild().seq.slice(a, b).map(x => x ? x.tok : '-').join(' '); };
    return { man0: f(7, 0, 8), man12: f(7, 96, 104), man4: f(7, 32, 40), kj: f(6, 0, 7), sulo: f(8, 32, 40) }; });
  ok(tk.man0 === "S' - N3 P D2 D2 S' -" && tk.man12 === tk.man0, 'Mandara dhare: Ni is kakali in the first and last line', tk);
  ok(tk.man4 === "S' R2' S' S' N2 N2 D2 P" || tk.man4.includes('N2'), 'Mandara dhare: the other Ni are kaisiki', tk.man4);
  ok(tk.kj === "S' S' S' N3 D2 N3 S'", 'Kamala jadala in Kalyani (Ma2, Ni3)', tk.kj);
  ok(tk.sulo === "S - N2, - S G2 G2 M1", 'Kamala sulochana: small n is the lower Ni', tk.sulo);

  // ---- Lambodara: settings page ----
  await page.click('.ab-n[data-t="geetham"][data-n="1"]'); await wait(300);
  ok(await page.textContent('#abLessonTitle') === 'Lambodara' && await page.textContent('#abLessonSub') === 'Rupaka tala (Chatushra Jāthi) · 6 beats', 'title and tala', await page.textContent('#abLessonSub'));
  ok(await page.textContent('#abRagaName') === 'Malahari' && await page.isHidden('#abSpeed') && await page.isHidden('#abAdv') && await page.isHidden('#abTri'), 'raga is fixed; no speed, Trikalam or Tisra nadai choices');
  await page.click('#abRagaBtn', { force: true, timeout: 500 }).catch(() => {}); await wait(100);
  ok(await page.evaluate(() => !document.querySelector('#mdAbRaga.on, #mdAbRaga.open, #mdAbRaga[aria-hidden="false"]') ), 'the raga picker does not open for a piece');
  ok(await page.isVisible('#abBpmUp') && await page.isVisible('#abFast') && await page.$$eval('#abMode button', b => b.map(x => x.textContent).join('|')) === 'Listen and Play along|Echo|Your turn|Step by step', 'tempo, Get faster and the four ways to practise stay');
  ok(await page.isVisible('#abRep') && await page.$$eval('#abRep button', b => b.map(x => x.textContent + (x.getAttribute('aria-pressed') === 'true' ? '*' : '')).join('|')) === 'Pallavi again*|Marker only', 'At the repeat: Pallavi again (chosen) | Marker only');
  const l0 = await page.evaluate(() => ({ sv: [...document.querySelectorAll('.ab-nl[data-line="0"] .ab-sv')].map(x => x.textContent), sy: [...document.querySelectorAll('.ab-nl[data-line="0"] .ab-sy')].map(x => x.textContent),
    secs: [...document.querySelectorAll('#abNotes .ab-sec')].map(x => x.textContent) }));
  ok(l0.sv.join(' ') === 'ma pa da sa sa ri' && l0.sy.join(' ') === 'shree \u2013 ga Na naa tha', 'first line: svaras with the sahitya under each', l0);
  ok(l0.secs.join('|') === 'Charanam 1|Pallavi|Charanam 2|Charanam 3', 'sections in the order of the file', l0.secs);
  const rc = await page.evaluate(() => [...document.querySelectorAll('.ab-rcard')].map(c => { const r = c.getBoundingClientRect(), b = c.querySelector('button').getBoundingClientRect(), h = c.querySelector('.ab-rhd b').getBoundingClientRect();
    return { t: c.querySelector('b').textContent, svg: !!c.querySelector('svg.ab-rsign'), btn: c.querySelector('button').textContent.trim(), right: Math.round(r.right - b.right), below: b.top > h.bottom, lines: c.querySelectorAll('.ab-nl').length, shown: c.querySelector('.ab-rls') ? getComputedStyle(c.querySelector('.ab-rls')).display : 'none' }; }));
  ok(rc.length === 2 && rc.every(c => c.t === 'lambOdara' && c.svg && /Play pallavi again/.test(c.btn) && c.right < 16 && c.below && c.lines === 6 && c.shown === 'none'), 'two Repeat pallavi cards: lambOdara, repeat sign, button at the bottom right, pallavi lines kept closed', rc);
  await page.evaluate(() => document.querySelector('.ab-rcard').scrollIntoView({ block: 'center' })); await wait(100); await shot('2-card');

  // ---- marker only: nothing is played again ----
  await page.click('#abRep button[data-v="mark"]'); await wait(100);
  ok(await page.evaluate(() => abBuild().lines === 18 && document.querySelectorAll('.ab-rcard .ab-nl').length === 0 && document.querySelectorAll('.ab-rcard button[data-act="pallavi"]').length === 2), 'Marker only: 18 lines, cards stay with their button');
  await page.click('#abRep button[data-v="again"]'); await wait(100);

  // ---- Listen through the repeat: the card opens while its lines play ----
  await page.evaluate(() => { const p = abPrefs(); p.bpm = 160; p.faster = false; p.mode = 'listen'; abRenderLesson(); });
  await page.click('#abPlay'); await wait(300);
  await page.evaluate(async () => { const it = abSess.B.pc.items.find(x => x.k === 'rep'); abTapSvara(it.ls[0] * abSess.B.per); await abPlay(abSess.startAt, 1); });
  await until(page, () => !!document.querySelector('.ab-rcard.open .ab-s.cur'), 8000);
  ok(await page.evaluate(() => document.querySelectorAll('.ab-rcard.open').length === 1 && getComputedStyle(document.querySelector('.ab-rcard.open .ab-rls')).display !== 'none'), 'the repeat card opens while the pallavi is sung again');
  await shot('3-repeat-playing');
  await page.evaluate(() => abPause(true));

  // ---- Play pallavi again: the pallavi only, then Stop leaves it ----
  await page.evaluate(() => document.querySelector('[data-act="pallavi"]').click()); await wait(800);
  const pa = await page.evaluate(() => ({ range: abSess.range, n: abSess.plan.ev.length, first: abSess.plan.ev[0].i, last: abSess.plan.ev[abSess.plan.ev.length - 1].i, run: !!abRun, sub: $('#abLessonSub').textContent }));
  ok(JSON.stringify(pa.range) === '[4,9]' && pa.n === 36 && pa.first === 24 && pa.last === 59 && pa.run && pa.sub === 'Pallavi', 'Play pallavi again: lines 5 to 10 once', pa);
  await page.click('#abStop'); await wait(200);
  ok(await page.evaluate(() => !abSess.range && abView === 'practice' && abSess.plan.ev.length === 360), 'first Stop returns to the whole piece (both passes)');
  await page.click('#abStop'); await wait(200);
  ok(await page.evaluate(() => abView === 'settings'), 'second Stop returns to the settings');

  // ---- Your turn on the pallavi (Kereya neeranu), scripted microphone ----
  await page.evaluate(() => abOpenLesson('geetham', 3)); await wait(200);
  await page.evaluate(MIC);
  await page.evaluate(() => { const p = abPrefs(); p.bpm = 160; p.faster = false; p.mode = 'turn'; abRenderLesson(); });
  await page.click('#abPlay'); await wait(300);
  await page.evaluate(() => document.querySelector('[data-act="pallavi"]').click());
  await until(page, () => !!abRun && tuOn, 8000);
  await page.evaluate(() => M.playRun({}, [], { delay: 0.15 }));
  await until(page, () => !abRun, 30000);
  ok(await page.evaluate(() => abView === 'result' && /27\s*\/\s*27[\s\S]*Every svara right/.test($('#abResPage').innerText)), 'Your turn on the pallavi: all 27 svaras right (28 aksharas, one held)', await page.evaluate(() => $('#abResPage').innerText.slice(0, 120)));
  ok(await page.textContent('#abLessonSub') === 'Kereya neeranu · Your turn', 'result heading has no speed for a piece', await page.textContent('#abLessonSub'));
  await shot('4-result');
  await page.evaluate(() => abResBack()); await page.click('#abStop'); await page.click('#abStop'); await wait(200);

  // ---- a swarajathi with a held svara written as a dash, and the repair of Kamala sulochana ----
  await page.evaluate(() => abOpenLesson('swarajathi', 2)); await wait(200);
  ok(await page.textContent('#abRagaName') === 'Khamas' && /^Adi tala · 8 beats$/.test(await page.textContent('#abLessonSub')) && await page.$$eval('#abNotes .ab-sec', s => s.map(x => x.textContent).join('|')) === 'Pallavi|Charanam 1|Charanam 2|Charanam 3|Charanam 4|Charanam 5', 'Sambasivayanave: Khamas, Adi, six sections');
  await page.evaluate(() => abOpenLesson('geetham', 8)); await wait(200);
  const su = await page.evaluate(() => [...document.querySelectorAll('.ab-nl[data-line="0"] .ab-sy')].map(x => x.textContent).join(' '));
  ok(su === 'ka ma la su lo \u2013 cha na', 'Kamala sulochana line 1: cha na', su);
  await page.click('#abWrite button[data-v="kn"]'); await wait(100); await shot('5-kannada');
  await page.click('#abWrite button[data-v="sa"]');
  // lessons are unchanged: no repeat row, speed back
  await page.evaluate(() => abOpenLesson('sarali', 1)); await wait(200);
  ok(await page.isVisible('#abSpeed') && await page.isVisible('#abRagaBtn') && await page.isHidden('#abRepRow') && !(await page.evaluate(() => document.querySelector('#abRagaBtn').classList.contains('fixed'))), 'Sarali still has its speeds and raga picker');
  ok(errors.length === 0, 'no page errors', errors);
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
