// The string helper in "Tune your strings": the picture, the arrow, the dot, the words and the ticks follow a live sound.
// Run: python3 -m http.server 8765 &  then  node tests/string_helper_test.js 8765
const { chromium } = require('playwright'); const SETUP = require('./testmic.js');
const URL = 'http://localhost:' + (process.argv[2] || '8765') + '/index.html', out = '/tmp/srl_helper'; require('fs').mkdirSync(out, { recursive: true });
let bad = 0; const ok = (v, m, x) => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', m, v || x === undefined ? '' : JSON.stringify(x)); };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const open = async (w, h, pre) => { const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.addInitScript(() => { ['srl_tour_seen', 'srl_offline_told', 'srl_inst_no'].forEach(k => localStorage.setItem(k, '1')); localStorage.setItem('srl_whats_seen', '2099'); });
    await p.goto(URL); await wait(1200); if (pre) await p.evaluate(pre); await p.evaluate(() => go('raga')); await wait(300); await p.tap('#tuTuneBtn'); await wait(500); return p; };
  const say = p => p.evaluate(() => $('#tsTool').textContent + '|' + $('#tsSay').innerText.replace(/\n+/g, ' ') + '|' + ts.view + '|' + $('#tsCents').textContent);
  const dot = p => p.evaluate(() => [parseFloat($('#tsDot').style.left), $('#tsDot').className]);
  const play = async (p, c, ms) => { await p.evaluate(c => T.tone(T.at(c)), c); await wait(ms); };
  const tapAt = (p, v, i) => p.evaluate(([v, i]) => { const r = $('#tsPic svg').getBoundingClientRect(), q = TS_G[v].at[i]; $('#tsPic').dispatchEvent(new MouseEvent('click', { clientX: r.left + (q[0] - 345 + ts.vbW / 2) / ts.vbW * r.width, clientY: r.top + (q[1] - 8) / 757 * r.height })); return tuLockString; }, [v, i]);

  // sizes: the sheet fits, nothing jumps
  for (const [w, h] of [[320, 568], [360, 640], [375, 667], [393, 852], [430, 932]]) {
    const p = await open(w, h), m = await p.evaluate(() => { const g = s => $(s).getBoundingClientRect(), md = $('#mdStrings .modal'); return { over: md.scrollHeight - md.clientHeight, x: md.scrollWidth - md.clientWidth, start: g('#stStart').bottom, adv: g('#tuStrAdvice').bottom, foot: g('.ts-foot').top, btn: [...document.querySelectorAll('.tu-str')].every(e => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().height >= 44) }; });
    ok(m.start <= h && m.x <= 0 && m.btn && (h < 700 || m.over <= 0), w + 'x' + h + ': Tuner on is on screen, the names fit' + (h < 700 ? '' : ', no scrolling'), m);
    ok(m.adv <= m.foot + 1, w + 'x' + h + ': the advice is fully seen above the button', m);
    await p.screenshot({ path: `${out}/${w}.png` }); ok(!p.errs.length, w + ': no page errors', p.errs); await p.context().close();
  }

  const p = await open(393, 852);
  ok(/Turn the tuner on/.test(await say(p)), 'before the tuner is on it says what to do', await say(p));
  await p.evaluate(SETUP); await wait(500);
  ok(/Bow one open string/.test(await say(p)), 'tuner on, silence: bow one open string', await say(p));
  // one string, from far off to in tune
  const H = [];
  for (const [c, re] of [[-180, /^Peg\|Low Sa string is far too low\. Keep turning the peg up, slowly\.\|pegs\|1[78]\d cents flat/], [-60, /^Peg\|Low Sa string is flat\. Turn the peg up just a little\.\|pegs\|(59|60|61) cents flat/], [-22, /^Fine tuner\|Low Sa string is a little flat\. Turn the screw a little clockwise\.\|fine\|2[123] cents flat/], [-9, /^Fine tuner\|Low Sa string is almost there\. Turn the screw a tiny bit clockwise\.\|fine\|(8|9|10) cents flat/]]) {
    await play(p, -1200 + c, 1300); const t = await say(p), d = await dot(p); H.push(d[0]); ok(re.test(t) && d[1] === 'live', 'low Sa ' + c + ' cents: ' + t, d); }
  ok(H.every((v, i) => !i || v > H[i - 1]) && H[3] < 45, 'the dot moves towards the green each time, and is not in it yet', H);
  await play(p, -1200, 1500); ok(/\|Low Sa string is in tune ✓ Now bow the Low Pa string\./.test(await say(p)) && await p.evaluate(() => ts.done[0] && !ts.done[1]), 'in tune: a tick, and which string is next', await say(p));
  // sharp
  await play(p, 702 + 150, 1200); ok(/^Peg\|Middle Pa string is far too high\. Keep turning the peg down, slowly\.\|pegs/.test(await say(p)), 'Pa 150 sharp: the peg, down', await say(p));
  ok(/Loosen more/.test(await p.textContent('#tsOver')), 'the label by the peg says Loosen more');
  await play(p, 702 + 20, 1500); ok(/^Fine tuner\|Middle Pa string is a little sharp\. Turn the screw a little anticlockwise\.\|fine/.test(await say(p)), 'Pa 20 sharp: the screw, anticlockwise', await say(p));
  // between bows
  await p.evaluate(() => T.off()); await wait(1500); ok(/a little sharp.*Last: /.test(await say(p)) && (await dot(p))[1] === 'last', 'silence: the last reading stays, faded', await say(p));
  // a slow slide, like turning a peg: the dot keeps moving with the note
  await p.evaluate(() => T.glide(T.at(-498 - 200), T.at(-498), 2.5)); const S = []; for (let i = 0; i < 32; i++) { await wait(100); const [x, c] = await dot(p); if (c === 'live') S.push(x); }
  ok(S.length > 18 && new Set(S).size > 15 && S[S.length - 1] > 47, 'a slow slide up 200 cents: the dot follows live', S);
  let lag = 0; await play(p, -498 - 40, 1200); const t0 = Date.now(); await p.evaluate(() => T.tone(T.at(-498 - 10))); while (Date.now() - t0 < 1500 && Math.abs(await p.evaluate(() => ts.dev) + 10) > 3) await wait(10); lag = Date.now() - t0;
  ok(lag < 600, 'a changed note reaches the dot in ' + lag + ' ms');
  // near the line between peg and fine tuner the picture does not flip
  await play(p, -498 - 24, 1300); let flips = 0, v = await p.evaluate(() => ts.view); for (let i = 0; i < 30; i++) { await p.evaluate(c => T.tone(T.at(c)), -498 - (i % 2 ? 27 : 33)); await wait(90); const n = await p.evaluate(() => ts.view); if (n !== v) { flips++; v = n; } }
  ok(flips <= 1, 'wavering around 30 cents: the picture does not flip back and forth', flips);
  // by hand
  await play(p, -498 - 60, 1500); await p.tap('.ts-tab[data-view="fine"]'); await wait(400); ok(await p.evaluate(() => ts.view === 'fine' && ts.msg.tool === 'pegs' && !/Tighten/.test($('#tsOver').textContent)), 'Fine tuners by hand: the picture changes, the advice stays with the peg');
  await p.evaluate(() => T.off()); await wait(300); await p.tap('.ts-tab[data-view="pegs"]');
  // tap a peg / a screw
  ok(await tapAt(p, 'pegs', 2) === 2, 'tapping the upper right peg picks the middle Sa'); await wait(300); ok(/should sound/.test(await say(p)), 'and plays its note', await say(p)); ok(await tapAt(p, 'pegs', 2) === -1, 'tapping it again lets go');
  for (const i of [0, 1, 3]) { ok(await tapAt(p, 'pegs', i) === i, 'peg ' + i); await tapAt(p, 'pegs', i); }
  await p.tap('.ts-tab[data-view="fine"]'); for (const i of [0, 1, 2, 3]) { ok(await tapAt(p, 'fine', i) === i, 'screw ' + i); await tapAt(p, 'fine', i); }
  // a chosen, loose string; another string; a fingered note
  await tapAt(p, 'fine', 0); await wait(2400); await play(p, -1200 - 420, 1300); ok(/Low Sa string is very loose/.test(await say(p)) && await p.evaluate(() => Math.abs(ts.dev + 420) < 6), 'a string 420 cents down is still read when it was chosen', await say(p));
  await play(p, -498, 1200); ok(/That sounds like the Low Pa string\. Bow the Low Sa string\./.test(await say(p)), 'another string while one is chosen: says so, no arrow', await say(p)); ok(!/Tighten|Loosen/.test(await p.textContent('#tsOver')), 'no arrow for the wrong string');
  await play(p, -1200, 1600); await p.evaluate(() => T.off()); await wait(1000); ok(await p.evaluate(() => tuLockString === -1 && ts.done[0]), 'once the chosen string is in tune it lets go by itself');
  await play(p, 200 + 150, 900); ok(/not close to an open string/.test(await say(p)), 'a note far from every string', await say(p));
  // a string that goes out again loses its tick
  await play(p, -1200 - 30, 1800); ok(await p.evaluate(() => !ts.done[0]), 'a string that slips loses its tick');
  for (const c of [-1200, -498, 0, 702]) await play(p, c, 1500); ok(/All four strings are in tune ✓/.test(await say(p)) && await p.evaluate(() => ts.done.every(Boolean)), 'all four', await say(p));
  // the tick: a voice or a bow that wobbles still gets it; a note that stops too early is asked for once more, and the words show no tick before there is one
  await p.evaluate(() => { T.off(); tsReset(); tsPaint(true); }); await wait(700); await play(p, -498, 420); await p.evaluate(() => T.off()); await wait(900);
  ok(/Low Pa string: nearly there Bow it once more and hold it for a second to get the/.test(await say(p)) && await p.evaluate(() => !ts.done[1] && !/✓/.test($('#tsSay b').textContent)), 'a note that stops too early: no tick yet, and it says what to do', await say(p));
  await play(p, -498, 900); ok(await p.evaluate(() => ts.done[1]), 'bowed once more: the tick'); await p.evaluate(() => { T.off(); tsReset(); tsPaint(true); }); await wait(700);
  { const t0 = Date.now(); let i = 0, t = 0; while (Date.now() - t0 < 4000 && !t) { await p.evaluate(c => T.tone(T.at(c)), 702 + [0, 9, 1, -9][i++ % 4]); await wait(110); if (await p.evaluate(() => ts.done[3])) t = Date.now() - t0; } ok(t > 600 && t < 3500, 'a wobble of 9 cents to both sides: the tick comes after ' + t + ' ms'); }
  // another string: the pegs again, until it is heard
  await play(p, 702 - 15, 900); ok(await p.evaluate(() => ts.view === 'fine'), 'a little flat: the fine tuners'); await p.evaluate(() => T.off()); await wait(300); await p.evaluate(() => $$('#tuStrRow .tu-str')[2].click()); await wait(100); ok(await p.evaluate(() => ts.view === 'pegs'), 'the next string tapped: back to the pegs');
  await p.evaluate(() => $$('#tuStrRow .tu-str')[2].click()); await wait(2200); await play(p, 100, 1200); ok(await p.evaluate(() => ts.view === 'pegs' && ts.sh === 2), 'a semitone off: the pegs'); await play(p, 702 - 12, 900); ok(await p.evaluate(() => ts.view === 'fine' && ts.sh === 3), 'straight to a string 12 cents off: the fine tuners'); await play(p, 0 - 90, 900); ok(await p.evaluate(() => ts.view === 'pegs' && ts.sh === 2), 'and straight to one 90 cents off: the pegs');
  await p.evaluate(() => T.off()); await wait(700);
  // the Sa changes: the ticks start again
  await p.tap('#tuTpUp'); await wait(600); ok(await p.evaluate(() => !ts.done[1]), 'another Sa: the ticks are cleared');
  await p.tap('#mdStrings [data-close]'); await wait(300); await p.evaluate(() => stOpen()); await wait(300); ok(await p.evaluate(() => ts.done.every(x => !x)), 'opened again: a fresh start');
  ok(!p.errs.length, 'no page errors', p.errs); await p.context().close();

  // the other tuning
  const q = await open(393, 852, () => { tuPrefs().strings = 'psps'; tuApplyStrings(); });
  ok(await q.textContent('#tuStrTitle') === 'Pa Sa Pa Sa tuning' && /^Low · G,Middle · C,Middle · G,High · C$/.test(await q.$$eval('.tu-str span', n => n.map(e => e.textContent).join())), 'Pa Sa Pa Sa: the names', await q.$$eval('.tu-str span', n => n.map(e => e.textContent)));
  await q.evaluate(SETUP); await wait(400); await play(q, 1200 - 15, 1200); ok(/High Sa string is a little flat/.test(await say(q)), 'high Sa string', await say(q));
  await b.close(); console.log(bad ? 'FAILED ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
