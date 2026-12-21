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
const V = 'v6';   // v6: taken at 3x (1170 px wide) and with the new screens
const LIVE = async p => { await p.evaluate(() => { tuMode = 'violin'; tuState.listening = true; tuState.state = 'note'; tuState.dev = 14; tuCur = 9; tuPaint(); }); await wait(400); };

// pins: [selector, number, where, which]   where: tl (default) | tr | l | r | c ;  which = nth match of the selector
const SHOTS = [
  { name: 'overview', chrome: true, tab: 'svara', from: null, h: 844, pins: [['.tab[data-tab="svara"]', 1, 'tl'], ['.tab[data-tab="raga"]', 2, 'tl'], ['.tab[data-tab="laya"]', 3, 'tl'], ['.tab[data-tab="abhyasa"]', 4, 'tl'], ['#btnGuide', 5, 'b'], ['#btnTheme', 6, 'b'], ['#btnSettings', 7, 'b']] },
  { name: 'svara-tanpura', tab: 'svara', from: '#tpHost', h: 470, to: ['#tpMicMatch'], pins: [['#tpPlay', 1], ['#tpScaleChips', 2], ['#tpStringSeg', 3], ['#tpSourceSeg', 4], ['#tpVol', 5, 'tl'], ['#tpMicMatch', 6]] },
  { name: 'svara-synth', tab: 'svara', setup: async p => { await p.click('#tpSourceSeg button[data-v="synth"]'); await wait(300); }, from: '#tpHost', h: 420, to: ['#tpVol'], pins: [['#tpSourceSeg', 1], ['#tpTempoField', 2, 'tr'], ['#tpVol', 3, 'tl']] },
  { name: 'svara-metronome', tab: 'svara', from: '#mtSec', h: 160, to: ['#mtSec'], pins: [['#mtPlay', 1], ['#mtDown', 2], ['#mtBpm', 3], ['#mtUp', 4], ['#mtVol', 5, 'tl']] },
  { name: 'svara-more', tab: 'svara', setup: async p => { await p.click('#tpSourceSeg button[data-v="synth"]'); await wait(200); await p.click('#tpMore summary'); await wait(300); }, from: '#tpMore', h: 420, to: ['#tpMore'], pins: [['#tpFineVal', 1, 'tl'], ['#tpFineDown', 2], ['#tpFineUp', 3], ['#tpToneSeg', 4], ['#tpPauseSeg', 5]] },
  { name: 'raga-tuner', vh: 1100, tab: 'raga', setup: LIVE, from: '#tuHost', h: 660, to: ['#tuLadder'], pins: [['#tuViewSeg', 1], ['#tuModeSeg', 2], ['#tuSaLine', 3], ['#tuRagaBtn', 4], ['#tuBig', 5], ['#tuGStatic', 6], ['#tuLadder', 7]] },
  { name: 'raga-board', tab: 'raga', setup: LIVE, from: '#vbTuHost', h: 640, to: ['#vbTuHost'], pins: [['.vb-svg', 1, 'tl'], ['.vb-hit', 2, 'tr', 2], ['.vb-cap', 3], ['.vb-play', 4]] },
  { name: 'raga-strings', chrome: true, tab: 'raga', setup: async p => { await p.evaluate(() => { tuRender(); openModal('mdStrings'); }); await wait(600); }, from: '#mdStrings .modal', h: 520, to: ['#tuStrings'], pins: [['#tuStrTitle', 1, 'tl'], ['#tuStrRow', 2, 'tl'], ['#tuStrAdvice', 3, 'tr']] },
  { name: 'raga-sadhana', vh: 1000, tab: 'raga', setup: async p => { await p.click('#tuViewSeg button:nth-child(2)'); await wait(500); }, from: '#tuHost', h: 600, pins: [['#tuViewSeg', 1], ['#prView .pr-mode', 2, 'tl', 0], ['#prView .pr-mode', 3, 'tl', 1], ['#prView .pr-mode', 4, 'tl', 2]] },
  { name: 'sadhana-call', vh: 1100, tab: 'raga', setup: async p => { await p.click('#tuViewSeg button:nth-child(2)'); await wait(400); await p.click('#prView .pr-mode >> nth=0'); await wait(600); }, from: '#tuHost', h: 880, pins: [['#prPickSlot', 1, 'tl'], ['.pr-set .pr-row:not([hidden])', 2, 'tl', 0], ['.pr-set .pr-row:not([hidden])', 3, 'tl', 1], ['.pr-set .pr-row:not([hidden])', 4, 'tl', 2]] },
  { name: 'laya-choose', vh: 1000, tab: 'laya', from: '#talaHost', h: 330, to: ['#talaBuildFold'], pins: [['#tselBtn', 1], ['#talaTotal', 2, 'r'], ['#talaBuildFold', 3]] },
  { name: 'laya-build', vh: 1300, tab: 'laya', setup: async p => { await p.click('#talaBuildFold summary'); await wait(400); }, from: '#talaBuildFold', h: 760, to: ['#talaBuildFold'], pins: [['#tbSum', 1, 'tl'], ['#tbJaati', 2, 'tl'], ['#tbKalai', 3, 'tl'], ['#tbNadai', 4, 'tl']] },
  { name: 'laya-play', vh: 1000, tab: 'laya', from: '#talaStatus', h: 640, to: ['#talaTap'], pins: [['#talaViewSw', 1], ['#talaStatus', 2, 'tl'], ['#talaHandPhoto', 3, 'tl'], ['#talaTpStrip', 4], ['#talaBpmMinus', 5], ['#talaTap', 6], ['#talaTickToggleBtn', 7]] },
  { name: 'laya-practice', tab: 'laya', setup: async p => { await p.click('#talaPracticeFold summary'); await wait(300); }, from: '#talaPlay', h: 200, to: ['#talaPracticeFold'], pins: [['#talaPlay', 1], ['#talaCountInBtn', 2], ['#talaTrainBtn', 3], ['#talaAccentBtn', 4]] },
  { name: 'laya-hand', tab: 'laya', setup: async p => { await p.click('#talaHbgTog'); await wait(400); }, from: '#talaHandPhoto', h: 420, to: ['#talaHbgOpts'], pins: [['#talaHbgTog', 1, 'tl'], ['#talaHbgOpts', 2, 'tl']] },
  { name: 'abhyasa-home', tab: 'abhyasa', setup: async p => { await p.click('#abFind'); await wait(300); await p.evaluate(() => { const l = document.getElementById('abFlist'); l.style.maxHeight = '150px'; }); await wait(200); }, from: '#abHome', h: 720, pins: [['.ab-find', 1, 'tl'], ['#abRt', 2, 'tl'], ['#abFlist .ab-fi', 3, 'tl', 0]] },
  { name: 'abhyasa-settings', vh: 1000, tab: 'abhyasa', setup: async p => { await p.click('.ab-n[data-t="sarali"][data-n="4"]'); await wait(500); }, from: '#abSetup', h: 800, to: ['#abSetup .ab-grp', 2], pins: [['#abSetup .ab-grp', 1, 'tl', 0], ['#abSetup .ab-grp', 2, 'tl', 1], ['#abSetup .ab-grp', 3, 'tl', 2]] },
  { name: 'abhyasa-settings2', vh: 1300, tab: 'abhyasa', setup: async p => { await p.click('.ab-n[data-t="sarali"][data-n="4"]'); await wait(500); await p.evaluate(() => { document.getElementById('abAdv').open = true; }); await wait(200); }, from: '#abSetup .ab-grp:nth-child(4)', h: 800, to: ['#abSetup .ab-grp', 5], pins: [['#abSetup .ab-grp', 4, 'tl', 3], ['#abSetup .ab-grp', 5, 'tl', 4], ['#abSetup .ab-grp', 6, 'tl', 5]] },
  { name: 'abhyasa-practice', vh: 844, chrome: true, tab: 'abhyasa', setup: async p => { await p.click('.ab-n[data-t="sarali"][data-n="4"]'); await wait(500); await p.click('#abPlay'); await wait(900); await p.click('#abPlay'); await wait(3500); }, from: null, h: 844, hide: ['.appbar'], pins: [['#abPin', 1, 'tl'], ['#vbAbSheet .vb-svg', 2, 'c'], ['#abRun', 3, 'tl'], ['#abVbBtn', 4, 'tl'], ['#abStop', 5, 'tl']] },
  { name: 'abhyasa-results', tab: 'abhyasa', skip: true, from: null, h: 600, pins: [] },
  { name: 'settings', chrome: true, tab: 'svara', setup: async p => { await p.click('#btnSettings'); await wait(600); await p.evaluate(() => { document.querySelector('#mdSettings .modal').scrollTop = 0; }); await wait(200); }, from: null, h: 844, pins: [['#mdSettings .set-card', 1, 'tl', 0], ['#mdSettings .set-card', 2, 'tl', 1], ['#mdSettings .set-card', 3, 'tl', 2]] },
  { name: 'settings2', chrome: true, tab: 'svara', setup: async p => { await p.click('#btnSettings'); await wait(600); await p.evaluate(() => { const m = document.querySelector('#mdSettings .modal'); m.scrollTop = m.scrollHeight; }); await wait(300); }, from: null, h: 844, pins: [['#mdSettings .set-card', 4, 'tl', 3], ['#mdSettings .set-card', 5, 'tl', 4], ['#buildId', 6, 'tl'], ['#btnAbout', 7, 'tl']] },
];

