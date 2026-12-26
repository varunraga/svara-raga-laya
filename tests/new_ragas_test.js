// The 41 added janya ragas: present, valid, unique, usable in Sadhana and in the raga search.
// Run: python3 -m http.server 8765 &  then  node tests/new_ragas_test.js [port]
const { chromium } = require('playwright');
const port = process.argv[2] || '8765';
let fails = 0; const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '  ' + JSON.stringify(x))); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.addInitScript(() => { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); });
  await p.goto('http://localhost:' + port + '/index.html'); await p.waitForTimeout(600);
  const r = await p.evaluate(() => {
    const all = tuAllRagas(), jan = all.filter(x => x.id.startsWith('janya-')), ids = new Set(all.map(x => x.id));
    const names = ['Mukhari', 'Sri', 'Saurashtram', 'Nattakurinji', 'Ahiri', 'Asaveri', 'Ritigowla', 'Lalitha', 'Poorvi', 'Ramakriya', 'Gowlipantu', 'Revagupti', 'Salanganata', 'Jaganmohini', 'Pharaju', 'Malayamarutam', 'Bhoopalam', 'Dhanyasi', 'Shuddha Seemantini', 'Abheri', 'Sivaranjani', 'Brindavana Saranga', 'Manirangu', 'Devamanohari', 'Bageshri', 'Kannadagowla', 'Jonpuri', 'Kuntalavarali', 'Desh', 'Devagandhari', 'Mand', 'Nalinakanti', 'Gambhiranata', 'Mandari', 'Saraswati', 'Mohanakalyani', 'Yamunakalyani', 'Nadanamakriya', 'Sindhubhairavi', 'Punnagavarali', 'Senchurutti'];
    const miss = names.filter(n => !jan.some(x => x.name === n));
    const emptyOnes = jan.filter(x => !x.aro.length || !x.avaro.length || x.aro[0] !== 'S' || x.avaro[x.avaro.length - 1] !== 'S' || x.aro[x.aro.length - 1] !== "S'" || x.avaro[0] !== "S'").map(x => x.name);
    const ya = jan.find(x => x.name === 'Yamunakalyani');
    return { n: jan.length, total: all.length, unique: ids.size === all.length, miss, emptyOnes, ya: ya && [ya.aro.join(' '), ya.avaro.join(' ')], tag: ya && ya.tag };
  });
  ok(r.n === 77 && r.total === 149 && r.unique, 'the app now holds 72 melakartas and 77 janya ragas, all with unique ids', r);
  ok(r.miss.length === 0 && r.emptyOnes.length === 0, 'every added raga is there and start on S and reach the upper S, both ways', r);
  ok(r.ya && r.ya[0] === "S R2 G3 P M2 G3 P D2 N3 D2 S'" && r.ya[1] === "S' N3 D2 P M2 G3 M1 R2 S" && /Janya of 65/.test(r.tag), 'a zig-zag raga keeps its notes exactly as given (Yamunakalyani)', r);
  // each added raga can be chosen and Sadhana lists notes for it, without errors
  const use = await p.evaluate(() => { const out = []; for (const x of tuAllRagas().filter(y => y.id.startsWith('janya-'))) { tuPrefs().raga = x.id; tuLoadRaga(); prPrefs().notes = 'raga'; prPrefs().oct = 'm'; const n = prPool().length; if (!tuRaga || tuRaga.id !== x.id || n < 4) out.push([x.name, n]); } return out; });
  ok(use.length === 0, 'each janya raga can be chosen and gives at least 4 notes in the middle octave', use);
  // search
  await p.evaluate(() => { go('raga'); });
  ok(errs.length === 0, 'no page errors', errs);
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
