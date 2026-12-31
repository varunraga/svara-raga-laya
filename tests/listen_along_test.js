const { chromium } = require('playwright');
const port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) bad++; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const c = await b.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true }); const p = await c.newPage();
  p.on('pageerror', e => errs.push(String(e)));
  await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); });
  await p.goto('http://localhost:' + port + '/index.html'); await p.waitForTimeout(400);
  await p.click('.tab[data-tab="abhyasa"]'); await p.waitForTimeout(300);
  // a saved Listen choice from an older version becomes the merged mode
  await p.evaluate(() => { abPrefs().mode = 'listen'; abOpenLesson('sarali', 1); }); await p.waitForTimeout(300);
  ok(await p.$$eval('#abMode button', b => b.map(x => x.textContent).join('|')) === 'Listen|Play along|Echo|Your turn|Step by step', 'modes and their order');
  ok(await p.$eval('#abMode button[aria-pressed="true"]', b => b.textContent) === 'Listen', 'Listen is the first mode and the default');
  ok(await p.evaluate(() => !document.querySelector('#abSecRepeat').hidden && !document.querySelector('#abSecRepeat').closest('.ab-grp:not(#abSecRepeat)')), 'Repeat sits in its own card');
  const lis = await p.evaluate(() => { abOpenPractice(); const P = abSess.plan, n = abSess.B.seq.length; const r = { n: P.ev.length / n, first: P.ev[0].stage, soft: P.ev.filter(e => e.soft).length, score: P.ev.some(e => e.score) }; abExitPractice(); abPrefs().mode = 'along'; abOpenLesson('sarali', 1); return r; });
  ok(lis.n === 1 && lis.first === 'listen' && lis.soft === 0 && !lis.score, 'Listen: one pass, nothing marked, lesson at full volume', lis);
  const one = await p.evaluate(() => { abOpenPractice(); const P = abSess.plan, n = abSess.B.seq.length; const st = P.ev.map(e => e.stage); return { n: P.ev.length / n, first: st[0], mid: st[n], soft: P.ev.filter(e => e.soft).length / n, score: P.ev.some(e => e.score), along: P.beats.filter(b => b.st === 'along').length, listen: P.beats.filter(b => b.st === 'listen').length, rounds: P.rounds }; });
  ok(one.n === 1 && one.first === 'along' && one.soft === 1 && !one.score && one.along > 0 && one.listen === 0, 'Play along: one pass, lesson softer, tala clearer, nothing marked', one);
  ok(await p.evaluate(() => { document.querySelector('#abPlay').click(); return true; }) && (await p.waitForTimeout(5600), /Play along/.test(await p.textContent('#abPinSub'))), 'page says Play along', await p.textContent('#abPinSub'));
  await p.click('#abPlay'); await p.click('#abStop'); await p.waitForTimeout(200);
  // the sound: in the second pass the lesson goes through the softer path and the tala ticks are louder
  await p.evaluate(() => { abExitPractice(); abPrefs().bpm = 400; abPrefs().mode = 'along'; abOpenLesson('sarali', 1); window.__c = { soft: 0, loud: 0, mul: 0 }; const nt = window.tuNoteTo, ac = window.abClick; window.tuNoteTo = function (t, w, d, g) { if (abSess && g === abSess.soft) window.__c.soft++; else window.__c.loud++; return nt.apply(this, arguments); }; window.abClick = function (w, g, s, d, m) { if (m > 1) window.__c.mul++; return ac.apply(this, arguments); }; abOpenPractice(); });
  await p.click('#abPlay'); await p.waitForTimeout(9000);
  const snd = await p.evaluate(() => window.__c); ok(snd.soft > 0 && snd.mul > 0, 'Play along: lesson through the soft path, tala ticks louder', snd);
  await p.click('#abPlay'); await p.click('#abStop'); await p.waitForTimeout(200);
  await p.evaluate(() => { abPrefs().bpm = 60; });
  await p.evaluate(() => { abPrefs().loop = 3; abOpenLesson('sarali', 1); abOpenPractice(); });
  const rep = await p.evaluate(() => { const P = abSess.plan, n = abSess.B.seq.length; return { len: P.ev.length / n, order: [0, 1, 2].map(k => P.ev[k * n].stage).join(',') }; });
  ok(rep.len === 3 && rep.order === 'along,along,along', 'Repeat 3 repeats Play along', rep);
  await p.evaluate(() => { abExitPractice(); abPrefs().loop = 1; abPrefs().mode = 'steps'; abOpenLesson('sarali', 1); abOpenPractice(); });
  const st = await p.evaluate(() => { const P = abSess.plan, n = abSess.B.seq.length; return { stages: [0, 1, 2].map(k => P.ev[k * n].stage).join(','), soft: P.ev[n].soft, mark: P.ev[2 * n].score }; });
  ok(st.stages === 'listen,along,turn' && st.soft && st.mark, 'Step by step: listen, play along (soft), then Your turn (marked)', st);
  await p.evaluate(() => { abExitPractice(); abPrefs().mode = 'along'; });
  // Nottuswarams: played twice as fast, written the same
  const nt = await p.evaluate(() => { abOpenLesson('nottu', 1); abPrefs().bpm = 80; abOpenPractice(); const P = abSess.plan; const e = P.ev.find(x => x.i === 1); return { dur: P.ev[1].ts - P.ev[0].ts, beat: 60 / 80, bpm: P.ev[0].bpm, fast: P.fast }; });
  ok(Math.abs(nt.dur - nt.beat / 2) < 1e-6 && nt.bpm === 80 && nt.fast === 2, 'Nottuswarams: each beat takes half as long, the shown tempo is unchanged', nt);
  const rows = await p.evaluate(() => { const bt = [...document.querySelectorAll('#abNotes .ab-bt')]; const tops = bt.slice(0, 12).map(x => x.offsetTop); return { first: tops.slice(0, 6).every(t => t === tops[0]), second: tops.slice(6).every(t => t === tops[6]) && tops[6] > tops[0] }; });
  ok(rows.first && rows.second, 'Rupaka: 2+4 (six boxes) on one row', rows);
  await p.evaluate(() => abExitPractice());
  const comp = await p.evaluate(() => { abOpenLesson('nottu', 2); return document.querySelector('.ab-comp') && document.querySelector('.ab-comp').textContent; });
  ok(comp === 'Composer: Sri Muttuswami Dikshitar', 'Nottuswarams: composer on top of the notation', comp);
  ok(await p.evaluate(() => { abOpenLesson('geetham', 1); return !document.querySelector('.ab-comp'); }), 'Geethams: no composer line');
  // Varnams
  const vn = await p.evaluate(() => { abOpenLesson('varnam', 1); const sec = document.querySelector('.ab-sec'); const cs = getComputedStyle(sec); return { comp: document.querySelector('.ab-comp').textContent, bold: +cs.fontWeight >= 700, nopart: !document.querySelector('#abPart'), txt: [...[...document.querySelectorAll('#abNotes .ab-nt')][0].querySelectorAll('.ab-gr')].map(x => [...x.querySelectorAll('.ab-bar')].map(b => b.textContent).join('')), cols: [...[...document.querySelectorAll('#abNotes .ab-nt')][0].querySelectorAll('.ab-gr')].map(x => x.querySelectorAll('.ab-gc').length).join() }; });
  ok(vn.comp === 'Composer: Ramnad Sreenivasa Iyengar' && vn.bold && vn.nopart && vn.txt.length === 4 && vn.txt.join(' ') === '|| | | ||' && vn.cols === '8,8,8,8', 'Varnam settings: composer, bold heading, 4 rows of 8 columns to an avartana, || at the start and end, | after the laghu and the first dhrutam', vn);
  const rr = await p.evaluate(() => { abOpenLesson('nottu', 1); return [...[...document.querySelectorAll('#abNotes .ab-nt')][0].querySelectorAll('.ab-gr')].map(x => [...x.querySelectorAll('.ab-bar')].map(b => b.textContent).join('')); });
  ok(rr.length === 1 && rr[0] === '|| | ||'.replace(/ /g, ''), 'Rupaka: one avartana on one line, || at the start and the end, | after the dhrutam', rr);
  const sp = await p.evaluate(() => { const o = {}; for (const v of ['1', '2', '3']) { abPrefs().vsp = v; abPrefs().vpart = 'p'; abPrefs().mode = 'along'; abOpenLesson('varnam', 2); abOpenPractice(); const P = abSess.plan; o[v] = { beats: Math.round(P.ev[0].dur * 1000) / 1000, sp: P.ev[0].sp, modes: abModesFor(abSpd(), false).map(m => m.id).join(), name: abSpName(P.ev[0].sp) }; abExitPractice(); } return o; });
  ok(sp['1'].sp === 2 && sp['2'].sp === 4 && sp['3'].sp === 3 && sp['1'].name === '1st speed' && sp['2'].name === '2nd speed' && sp['3'].name === 'Tishra', 'Varnam speeds: 1st = 2 svaras a beat, 2nd = 4, Tishra = 3', sp);
  ok(sp['1'].modes === 'listen,along,echo,turn,steps' && sp['2'].modes === 'listen,along' && sp['3'].modes === 'listen,along', 'Your turn and Echo only in 1st speed', sp);
  // Tishra: whole cycles; only the Mukthayi swaram is sung again where needed
  const tj = await p.evaluate(() => { const o = []; for (let n = 1; n <= 5; n++) { abPrefs().vsp = '3'; abPrefs().vpart = 'both'; abPrefs().mode = 'along'; abOpenLesson('varnam', n); abOpenPractice(); const P = abSess.plan, beat = 60 / abPrefs().bpm, nb = abSess.B.beats.length; const per = {}; P.ev.forEach(e => { if (e.stage === 'listen') per[e.pt] = (per[e.pt] || 0) + e.dur; }); o.push({ n, cycles: Object.values(per).map(x => Math.round(x / beat / nb * 1000) / 1000), mk: [...new Set(P.ev.filter(e => e.mk).map(e => e.mk))].join() }); abExitPractice(); } return o; });
  ok(tj.every(x => x.cycles.every(c => Math.abs(c - Math.round(c)) < 1e-6)), 'Tishra ends on the last beat of the tala for every part', tj);
  ok(tj[1].mk === 'Mukthayi swaram' && tj.filter((x, i) => i !== 1).every(x => !x.mk), 'in the Poorvanga only the Mukthayi swaram is repeated', tj);
  // the whole varnam plays; the Uttaranga is the Charanam between every Chittai swaram and again at the end
  const pt = await p.evaluate(() => { abPrefs().vsp = '1'; abPrefs().mode = 'turn'; abOpenLesson('varnam', 2); abOpenPractice(); const P = abSess.plan, seen = []; P.ev.forEach(e => { if (e.pt === 1 && e.un && seen[seen.length - 1] !== e.un + e.round) seen.push(e.un + e.round); }); return { chipsHidden: document.querySelector('#abPinPart').hidden, parts: P.parts.map(x => x.name).join(), order: seen.map(x => x.replace(/0$/, '')).join(' > ') }; });
  ok(pt.chipsHidden && pt.parts === 'Poorvanga,Uttaranga' && pt.order === 'Charanam > Chittai swaram 1 > Charanam > Chittai swaram 2 > Charanam > Chittai swaram 3 > Charanam > Chittai swaram 4 > Charanam', 'no part chips; Poorvanga then the Uttaranga with the Charanam between every Chittai swaram and at the end', pt);
  const rp = await p.evaluate(() => { abPrefs().loop = 2; abPrefs().mode = 'listen'; abOpenLesson('varnam', 2); abOpenPractice(); const P = abSess.plan, f = P.ev.filter(e => e.stage === 'listen'), seq = f.filter((e, i, a) => i === 0 || e.pt !== a[i - 1].pt || e.round !== a[i - 1].round).map(e => e.pt + '.' + e.round).join(' '); abPrefs().loop = 1; return seq; });
  ok(rp === '0.0 0.1 1.0 1.1', 'Repeat 2: Poorvanga twice, then the whole Uttaranga sequence twice', rp);
  ok(await p.evaluate(() => /Repeat/.test(document.querySelector('#abRepBtn').textContent) && !!document.querySelector('#abRepBtn svg')), 'Repeat button has an icon');
  ok(!errs.length, 'no page errors ' + errs.join(';')); await b.close(); process.exit(bad ? 1 : 0);
})();
