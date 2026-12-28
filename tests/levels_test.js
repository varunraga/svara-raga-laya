// Level (Easy / Medium / Hard): straight runs, prayogas, dhatu jumps. Checks phrases for many ragas.
// Run: node tests/levels_test.js 8765
const { chromium } = require('playwright');
const port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  ' + JSON.stringify(x))); if (!c) bad++; };
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true }), p = await c.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); });
  await p.goto('http://localhost:' + port + '/index.html'); await p.waitForTimeout(400);
  const names = ['Mayamalavagowla', 'Kalyani', 'Shankarabharanam', 'Mohanam', 'Hindolam', 'Hamsadhwani', 'Sriranjani', 'Sahana', 'Begada', 'Poorvikalyani', 'Purvikalyani', 'Athana', 'Atana', 'Arabhi', 'Abheri', 'Kedaragowla', 'Bilahari', 'Kambhoji'];
  const res = await p.evaluate(names => {
    const all = tuAllRagas(), out = {};
    for (const nm of names) {
      const r = all.find(x => x.name.replace(/ \(.*\)$/, '').toLowerCase() === nm.toLowerCase()); if (!r) continue;
      tuPrefs().raga = r.id; tuLoadRaga();
      const A = etNotesOf(tuRaga.aro), V = etNotesOf(tuRaga.avaro), linear = etLinear(), lad = etLadder().map(c => c.idx), has = new Set(A.concat(V).map(c => c.idx));
      const o = { id: r.id, linear, vak: !(A.every((c, i) => !i || c.idx > A[i - 1].idx) && V.every((c, i) => !i || c.idx < V[i - 1].idx)), aro: tuRaga.aro.join(' '), avaro: tuRaga.avaro.join(' '), levels: {} };
      for (const lvl of ['easy', 'medium', 'hard']) {
        const kinds = {}, badOnes = []; const samples = new Set();
        for (let i = 0; i < 500; i++) {
          pr = { lvl, seen: new Set(), lastDir: '', len: [0, 2, 3, 4, 5][i % 5] };
          const ph = etPhrase(pr.len), idx = ph.notes.map(c => c.idx);
          kinds[ph.dir] = (kinds[ph.dir] || 0) + 1; const mono0 = idx.every((x, k) => !k || x > idx[k - 1]) || idx.every((x, k) => !k || x < idx[k - 1]); if (!mono0) kinds.twist = (kinds.twist || 0) + 1;
          if (ph.notes.some(c => !has.has(c.idx))) badOnes.push('note not in raga: ' + ph.key);
          if (ph.notes.some((c, k) => k && c.idx === ph.notes[k - 1].idx)) badOnes.push('repeat: ' + ph.key);
          if (ph.dir === 'up' || ph.dir === 'down') { const q = (ph.dir === 'up' ? A : V).map(c => c.tok + c.oct).join(' '); if (!(' ' + q + ' ').includes(' ' + ph.key + ' ')) badOnes.push('not a slice: ' + ph.key); }
          if (ph.dir === 'prayoga' || ph.dir === 'dhatu') { if (!ph.notes.every(c => lad.includes(c.idx))) badOnes.push('off the ladder: ' + ph.key); }
          if (ph.dir === 'dhatu' && !linear) badOnes.push('dhatu in a non-linear raga: ' + ph.key);
          if (ph.dir === 'dhatu') { const mono = idx.every((x, k) => !k || x > idx[k - 1]) || idx.every((x, k) => !k || x < idx[k - 1]); if (mono && ph.notes.length > 2) badOnes.push('dhatu is a run: ' + ph.key); }
          if (samples.size < 400 && (!mono0 || ph.dir === 'prayoga' || ph.dir === 'dhatu')) samples.add(ph.dir + ':' + ph.notes.map(c => TU_SHORT[c.tok]).join(' '));
        }
        o.levels[lvl] = { kinds, bad: badOnes.slice(0, 3), ex: [...samples].slice(0, 8) };
      }
      out[nm] = o;
    }
    return out;
  }, names);
  const got = Object.keys(res); console.log('ragas found:', got.join(', '));
  for (const nm of got) {
    const o = res[nm], L = o.levels;
    ok(!L.easy.bad.length && !L.medium.bad.length && !L.hard.bad.length, nm + ': every phrase valid', [L.easy.bad, L.medium.bad, L.hard.bad]);
    ok(Object.keys(L.easy.kinds).every(k => k === 'up' || k === 'down' || k === 'twist') && (L.easy.kinds.twist || 0) <= (res[nm].vak ? 500 : 0) && !L.easy.kinds.prayoga, nm + ': Easy only straight runs (' + JSON.stringify(L.easy.kinds) + ')', L.easy.kinds);
    ok(!L.medium.kinds.dhatu && (L.medium.kinds.prayoga || 0) + (L.medium.kinds.up || 0) + (L.medium.kinds.down || 0) === 500, nm + ': Medium has no dhatu', L.medium.kinds);
    if (o.vak) ok((L.medium.kinds.twist || 0) > 20 && (L.easy.kinds.twist || 0) < (L.medium.kinds.twist || 0), nm + ': zig-zag raga: its own twists come at Medium, fewer at Easy (' + (L.easy.kinds.twist || 0) + ' vs ' + (L.medium.kinds.twist || 0) + ')', [L.easy.kinds, L.medium.kinds]);
    ok(o.linear ? (L.hard.kinds.dhatu || 0) > 0 : !L.hard.kinds.dhatu, nm + ': Hard has dhatu only in a straight-scale raga (' + (o.linear ? 'straight' : 'not straight') + ')', L.hard.kinds);
    console.log('  ' + nm + ' medium ex: ' + L.medium.ex.slice(0, 4).join(' | ') + '\n  ' + nm + ' hard ex: ' + L.hard.ex.filter(x => x.startsWith('dhatu')).slice(0, 4).join(' | '));
  }
  ok(got.includes('Mohanam') && res.Mohanam.linear && (res.Mohanam.levels.medium.kinds.prayoga || 0) > 50, 'Mohanam: prayogas come at Medium', res.Mohanam && res.Mohanam.levels.medium.kinds);
  ok(got.includes('Sahana') ? !res.Sahana.linear : true, 'Sahana is a zig-zag raga', got.includes('Sahana') && res.Sahana.aro);
  ok(errs.length === 0, 'no page errors', errs);
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(bad ? 1 : 0);
})();
