// Sadhana: equal chances in Svara call, 5 to 30 svaras, the octaves for Voice and Violin, the full-range walk, and holding every svara with a countdown.
// Lessons: a long sound delay (Bluetooth earphones) is not marked late. Run: node tests/sadhana_range_test.js 8765
const { chromium } = require('playwright'); const fs = require('fs'), until = require('./until');
const SETUP = require('./testmic'), port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  ' + JSON.stringify(x))); if (!c) bad++; };
const src = fs.readFileSync(__dirname + '/guide_shots.js', 'utf8'), MIC = eval('(' + src.slice(src.indexOf('const MIC = ') + 12, src.indexOf('const until')).trim().replace(/;\s*$/, '') + ')');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  let c = await b.newContext({ viewport: { width: 393, height: 852 } }), p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  const init = () => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_fs_hint', '1'); };
  await p.addInitScript(init); await p.goto('http://localhost:' + port + '/index.html'); await p.waitForTimeout(400); await p.click('.tab[data-tab="raga"]');
  await p.addInitScript(require('./autoready'));
  const raga = re => p.evaluate(re => { tuPrefs().raga = tuAllRagas().find(r => new RegExp(re, 'i').test(r.name)).id; tuLoadRaga(); tuRender(); }, re);
  await raga('^mayamalavagowla'); await p.click('#tuModeSeg [data-mode="voice"]'); await p.click('#tuViewSeg button[data-view="practice"]'); await p.click('.pr-mode[data-pmode="call"]');
  // equal chances
  const deal = await p.evaluate(() => { const q = prPrefs(); q.notes = 'raga'; const o = { gap: 0, twice: 0, uneven: 0 }; for (const oct of ['m', 'lmu']) { q.oct = oct; const P = prPool(), n = P.length; let prev = null; const seq = []; for (let k = 0; k < n * 300; k++) { const x = prFromBag(P, prev); if (prev && x.idx === prev.idx) o.twice++; seq.push(x.idx); prev = x; } for (let k = 0; k < seq.length; k += n) if (new Set(seq.slice(k, k + n)).size !== n) o.gap++; const cnt = {}; seq.forEach(i => cnt[i] = (cnt[i] || 0) + 1); if (Math.max(...Object.values(cnt)) - Math.min(...Object.values(cnt)) > 0) o.uneven++; } return o; });
  ok(deal.gap === 0 && deal.twice === 0 && deal.uneven === 0, 'every svara comes once before any repeats, never twice in a row, all equally often', deal);
  ok(await p.evaluate(() => { const o = []; for (let r = 0; r < 200; r++) { prBag = { key: '', left: [] }; const P = (prPrefs().oct = 'm', prPool()), s = new Set(); let prev = null; for (let i = 0; i < 10; i++) { prev = prFromBag(P, prev); s.add(prev.idx); } o.push(s.size); } return Math.min(...o); }) === 7, 'a round of 10 in Mayamalavagowla always has all 7 svaras');
  ok((await p.$$eval('#prRound option', n => n.map(o => o.value).join())) === '5,10,15,20,25,30', 'rounds of 5 to 30, in fives');
  // octaves
  const range = async (mode, kind) => { await p.click('#tuModeSeg [data-mode="' + mode + '"]'); return p.evaluate(kind => { const q = prPrefs(); q.oct = 'lmu'; q.hoct = 'lmu'; const P = prPool(kind); return prShort(P[0]) + ' ' + prShort(P[P.length - 1]) + ' ' + P.length; }, kind); };
  const got = [await range('voice', 'call'), await range('voice', 'hold'), await range('violin', 'call'), await range('violin', 'hold')].map(x => x.normalize('NFD'));
  ok(got.join('|') === ['Ṃa1 Ṗa 16', 'P̣a Ṁa1 14', 'Ṣa Ṗa 19', 'Ṣa Ṁa1 18'].map(x => x.normalize('NFD')).join('|'), 'Voice: lower Ma to upper Pa (holding: lower Pa to upper Ma). Violin: from the low Sa string', got);
  // the full-range walk, in every raga
  const full = await p.evaluate(() => { const bad = [], OWN = ['Asaveri', 'Bageshri', 'Gowlipantu', 'Ramakriya', 'Ritigowla'];   // these ragas have phrases that leave the range (Asaveri: N S P D P, never N P), so the walk follows the raga and may stop short or go a little past
    prPrefs().dir = 'full'; for (const m of ['voice', 'violin']) for (const r of tuAllRagas()) { tuMode = m; tuRaga = r; const q = prWalkSeq().list, R = prRange('walk'), ix = q.map(x => x.idx), names = new Set(r.aro.concat(r.avaro).map(t => TU_TOKEN_POS[tuBase(t)])); if (ix[0] !== 0 || ix[ix.length - 1] !== 0 || (!OWN.includes(r.name) && (Math.min(...ix) < R.lo || Math.max(...ix) > R.hi || Math.min(...ix) > -3)) || Math.max(...ix) < 16 || (!['Darbar', 'Ritigowla'].includes(r.name) && ix.some((x, i) => i && x === ix[i - 1])) || ix.some(x => !names.has(((x % 12) + 12) % 12))) bad.push(m + ' ' + r.name + ': ' + q.map(prShort).join(' ')); } prPrefs().dir = 'both'; return { bad: bad.slice(0, 5), n: tuAllRagas().length }; });
  ok(full.bad.length === 0, 'Full range: Sa to the top, to the bottom and back to Sa, in all ' + full.n + ' ragas', full.bad);
  // the lowest and highest svaras are really heard
  await p.evaluate(SETUP); await p.waitForTimeout(300);
  for (const [mode, ix] of [['voice', [-7, 19]], ['violin', [-12, 19]]]) { await p.click('#tuModeSeg [data-mode="' + mode + '"]'); for (const i of ix) { await p.evaluate(i => T.tone(tuSaHz() * Math.pow(2, i / 12)), i); await p.waitForTimeout(700); ok(await p.evaluate(() => tuCur) === i, mode + ' at Sa = C: svara ' + i + ' is heard', await p.evaluate(() => tuCur)); await p.evaluate(() => T.off()); await p.waitForTimeout(250); } }
  // hold several svaras: Random, 5 of them
  await p.click('#tuModeSeg [data-mode="voice"]'); await raga('^mohanam'); await p.click('#prBack'); await p.click('.pr-mode[data-pmode="hold"]');
  const pick = (id, v) => p.click(`.pr-chipset[data-chipfor="${id}"] [data-v="${v}"]`);
  for (let i = 0; i < 2; i++) await p.click('.pr-chipset[data-chipfor="prHoldN"] [data-step="-1"]'); await pick('prHoldLen', '5'); await pick('prCall', 'both'); await p.evaluate(() => { prPrefs().hoct = 'm'; prRenderHome(); });
  ok(await p.evaluate(() => !$('#prHoldOct').closest('.pr-row').hidden && /^5 svaras, 5 seconds each/.test($('#prNoteLine').textContent)), 'All svaras, 5 of them, in the middle octave', await p.evaluate(() => $('#prNoteLine').textContent));
  await p.click('#prStart'); await p.click('#prRdyGo').catch(() => {}); await p.waitForFunction(() => /svara in/.test($('#prAsk').textContent), null, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(300);
  ok(await p.evaluate(() => /^First svara in 5$/.test($('#prAsk').textContent) && $('#prBig').textContent !== '?' && !$('#prSkip').hidden && $('#prProg').textContent === '1 of 5'), 'a 5 second countdown; the svara is shown (Play only is for Svara call)', await p.evaluate(() => $('#prAsk').textContent));
  const t0 = Date.now(), order = []; await p.waitForFunction(() => pr.phase === 'wait'); const cd = (Date.now() - t0) / 1000; ok(cd > 4 && cd < 5.6, 'it lasts 5 seconds', cd);
  for (let i = 0; i < 5; i++) {
    await p.waitForFunction(i => pr.i === i && pr.phase === 'wait', i, { timeout: 9000 }); order.push(await p.evaluate(() => pr.target.idx));
    if (i === 1) { await p.click('#prSkip'); continue; }
    await p.evaluate(() => { const c = pr.target; T.tone(T.at(c.oct * 1200 + TU_POS_CENTS[TU_TOKEN_POS[c.tok]])); });
    await p.waitForFunction(() => pr.phase === 'hold', null, { timeout: 4000 }); if (i === 0) ok(await p.evaluate(() => $('#prBig').textContent === prName(pr.target)), 'once you are on it, its name shows');
    await p.waitForFunction(i => pr.phase === 'done' || pr.i > i, i, { timeout: 9000 }); await p.evaluate(() => T.off());
    if (i === 0) { await p.waitForTimeout(150); ok(await p.evaluate(() => /^Next svara in/.test($('#prAsk').textContent) && /was in tune \d+% of the time/.test($('#prMsg').textContent)), 'the next countdown says how the last one went', await p.evaluate(() => $('#prMsg').textContent)); }
  }
  ok(new Set(order).size === 5, 'every svara of the raga came once', order);
  const res = await p.evaluate(() => ({ big: $('#prSumBig').textContent, rows: $$('#prRows .rs-row').map(e => e.innerText.replace(/\s+/g, ' ')) }));
  ok(res.big === '4 / 5' && res.rows.length === 5 && res.rows.some(r => /Skipped/.test(r)), 'the result has a row for each, low to high', res);
  await c.close();
  // a long delay in the lessons
  for (const [mode, delay] of [['turn', 0.65], ['echo', 0.65], ['turn', 0.95]]) {
    c = await b.newContext({ viewport: { width: 393, height: 852 } }); p = await c.newPage(); p.on('pageerror', e => errs.push(String(e))); await p.addInitScript(init);
    await p.goto('http://localhost:' + port + '/index.html'); await p.waitForTimeout(400); await p.click('.tab[data-tab="abhyasa"]'); await p.click('.ab-n[data-t="sarali"][data-n="1"]'); await p.waitForTimeout(300);
    await p.evaluate(MIC); await p.click('#abMode button[data-v="' + mode + '"]'); await p.evaluate(() => { abPrefs().bpm = 80; persistLazy(); abRenderLesson(); }); await p.click('#abPlay'); await p.click('#abPlay'); await until(p, () => !!abRun && tuOn, 5000);
    await p.evaluate(([d, k]) => M.playRun({ [3 + k]: 45 }, [], { delay: d, shift: { [6 + k]: 0.4 } }), [delay, mode === 'echo' ? 8 : 0]); /* Echo: the app's own 8 svaras come first */ await until(p, () => !abRun, 60000); await p.waitForTimeout(400);
    const r = await p.evaluate(() => ({ off: abResult.off, bad: abResult.all.filter(m => m.c !== 'ok').map(m => m.i + ':' + m.text), txt: $('#abResPage').innerText.replace(/\s+/g, ' ') }));
    ok(Math.abs(r.off - delay) < 0.17 && r.bad.length === 2 && /^3:sharp/.test(r.bad[0]) && /^6:late/.test(r.bad[1]), mode + ', ' + delay + ' s delay: only the two real mistakes are marked', r.bad.concat(r.off));
    ok(/that is allowed for/.test(r.txt), mode + ': a long delay is mentioned once');
    await p.click('#abResPage .ab-rpw .wr'); ok(/4\d cents sharp/.test(await p.$eval('.ab-rpd', e => e.innerText)), mode + ': tapping a svara shows the cents'); await c.close();
  }
  ok(errs.length === 0, 'no page errors', errs); await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
