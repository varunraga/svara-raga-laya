// Makes the pictures used in the in-app Guide: real screenshots of the app at phone size, with numbered gold pins
// on the parts the Guide talks about. Small webp files go to img/guide/ and the file sizes are written into
// index.html (between the GUIDE_IMG markers), so run this again whenever the screens change:
//   python3 -m http.server 8765 &   then   NODE_PATH=$(npm root -g) node tests/guide_shots.js
// The picture names carry a version (-v1). If a picture is changed, change its version, because phones keep
// pictures under the same name for good.
const { chromium } = require('playwright');
const fs = require('fs'), cp = require('child_process'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'img', 'guide'); fs.mkdirSync(OUT, { recursive: true });
const TMP = '/tmp/srl_guide_png'; fs.mkdirSync(TMP, { recursive: true });
const URL = 'http://localhost:8765/index.html';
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
const until = require('./until');
// Sadhana: open one type's setup page (with a raga chosen), or fill the result page with a scripted round
const SD = kind => async p => { await p.evaluate(() => { tuMode = 'violin'; const r = tuAllRagas().find(x => /mohanam/i.test(x.name)) || tuAllRagas()[0]; tuPrefs().raga = r.id; tuLoadRaga(); tuRender && tuRender(); }); await p.click('#tuViewSeg button:nth-child(2)'); await wait(400); await p.click('.pr-mode[data-pmode=' + kind + ']'); await wait(600); };
const SDRES = kind => async p => { await SD(kind)(p); await p.evaluate(kind => {
  const seq = [-3, 'r:4', 'm', 22, -6, 'r:12', -2, 'm', 9, -4];
  let list; if (kind === 'walk') list = prWalkSeq().list; else list = Array.from({ length: 10 }, (_, i) => prPool()[(i * 3) % prPool().length]);
  if (kind === 'hold') { prPrefs().mode = 'hold'; const pool = prPool(), t = pool.find(x => x.tok === 'P' && x.oct === 0) || pool[0]; pr = { kind: 'hold', target: t, len: 8000, startedAt: performance.now() - 9000, samples: [], results: [], list: [], timer: null };
    for (let i = 0; i < 80; i++) pr.samples.push({ t: i * 100, dev: i < 6 || i > 70 ? null : Math.round(Math.sin(i / 5) * 9 + (i > 40 && i < 52 ? 14 : 0) + 3) }); prFinishHold(); return; }
  pr = { kind, list, results: [], startedAt: performance.now() - 71000, timer: null, i: 0 };
  list.forEach((c, i) => { const s = seq[i % seq.length]; if (s === 'm') pr.results.push({ c, result: 'missed', wrongs: [c.idx + 1, c.idx - 1, c.idx + 1] }); else if (typeof s === 'string' || i % 5 === 4) pr.results.push({ c, result: 'retry', tries: 1, wrongs: [c.idx - 1], took: 2600, cents: typeof s === 'string' ? +s.slice(2) : s }); else pr.results.push({ c, result: 'first', took: 1500 + i * 90, cents: s }); });
  prFinish(); }, kind); await wait(500); };
// Lessons: play a scripted Your turn (one wrong svara, one flat, one not heard) and stay on the result page
const LESSONRES = async p => { await p.click('.ab-n[data-t="sarali"][data-n="4"]'); await wait(400); await p.evaluate(MIC); await p.click('#abMode button[data-v="turn"]');
  await p.evaluate(() => { const q = abPrefs(); q.bpm = 120; persistLazy(); abRenderLesson(); }); await p.click('#abPlay'); await p.click('#abPlay'); await until(p, () => !!abRun && tuOn, 5000);
  await p.evaluate(() => M.playRun({ 2: 118, 5: -30 }, [9], { delay: 0.25 })); await until(p, () => !abRun, 90000); await wait(600); };
const V = 'v26';   // every picture was taken again on 1 Jan 2027; a picture retaken alone later gets its own v: in SHOTS
// The full-screen Tuner, really listening: a violin-like tone at Ga3, a little sharp, goes in as the microphone
const TUNER = view => async p => { await p.evaluate(MIC); await p.evaluate(async v => { const r = tuAllRagas().find(x => /^mohanam/i.test(x.name)) || tuAllRagas()[0]; tuPrefs().raga = r.id; tuLoadRaga(); tuMode = 'violin'; tuPrefs().tourG = tuPrefs().tourB = 1; tfOpen(v); tuReadyDone = true; tuReadySync(); await tuStart(window.abTestStream); M.note(tuSaHz() * Math.pow(2, 400 / 1200), getSharedAudioCtx().currentTime + .1, 30); }, view); await wait(3200); };
const LIVE = async p => { await p.evaluate(() => { tuMode = 'violin'; tuState.listening = true; tuState.state = 'note'; tuState.dev = 14; tuCur = 9; tuPaint(); }); await wait(400); };