(async () => {
  const only = process.argv[2];
  const sizes = {};
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const s of SHOTS) {
    if (s.skip || (only && s.name !== only)) continue;
    const ctx = await browser.newContext({ viewport: { width: 390, height: s.vh || 844 }, deviceScaleFactor: 3, hasTouch: true });
    const page = await ctx.newPage();
    await page.addInitScript(() => { try { localStorage.setItem('srl_tour_seen', '1'); } catch (e) {} });
    await page.goto(URL); await page.waitForLoadState('networkidle');
    await page.evaluate(() => { S.vb = { hintSeen: true }; });
    await page.click(`.tab[data-tab="${s.tab}"]`); await wait(400);
    if (s.setup) await s.setup(page);
    const hide = (s.chrome ? (s.hide || []) : ['.appbar', '.nav', '.float-bar', '#talaDock']).concat(['.netbar', '.toast']);
    await page.addStyleTag({ content: hide.map(h => h + '{display:none!important}').join('') + '.srl-box{position:fixed;z-index:99998;border:2.5px solid #FFB020;border-radius:11px;box-shadow:0 0 0 1.5px rgba(26,18,0,.55),inset 0 0 0 1px rgba(26,18,0,.25);pointer-events:none}.srl-pin{position:fixed;z-index:99999;width:30px;height:30px;border-radius:50%;background:#FFB020;color:#1A1200;font:800 16px/26px system-ui,sans-serif;text-align:center;border:2.5px solid #fff;box-shadow:0 0 0 1.5px #1A1200,0 2px 6px rgba(0,0,0,.5);pointer-events:none}' });
    await wait(150);
    if (s.from) await page.evaluate(sel => { const e = document.querySelector(sel); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 12); }, s.from);
    await wait(250);
    const clip = await page.evaluate(({ from, h, pins, to }) => {
      const top = from ? Math.max(0, document.querySelector(from).getBoundingClientRect().top - 12) : 0;
      let want = h;
      if (to) { const t = document.querySelectorAll(to[0])[to[1] || 0]; if (t) want = t.getBoundingClientRect().bottom - top + 12; else console.log('MISSING to ' + to[0]); }
      { const lows = pins.map(([sel, , , w = 0]) => { const e = document.querySelectorAll(sel)[w]; return e ? e.getBoundingClientRect().bottom : 0; }); const lo = Math.max(0, ...lows); if (lo > 0) want = Math.max(want, lo - top + 16); }
      const H = Math.min(want, innerHeight - top);
      for (const [sel, n, where = 'tl', which = 0] of pins) {
        const e = document.querySelectorAll(sel)[which]; if (!e) { console.log('MISSING ' + sel); continue; }
        const r = e.getBoundingClientRect();
        const bx = document.createElement('div'); bx.className = 'srl-box';
        { const L = Math.max(3, r.left - 3), R = Math.min(innerWidth - 3, r.right + 3); bx.style.cssText = 'left:' + L + 'px;top:' + (r.top - 3) + 'px;width:' + (R - L) + 'px;height:' + (r.height + 6) + 'px'; } document.body.appendChild(bx);
        const d = document.createElement('div'); d.className = 'srl-pin'; d.textContent = n;
        let bx0 = r.left - 13, by0 = r.top - 14; if (where === 'b') { bx0 = r.left + r.width / 2 - 15; by0 = r.bottom - 8; } if (where === 'r') { bx0 = r.right - 17; }
        d.style.left = Math.max(2, Math.min(innerWidth - 32, bx0)) + 'px'; d.style.top = Math.max(top + 2, by0) + 'px'; document.body.appendChild(d);
      }
      return { x: 0, y: top, width: innerWidth, height: H };
    }, { from: s.from, h: s.h, pins: s.pins, to: s.to });
    const png = `${TMP}/${s.name}.png`;
    await page.screenshot({ path: png, clip });
    const webp = `${OUT}/${s.name}-${V}.webp`;
    cp.execFileSync('python3', ['-c', `from PIL import Image;im=Image.open("${png}").convert("RGB");im.save("${webp}","WEBP",quality=80,method=6);print(im.size)`], { stdio: ['ignore', 'pipe', 'inherit'] });
    const im = cp.execFileSync('python3', ['-c', `from PIL import Image;im=Image.open("${webp}");print(im.size[0],im.size[1])`]).toString().trim().split(' ');
    sizes[s.name] = [clip.width, Math.round(clip.height)];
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
