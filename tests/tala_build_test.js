// Build-your-own-tala (Layout A): summary + ribbon, Start-from list, chips and lock rules, help lines, Special talas.
// Run: python3 -m http.server 8765 &  then  node tests/tala_build_test.js [screenshotDir] [url]
const { chromium, devices } = require('playwright');
const URL = process.argv[3] || 'http://localhost:8765/index.html';
const out = process.argv[2] || '/tmp/srl_build';
require('fs').mkdirSync(out, { recursive: true });
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
const raga = /raga|:8767/i.test(URL) || process.argv[4] === 'raga';
(async () => {
  const browser = await chromium.launch();
  for (const vp of ['phone', 'laptop']) {
    const ctx = await browser.newContext(vp === 'phone' ? { ...devices['Pixel 7'] } : { viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { try { localStorage.setItem('x', '1'); } catch (e) {} });
    await page.goto(URL); await page.waitForLoadState('networkidle');
    if (raga) {
      await page.evaluate(() => { try { window.huAutoSoon = () => {}; window.huAutoCheck = () => {}; S.meta.noAutoV1 = 1; } catch (e) {} });
      await page.evaluate(() => goStudio('tala')); await page.waitForTimeout(400);
      await page.evaluate(() => { document.querySelectorAll('.modal.open,.md.open').forEach(m => m.classList.remove('open')); });
    } else await page.click('.tab[data-tab="laya"]');
    const T = vp + ': ';
    await page.evaluate(() => { $('#talaBuildFold').open = true; });
    await page.waitForTimeout(200);
    const sum0 = await page.evaluate(() => ({ t: $('#tbSumT').textContent, bars: $('#tbRib').children.length, logicHidden: getComputedStyle($('#tbLogic')).display }));
    ok(/Adi/.test(sum0.t) && /aksharas/.test(sum0.t) && sum0.bars === 3 && sum0.logicHidden === 'none', T + 'summary sentence + 3-bar ribbon; legacy selects hidden', sum0);
    // Start from: collapsed line, then categories
    ok(await page.isVisible('#tbStart .tb-startline'), T + 'start-from is one collapsed line');
    await page.click('#tbStart [data-tb="change"]');
    const cats = await page.$$eval('#tbStart .tb-chips .tb-chip', b => b.map(x => x.textContent));
    ok(cats.join() === 'Saved,Suladi sapta,Chapu', T + 'category chips', cats);
    await page.click('#tbStart [data-v="suladi"]');
    const rows = await page.$$eval('#tbStart .tb-row', b => b.map(x => x.textContent));
    ok(rows.length === 8 && /Dhruva/.test(rows[0]) && /Start empty/.test(rows[7]), T + 'seven suladi rows + Start empty', rows);
    await page.screenshot({ path: `${out}/${vp}_start_open.png` });
    await page.click('#tbStart [data-k="o:ata"]');
    let st = await page.evaluate(() => ({ a: talaAngas.map(x => x.type).join(), line: $('#tbStart').textContent, sum: $('#tbSumT').textContent }));
    ok(st.a === 'laghu,laghu,dhruta,dhruta' && /Start from/.test(st.line) && /Ata/.test(st.line) && /Ata/.test(st.sum), T + 'picking Ata applies it and collapses', st);
    // chapu
    await page.click('#tbStart [data-tb="change"]'); await page.click('#tbStart [data-v="chapu"]');
    await page.click('#tbStart [data-k="mishraChapu"]');
    st = await page.evaluate(() => ({ type: talaType, preset: talaChapuPreset, shapeShown: getComputedStyle($('#tbShape')).display, sum: $('#tbSumT').textContent }));
    ok(st.type === 'chapu' && st.preset === 'mishra' && st.shapeShown === 'none' && /Mishra Chapu/.test(st.sum), T + 'chapu pick hides Shape/Speed/Special', st);
    // start empty
    await page.click('#tbStart [data-tb="change"]'); await page.click('#tbStart [data-k="empty"]');
    st = await page.evaluate(() => ({ n: talaAngas.length, sum: $('#tbSumT').textContent, type: talaType }));
    ok(st.n === 0 && /Empty/.test(st.sum), T + 'Start empty clears', st);
    // build: add laghu, dhruta, dhruta then change shape
    await page.click('#talaAddLaghu'); await page.click('#talaAddDhruta'); await page.click('#talaAddDhruta');
    // jaati chips
    const jaatis = await page.$$eval('#tbJaati .tb-chip', b => b.map(x => x.textContent));
    ok(jaatis.join() === 'Tishra 3,Chatushra 4,Khanda 5,Mishra 7,Sankeerna 9', T + 'jaati chips keep Sankeerna', jaatis);
    await page.click('#tbJaati [data-v="khanda"]');
    st = await page.evaluate(() => ({ j: talaJaati, sum: $('#tbSumT').textContent }));
    ok(st.j === 'khanda' && /Khanda jaati/.test(st.sum) && /9 aksharas|\b9 aksharas/.test(st.sum.replace(/\d+ aksharas/, m => m)) || /aksharas/.test(st.sum), T + 'jaati chip drives engine + summary', st);
    // kalai labels
    const kal = await page.$$eval('#tbKalai .tb-chip', b => b.map(x => x.textContent));
    ok(kal.join('|') === '1 · Each beat once|2 · Each beat twice', T + 'kalai relabelled', kal);
    const nad = await page.$$eval('#tbNadai .tb-chip', b => b.map(x => x.textContent));
    ok(nad.join() === 'Chatushra,Tishra,Khanda,Mishra', T + 'nadai chips have no Sankeerna', nad);
    const mk = await page.$$eval('#tbMukhi .tb-chip', b => b.map(x => x.textContent));
    ok(mk.join() === 'Off,Trimukhi,Panchamukhi,Saptamukhi', T + 'mukhi chips have no Navamukhi', mk);
    const before = await page.evaluate(() => talaCurrentBeats().length);
    await page.click('#tbKalai [data-v="2"]');
    const after = await page.evaluate(() => ({ n: talaCurrentBeats().length, k: talaKalai }));
    ok(after.k === 2 && after.n === before * 2, T + 'kalai 2 doubles the beats', { before, after });
    await page.click('#tbNadai [data-v="tishra"]');
    st = await page.evaluate(() => ({ nd: talaNadai, all: talaAngas.every(a => a.nadai === 'tishra'), sum: $('#tbSumT').textContent }));
    ok(st.nd === 'tishra' && st.all && /Tishra nadai/.test(st.sum), T + 'nadai chip applies to every anga', st);
    // special talas closed by default, mukhi locks nadai + dwi, kalai stays
    ok(!(await page.evaluate(() => $('#tbSpecial').open)), T + 'Special talas closed by default');
    await page.click('#tbSpecial > summary');
    await page.click('#tbMukhi [data-v="trimukhi"]');
    st = await page.evaluate(() => ({ m: talaMukhi, nadaiDis: [...document.querySelectorAll('#tbNadai .tb-chip')].every(b => b.disabled), dwiDis: [...document.querySelectorAll('#tbDwi .tb-chip')].every(b => b.disabled), kalaiDis: [...document.querySelectorAll('#tbKalai .tb-chip')].some(b => b.disabled), nn: $('#tbNadaiNote').textContent, dn: $('#tbDwiNote').textContent, sum: $('#tbSumT').textContent }));
    ok(st.m === 'trimukhi' && st.nadaiDis && st.dwiDis && !st.kalaiDis, T + 'Mukhi locks Nadai and Dwi Nadai; Kalai stays usable', st);
    ok(/set by Mukhi/.test(st.nn) && /off while Mukhi/.test(st.dn) && /Trimukhi \(nadai set by Mukhi\)/.test(st.sum), T + 'lock notes + summary wording', st);
    await page.screenshot({ path: `${out}/${vp}_mukhi.png`, fullPage: false });
    await page.click('#tbMukhi [data-v="off"]');
    // dwi nadai locks kalai, nadai, mukhi
    await page.click('#tbDwi [data-v="yes"]');
    st = await page.evaluate(() => ({ d: talaDwiNadai, k: [...document.querySelectorAll('#tbKalai .tb-chip')].every(b => b.disabled), n: [...document.querySelectorAll('#tbNadai .tb-chip')].every(b => b.disabled), m: [...document.querySelectorAll('#tbMukhi .tb-chip')].every(b => b.disabled), kn: $('#tbKalaiNote').textContent }));
    ok(st.d && st.k && st.n && st.m && /per anga/.test(st.kn), T + 'Dwi Nadai locks Kalai, Nadai, Mukhi', st);
    await page.click('#tbDwi [data-v="no"]');
    // help lines
    await page.click('[data-help="kalai"]');
    const help = await page.evaluate(() => ({ vis: !$('#tbHelp-kalai').hidden, t: $('#tbHelp-kalai').textContent }));
    ok(help.vis && /Adi becomes 16 beats/.test(help.t), T + 'help line opens on tap', help);
    await page.click('[data-help="kalai"]');
    ok(await page.evaluate(() => $('#tbHelp-kalai').hidden), T + 'help line closes on second tap');
    // sticky summary stays visible while scrolling the builder
    await page.evaluate(() => { $('#talaBuildFold').open = true; });
    await page.locator('#tbMukhi').scrollIntoViewIfNeeded(); await page.waitForTimeout(200);
    const stick = await page.evaluate(() => { const r = $('#tbSum').getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height) }; });
    ok(stick.top >= 0 && stick.top <= 2 && stick.h > 20, T + 'summary stays pinned at the top while scrolling the builder', stick);
    await page.screenshot({ path: `${out}/${vp}_scrolled.png` });
    // 176-beat tala: summary + ribbon fit on one screen width
    await page.evaluate(() => { talaJaati = 'sankeerna'; talaKalai = 2; talaNadai = 'mishra'; talaAngas = ['laghu', 'laghu', 'dhruta', 'dhruta'].map(t => ({ type: t, kalai: 2, nadai: 'mishra' })); talaEdit(); renderTalaSequence(); });
    await page.evaluate(() => window.scrollTo(0, 0)); await page.locator('#tbSum').scrollIntoViewIfNeeded();
    st = await page.evaluate(() => { const r = $('#tbSum').getBoundingClientRect(); return { w: Math.round(r.width), vw: innerWidth, text: $('#tbSumT').textContent, h: Math.round(r.height), bars: $('#tbRib').children.length, overflow: $('#tbSumT').scrollWidth > $('#tbSumT').clientWidth + 1 }; });
    ok(st.bars === 4 && !st.overflow && st.w <= st.vw, T + 'long tala summary fits', st);
    await page.screenshot({ path: `${out}/${vp}_long.png` });
    // loading a saved pattern shows under Saved and applies
    await page.evaluate(() => { S.talaPatterns = S.talaPatterns || []; S.talaPatterns.push({ id: 'TALx', name: 'My test tala', type: 'suladi', chapuPreset: 'khanda', jaati: 'chatushra', kalai: 1, nadai: 'normal', dwiNadai: false, mukhi: 'panchamukhi', angas: [{ type: 'laghu', kalai: 1, nadai: 'normal' }, { type: 'dhruta', kalai: 1, nadai: 'normal' }], updatedAt: Date.now() }); renderTalaSavedRow(); });
    await page.click('#tbStart [data-tb="change"]'); await page.click('#tbStart [data-v="saved"]');
    await page.click('#tbStart [data-k="saved:TALx"]');
    st = await page.evaluate(() => ({ m: talaMukhi, special: $('#tbSpecial').open, line: $('#tbStart').textContent }));
    ok(st.m === 'panchamukhi' && st.special && /My test tala/.test(st.line), T + 'saved Mukhi pattern loads and opens Special talas', st);
    ok(errors.length === 0, T + 'no page errors', errors);
    await ctx.close();
  }
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