// pins: [selector, number, where, which]   where: tl (default) | tr | l | r | c ;  which = nth match of the selector
const SHOTS = [
  { name: 'search', v: 'v27', chrome: true, tab: 'svara', setup: async p => { await p.click('#btnSearch'); await p.fill('#srIn', 'kalyani'); await p.evaluate(() => { const i = $('#srIn'); i.blur(); }); await wait(300); }, from: null, h: 620, pins: [['.sr-f', 1, 'tl'], ['#srMic', 2, 'b'], ['#srY .sr', 3, 'tl', 1], ['#srY .sr-b', 4, 'tl']] },
  { name: 'overview', v: 'v28', chrome: true, tab: 'svara', from: null, h: 844, pins: [['.tab[data-tab="svara"]', 1, 'tl'], ['.tab[data-tab="raga"]', 2, 'tl'], ['.tab[data-tab="laya"]', 3, 'tl'], ['.tab[data-tab="abhyasa"]', 4, 'tl'], ['#btnSearch', 5, 'b'], ['#btnTheme', 6, 'b'], ['#btnSettings', 7, 'b']] },
  { name: 'svara-tanpura', tab: 'svara', from: '#tpHost', h: 470, to: ['#tpMicMatch'], pins: [['#tpPlay', 1], ['#tpScaleChips', 2], ['#tpStringSeg', 3], ['#tpSourceSeg', 4], ['#tpVol', 5, 'tl'], ['#tpMicMatch', 6]] },
  { name: 'svara-synth', tab: 'svara', setup: async p => { await p.click('#tpSourceSeg button[data-v="synth"]'); await wait(300); }, from: '#tpHost', h: 420, to: ['#tpVol'], pins: [['#tpSourceSeg', 1], ['#tpTempoField', 2, 'tr'], ['#tpVol', 3, 'tl']] },
  { name: 'svara-metronome', tab: 'svara', from: '#mtSec', h: 160, to: ['#mtSec'], pins: [['#mtPlay', 1], ['#mtDown', 2], ['#mtBpm', 3], ['#mtUp', 4], ['#mtVol', 5, 'tl']] },
  { name: 'svara-more', tab: 'svara', setup: async p => { await p.click('#tpSourceSeg button[data-v="synth"]'); await wait(200); await p.click('#tpMore summary'); await wait(300); }, from: '#tpMore', h: 420, to: ['#tpMore'], pins: [['#tpFineVal', 1, 'tl'], ['#tpFineDown', 2], ['#tpFineUp', 3], ['#tpToneSeg', 4], ['#tpPauseSeg', 5], ['#tpSleepSeg', 6]] },
  { name: 'raga-tuner', v: 'v35', vh: 1300, tab: 'raga', setup: LIVE, from: '#tuHost', h: 1010, to: ['#vbTuHost'], pins: [['#tuViewSeg', 1], ['#tuModeSeg', 2], ['#tuSaLine', 3], ['#tuRagaBtn', 4], ['#tuSwPlay', 5], ['#tuOnG', 6, 'bl'], ['#tuOnB', 7, 'bl']] },
  { name: 'raga-gauge', v: 'v29', chrome: true, vh: 844, tab: 'raga', setup: TUNER('gauge'), from: null, h: 844, pins: [['#tfSw', 1, 'tl'], ['#tuBig', 2], ['.tu-gauge', 3], ['#tuLadder', 4]] },
  { name: 'raga-board', v: 'v29', chrome: true, vh: 844, tab: 'raga', setup: TUNER('board'), from: null, h: 844, pins: [['#vbTuHost .vb-svg', 1, 'tl'], ['#vbTuHost .vb-hit', 2, 'tr', 2], ['#vbTuHost .vb-cap', 3], ['#tfStrip', 4], ['#tfMore', 5, 'bl']] },
  { name: 'raga-strings', chrome: true, tab: 'raga', setup: async p => { await p.evaluate(() => { stOpen(); Object.assign(tuState, { listening: true, state: 'note', string: 1, strNear: 1, strNearDev: 60, stringDev: -60 }); ts.done[0] = true; for (let i = 0; i < 8; i++) tsPaint(); tsPaint(true); }); await wait(600); }, from: '#mdStrings .modal', h: 590, to: ['#tuStrings'], pins: [['#tuStrTitle', 1, 'r'], ['#tuStrRow', 2, 'tl'], ['#tuStrAdvice', 3, 'tr']] },
  { name: 'raga-sadhana', v: 'v35', vh: 1300, tab: 'raga', setup: async p => { await p.click('#tuViewSeg button:nth-child(2)'); await wait(500); }, from: '#tuHost', h: 900, to: ['#prView .pr-mode', 4], pins: [['#tuViewSeg', 1], ['#prView .pr-mode', 2, 'tl', 0], ['#prView .pr-mode', 3, 'tl', 1], ['#prView .pr-mode', 4, 'tl', 2], ['#prView .pr-mode', 5, 'tl', 3], ['#prView .pr-mode', 6, 'tl', 4]] },
  { name: 'sadhana-call', v: 'v30', vh: 1800, to: ['#prStart'], tab: 'raga', setup: SD('call'), from: '#tuHost', h: 1500, pins: [['#prPickSlot', 1], ['.pr-set .pr-row:not([hidden])', 2, 'tl', 0], ['.pr-set .pr-row:not([hidden])', 3, 'tl', 1], ['.pr-set .pr-row:not([hidden])', 4, 'tl', 2], ['.pr-set .pr-row:not([hidden])', 5, 'tl', 3], ['.pr-set .pr-row:not([hidden])', 6, 'tl', 4], ['#prStart', 7]] },
  { name: 'sadhana-walk', v: 'v30', vh: 1500, to: ['#prStart'], tab: 'raga', setup: SD('walk'), from: '#tuHost', h: 1200, pins: [['#prPickSlot', 1], ['.pr-set .pr-row:not([hidden])', 2, 'tl', 0], ['.pr-set .pr-row:not([hidden])', 3, 'tl', 1], ['.pr-set .pr-row:not([hidden])', 4, 'tl', 2], ['.pr-set .pr-row:not([hidden])', 5, 'tl', 3], ['#prStart', 6]] },
  { name: 'sadhana-hold', v: 'v30', vh: 2400, to: ['#prStart'], tab: 'raga', setup: async p => { await SD('hold')(p); await p.evaluate(() => { const q = prPrefs(); q.holdPick = ['S', 'G3', 'P']; q.holdN = 9; q.hoct = 'lmu'; prRenderHome(); }); await wait(300); }, from: '#tuHost', h: 2000, pins: [['#prPickSlot', 1], ...[0, 1, 2, 3, 4, 5].map(k => ['.pr-set .pr-row:not([hidden])', k + 2, 'tl', k]), ['#prStart', 8]] },
  { name: 'sadhana-round', chrome: true, vh: 844, tab: 'raga', setup: async p => { await SD('call')(p); await p.evaluate(MIC); await p.evaluate(async () => { prPrefs().view = 'board'; prPrefs().call = 'show'; await tuStart(window.abTestStream); $('#prStart').click(); }); await wait(400); await p.evaluate(() => { const g = $('#prRdyGo'); if (g && !$('#prRdy').hidden) g.click(); }); await wait(500); await p.evaluate(() => { pr.i = 2; pr.cur.c = prPool().find(x => x.tok === 'G3'); clearTimeout(pr.timer); prRenderRun(); M.note(tuSaHz() * Math.pow(2, 376 / 1200), getSharedAudioCtx().currentTime + .1, 30); }); await wait(420); }, from: null, h: 844, pins: [['#prRunBack', 1, 'tl'], ['#prSw', 2, 'tl'], ['#prCard', 3, 'tl'], ['#vbPrHost .vb-svg', 4, 'tl'], ['#prDock', 5, 'tl']] },
  { name: 'sadhana-res-call', v: 'v30', vh: 1400, tab: 'raga', setup: async p => { await SDRES('call')(p); await p.click('#prRows .rs-item:nth-child(2) .rs-row'); await wait(200); }, from: '#tuHost', h: 460, to: ['#prWeakBtn'], pins: [['.rs-top', 1, 'r'], ['#prRows', 2], ['#prTip', 3], ['#prAgain', 4], ['#prDone', 5], ['#prWeakBtn', 6]] },
  { name: 'sadhana-res-walk', v: 'v30', vh: 1400, tab: 'raga', setup: SDRES('walk'), from: '#tuHost', h: 460, to: ['#prAgain'], pins: [['.rs-top', 1, 'r'], ['#prRows', 2], ['#prAll', 3, 'r'], ['#prTip', 4], ['#prAgain', 5], ['#prDone', 6]] },
  { name: 'sadhana-res-hold', v: 'v30', vh: 1400, tab: 'raga', setup: SDRES('hold'), from: '#tuHost', h: 460, to: ['#prAgain'], pins: [['.rs-top', 1, 'r'], ['#prRows .rs-row', 2, 'tl', 0], ['#prRows .pr-trace', 3], ['#prRows .rs-more ul', 4], ['#prTip', 5], ['#prAgain', 6], ['#prDone', 7]] },
  { name: 'raga-dock', v: 'v29', chrome: true, vh: 844, tab: 'raga', setup: TUNER('gauge'), from: null, h: 844, pins: [['#tuStart', 1, 'tl'], ['#tuRefBtn', 2, 'tl'], ['#tuDock > :not(.tu-dock1)', 3, 'tl'], ['#tfBack', 4, 'tl']] },
  { name: 'laya-choose', v: 'v29', vh: 1000, tab: 'laya', from: '#talaHost', h: 330, to: ['#talaStatus'], pins: [['#tselBtn', 1], ['#talaTotal', 2, 'r'], ['#talaBuildFold', 3]] },
  { name: 'laya-build', v: 'v31', vh: 1300, tab: 'laya', setup: async p => { await p.click('#talaBuildFold summary'); await wait(400); }, from: '#talaBuildFold', h: 760, to: ['#talaBuildFold'], pins: [['#tbSum', 1, 'tl'], ['#tbJaati', 2, 'tl'], ['#tbKalai', 3, 'tl'], ['#tbNadai', 4, 'tl']] },
  { name: 'laya-play', v: 'v32', vh: 1000, tab: 'laya', from: '#talaStatus', h: 640, to: ['#talaTap'], pins: [['#talaViewSw', 1], ['#talaStatus', 2, 'tl'], ['#talaHandPhoto', 3, 'tl'], ['#talaTpStrip', 4], ['#talaBpmMinus', 5], ['#talaTap', 6], ['#talaTickToggleBtn', 7]] },
  { name: 'laya-practice', v: 'v27', tab: 'laya', setup: async p => { await p.click('#talaPractice summary'); await wait(300); }, from: '#talaPlay', h: 200, to: ['#talaPractice'], pins: [['#talaPlay', 1], ['#talaTrainBtn', 2], ['#talaCountInBtn', 3], ['#talaAccentBtn', 4]] },
  { name: 'laya-hand', tab: 'laya', setup: async p => { await p.click('#talaHbgTog'); await wait(400); }, vh: 1100, from: '#talaHbgOpts', h: 420, to: ['#talaHandPhoto'], pins: [['#talaHbgOpts', 1, 'tl'], ['#talaHbgOpts button', 2, 'b', 0]] },
  { name: 'abhyasa-home', v: 'v28', tab: 'abhyasa', setup: async p => { await p.click('#abFind'); await wait(300); await p.evaluate(() => { const l = document.getElementById('abFlist'); l.style.maxHeight = '150px'; }); await wait(200); }, from: '#abHome', h: 720, pins: [['.ab-find', 1, 'tl'], ['#abRt', 2, 'tl'], ['#abFlist .ab-fi', 3, 'tl', 0]] },
  { name: 'abhyasa-routine', v: 'v34', vh: 1000, tab: 'abhyasa', setup: async p => { await p.evaluate(() => { abPrefs().routine = [{ t: 'sarali', a: 1, b: 3, sp: 1, mode: 'along', bpm: 70 }, { t: 'jhanti', a: 1, b: 1, sp: 1, mode: 'listen', bpm: 60 }, { t: 'alankara', a: 1, b: 7, sp: 'tri', mode: 'along', bpm: 50 }]; abRtOpenEditor(); }); await wait(600); }, from: '#mdAbRoutine .modal-hd', h: 620, to: ['.rt-foot'], pins: [['.open .rt-top', 1, 'tl'], ['.open .rt-two', 2, 'r'], ['.open .rt-seg', 3, 'r'], ['.open .rt-bpm', 4, 'r'], ['.open .rt-how', 5, 'r'], ['.ab-rtrow:not(.open)', 6, 'tl', 0], ['#abRtAdd', 7, 'tl'], ['#abRtClear', 8, 'r']] },
  { name: 'abhyasa-settings', vh: 1000, tab: 'abhyasa', setup: async p => { await p.click('.ab-n[data-t="sarali"][data-n="4"]'); await wait(500); }, hide2: ['#abBar'], from: '#abSetup', h: 800, to: ['#abSecRepeat'], pins: [['#abSetup .ab-grp', 1, 'tl', 0], ['#abSetup .ab-grp', 2, 'tl', 1], ['#abSetup .ab-grp', 3, 'tl', 2], ['#abSecRepeat', 4, 'tl']] },
  { name: 'abhyasa-settings2', vh: 1300, tab: 'abhyasa', setup: async p => { await p.click('.ab-n[data-t="sarali"][data-n="4"]'); await wait(500); await p.evaluate(() => { document.getElementById('abAdv').open = true; }); await wait(200); }, from: ['#abSetup .ab-grp', 5], h: 800, to: ['#abSetup .ab-grp', 7], pins: [['#abSetup .ab-grp', 1, 'tl', 5], ['#abSetup .ab-grp', 2, 'tl', 6], ['#abSetup .ab-grp', 3, 'tl', 7]] },
  { name: 'abhyasa-modes', vh: 1300, tab: 'abhyasa', setup: async p => { await p.click('.ab-n[data-t="sarali"][data-n="4"]'); await wait(500); }, from: ['#abSetup .ab-grp', 5], h: 300, to: ['#abSetup .ab-grp', 5], pins: [['#abMode button', 1, 'tl', 0], ['#abMode button', 2, 'tl', 1], ['#abMode button', 3, 'tl', 2], ['#abMode button', 4, 'tl', 3], ['#abMode button', 5, 'tl', 4]] },
  { name: 'abhyasa-res-score', vh: 1300, tab: 'abhyasa', setup: LESSONRES, from: '#abResPage', h: 560, to: ['#abHearAll'], pins: [['#abResPage .rs-top', 1, 'r'], ['#abResPage .ab-rpk', 2, 'tl', 0], ['#abResPage .ab-rpk', 3, 'tl', 1], ['#abResPage .rs-tip', 4], ['#abHearAll', 5]] },
  { name: 'abhyasa-res-lines', vh: 1300, tab: 'abhyasa', setup: LESSONRES, from: '#abResPage .ab-rpleg', h: 700, to: ['#abResPage .ab-rpl', 1], pins: [['#abResPage .ab-rpsv', 1, 'r', 0], ['#abResPage .ab-rpsv .c-off', 2, 'tl', 0], ['#abResPage .ab-rpsv .c-near', 3, 'tl', 0], ['#abResPage .ab-rpw', 4, 'r', 0], ['#abResPage .ab-hear', 5, 'tl', 0], ['#abResPage .ab-rpline', 6, 'tl', 0]] },
  { name: 'abhyasa-res-btns', vh: 1300, tab: 'abhyasa', setup: LESSONRES, from: '#abResPage .ab-rpall', h: 330, to: ['#abResNext'], pins: [['#abResPage .ab-rpall', 1, 'r'], ['#abAgain', 2], ['#abSlower', 3], ['#abResNext', 4]] },
  { name: 'abhyasa-practice', vh: 844, tab: 'abhyasa', setup: async p => { await p.click('.ab-n[data-t="sarali"][data-n="4"]'); await wait(500); await p.click('#abPlay'); await wait(3000); await p.click('#abVbBtn'); await wait(900); }, from: null, h: 844, pins: [['#abPin', 1, 'tl'], ['#vbAbSheet', 2, 'tl'], ['.ab-runw', 3, 'tl'], ['#abVbBtn', 4, 'tl'], ['#abBar', 5, 'tl']] },
  { name: 'abhyasa-results', tab: 'abhyasa', skip: true, from: null, h: 600, pins: [] },
  { name: 'settings', v: 'v28', vh: 1100, chrome: true, tab: 'svara', setup: async p => { await p.click('#btnSettings'); await wait(600); await p.evaluate(() => { document.querySelector('#mdSettings .modal').scrollTop = 0; }); await wait(200); }, from: null, h: 844, pins: [['#mdSettings .set-card', 1, 'tl', 0], ['#mdSettings .set-card', 2, 'tl', 1], ['#mdSettings .set-card', 3, 'tl', 2]] },
  { name: 'settings2', v: 'v28', vh: 1100, chrome: true, tab: 'svara', setup: async p => { await p.click('#btnSettings'); await wait(600); await p.evaluate(() => { const m = document.querySelector('#mdSettings .modal'); document.querySelectorAll('#wnList > *').forEach((e, i) => { if (i > 0) e.style.display = 'none'; }); document.querySelector('#appOfflineStatus').closest('.set-card').id = 'gsOff'; document.querySelector('#buildId').parentElement.id = 'gsVer'; m.scrollTop = m.scrollHeight; }); await wait(300); }, from: null, h: 844, pins: [['#gsOff', 1, 'tl'], ['#gsVer', 2, 'tl'], ['#btnAbout', 3, 'tl']] },
];

(async () => {
  const only = process.argv[2];
  const sizes = {};
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream'] });
  // each picture's pins must be numbered 1..n and match the Guide's legend for it
  { const pg = await (await browser.newContext()).newPage(); await pg.goto(URL); await pg.waitForTimeout(800);
    const leg = await pg.evaluate(() => { const o = {}; for (const sec of GUIDE) for (const c of (sec.cards || [])) if (c.img) o[c.img] = (c.legend || []).length; return o; });
    for (const s of SHOTS) { if (s.skip) continue; const n = (leg[s.name] === undefined) ? -1 : leg[s.name]; const nums = s.pins.map(p => p[1]).join();
      const want = Array.from({ length: s.pins.length }, (_, i) => i + 1).join();
      if ((n !== s.pins.length && !(n === 0 && s.pins.length === 0)) || nums !== want) { console.log('PROBLEM ' + s.name + ': pins ' + s.pins.length + ' [' + nums + '] vs legend ' + n); process.exitCode = 1; } }
    await pg.context().close(); }
  for (const s of SHOTS) {
    if (s.skip || (only && s.name !== only)) continue;
    const ctx = await browser.newContext({ viewport: { width: 390, height: s.vh || 844 }, deviceScaleFactor: 3, hasTouch: true });
    const page = await ctx.newPage();
    await page.addInitScript(() => { try { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_fs_hint', '1'); } catch (e) {} });
    await page.goto(URL); await page.waitForLoadState('networkidle');
    await page.evaluate(() => { S.vb = { hintSeen: true }; });
    await page.click(`.tab[data-tab="${s.tab}"]`); await wait(400);
    if (s.setup) await s.setup(page);
    const hide = (s.chrome ? (s.hide || []) : ['.appbar', '.nav', '.float-bar', '#talaDock']).concat(['.netbar', '.toast'], s.hide2 || []);
    await page.addStyleTag({ content: hide.map(h => h + '{display:none!important}').join('') + '.srl-box{position:fixed;z-index:99998;border:2.5px solid #FFB020;border-radius:11px;box-shadow:0 0 0 1.5px rgba(26,18,0,.55),inset 0 0 0 1px rgba(26,18,0,.25);pointer-events:none}.srl-pin{position:fixed;z-index:99999;width:30px;height:30px;border-radius:50%;background:#FFB020;color:#1A1200;font:800 16px/26px system-ui,sans-serif;text-align:center;border:2.5px solid #fff;box-shadow:0 0 0 1.5px #1A1200,0 2px 6px rgba(0,0,0,.5);pointer-events:none}' });
    await wait(150);
    if (s.from) await page.evaluate(sel => { const e = Array.isArray(sel) ? document.querySelectorAll(sel[0])[sel[1]] : document.querySelector(sel); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 12); }, s.from);
    await wait(250);
    const clip = await page.evaluate(({ from, h, pins, to }) => {
      const top = from ? Math.max(0, (Array.isArray(from) ? document.querySelectorAll(from[0])[from[1]] : document.querySelector(from)).getBoundingClientRect().top - 12) : 0;
      let want = h;
      if (to) { const t = document.querySelectorAll(to[0])[to[1] || 0]; if (t) want = t.getBoundingClientRect().bottom - top + 12; else console.log('MISSING to ' + to[0]); }
      { const lows = pins.map(([sel, , , w = 0]) => { const e = document.querySelectorAll(sel)[w]; return e ? e.getBoundingClientRect().bottom : 0; }); const lows2 = pins.map(([sel, , w2, w = 0]) => { const e = document.querySelectorAll(sel)[w]; return e && w2 === 'b' ? e.getBoundingClientRect().bottom + 24 : 0; }); const lo = Math.max(0, ...lows, ...lows2); if (lo > 0) want = Math.max(want, lo - top + 16); }
      const H = Math.min(want, innerHeight - top);
      const bad = [];
      for (const [sel, n, where = 'tl', which = 0] of pins) {
        const e = document.querySelectorAll(sel)[which]; if (!e) { console.log('MISSING ' + sel); bad.push('pin ' + n + ' missing ' + sel); continue; }
        const r = e.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) bad.push('pin ' + n + ' has no size');
        if (r.top - 3 < top - 1 || r.bottom > top + H + 1) bad.push('pin ' + n + ' outside picture (' + Math.round(r.top - top) + '..' + Math.round(r.bottom - top) + ' of ' + Math.round(H) + ')');
        { const hit = document.elementFromPoint(Math.min(innerWidth - 2, r.left + r.width / 2), Math.min(innerHeight - 2, Math.max(2, r.top + Math.min(r.height / 2, 20)))); if (hit && !e.contains(hit) && !hit.contains(e)) bad.push('pin ' + n + ' covered by ' + (hit.id || hit.className || hit.tagName)); }
        const bx = document.createElement('div'); bx.className = 'srl-box';
        { const L = Math.max(3, r.left - 3), R = Math.min(innerWidth - 3, r.right + 3); bx.style.cssText = 'left:' + L + 'px;top:' + (r.top - 3) + 'px;width:' + (R - L) + 'px;height:' + (r.height + 6) + 'px'; } document.body.appendChild(bx);
        const d = document.createElement('div'); d.className = 'srl-pin'; d.textContent = n;
        let bx0 = r.left - 20, by0 = r.top - 20; if (where === 'b') { bx0 = r.left + r.width / 2 - 15; by0 = r.bottom - 8; } if (where === 'r') { bx0 = r.right - 17; }
        d.style.left = Math.max(2, Math.min(innerWidth - 32, bx0)) + 'px'; d.style.top = Math.max(top + 2, by0) + 'px'; document.body.appendChild(d);
      }
      return { x: 0, y: top, width: innerWidth, height: H, bad };
    }, { from: s.from, h: s.h, pins: s.pins, to: s.to });
    if (clip.bad.length) { console.log('PROBLEM ' + s.name + ': ' + clip.bad.join('; ')); process.exitCode = 1; }
    const png = `${TMP}/${s.name}.png`;
    await page.screenshot({ path: png, clip });
    const webp = `${OUT}/${s.name}-${s.v || V}.webp`;   // v: a picture retaken alone has its own version (phones keep a picture under its name for good)
    cp.execFileSync('python3', ['-c', `from PIL import Image;im=Image.open("${png}").convert("RGB");im.save("${webp}","WEBP",quality=80,method=6);print(im.size)`], { stdio: ['ignore', 'pipe', 'inherit'] });
    const im = cp.execFileSync('python3', ['-c', `from PIL import Image;im=Image.open("${webp}");print(im.size[0],im.size[1])`]).toString().trim().split(' ');
    sizes[s.name] = [clip.width, Math.round(clip.height)].concat(s.v ? [s.v] : []);
    console.log(s.name, fs.statSync(webp).size + ' bytes', sizes[s.name].join('x'));
    await ctx.close();
  }
  await browser.close();
  // write the picture sizes into index.html so the Guide can reserve room before a picture loads
  if (!only) {
    const f = path.join(ROOT, 'index.html'); let h = fs.readFileSync(f, 'utf8');
    const a = h.indexOf('/*GUIDE_IMG_START*/'), b = h.indexOf('/*GUIDE_IMG_END*/');
    if (a > 0 && b > a) { h = h.slice(0, a) + '/*GUIDE_IMG_START*/' + JSON.stringify({ v: V, s: sizes }) + h.slice(b); fs.writeFileSync(f, h); console.log('sizes written into index.html'); }
  }
})();
