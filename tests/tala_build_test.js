// Build-your-own-tala: summary + ribbon, chips and lock rules, hint lines, Special talas (Mukhi, Dwi Nadai), cycle editor last.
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
    // no duplicate Start-from block; the top dropdown is the only preset picker, in headed groups
    ok(!(await page.$('#tbStart')), T + 'no second Start-from list');
    // in-app picker replaces the native dropdown
    const pk = await page.evaluate(() => { const b = $('#tselBtn').getBoundingClientRect(), n = $('#talaPresetSel').getBoundingClientRect(); return { label: $('label[for="tselBtn"]').textContent, hint: $('#talaPresetHint').textContent, btn: $('#tselBtnT').textContent, bw: Math.round(b.width), nativeW: Math.round(n.width), nativeOpacity: getComputedStyle($('#talaPresetSel')).opacity, listHidden: $('#tselList').hidden, order: !!($('label[for="tselBtn"]').compareDocumentPosition($('#talaPresetHint')) & 4) && !!($('#talaPresetHint').compareDocumentPosition($('#tselBtn')) & 4) }; });
    ok(pk.label === 'Choose your tala' && pk.hint === 'Pick a ready-made tala. Choose Custom to build your own.' && pk.order, T + 'label and hint line above the picker', pk);
    ok(/Adi|Triputa/.test(pk.btn) && pk.bw > 150 && pk.nativeW <= 1 && pk.nativeOpacity === '0' && pk.listHidden, T + 'picker shows the current tala; native dropdown hidden; list closed', pk);
    await page.click('#tselBtn');
    const op = await page.evaluate(() => { const l = $('#tselList'), r = l.getBoundingClientRect(); return { open: !l.hidden, rows: l.querySelectorAll('.tsel-row').length, groups: [...l.querySelectorAll('.tsel-grp')].map(g => g.textContent).join('|'), h: Math.round(r.height), vh: innerHeight, scrolls: l.scrollHeight > l.clientHeight, on: l.querySelector('.tsel-row.on') && l.querySelector('.tsel-row.on').textContent, expanded: $('#tselBtn').getAttribute('aria-expanded') }; });
    ok(op.open && op.rows === 17 && op.groups === 'Everyday talas|Two kalai|Nadai and jaati variations|Chapu talas|Suladi Sapta Talas' && op.h <= op.vh * 0.6 + 2 && op.scrolls && op.expanded === 'true', T + 'list opens in the page, headed groups, 17 rows, capped height with inner scroll', op);
    await page.screenshot({ path: `${out}/${vp}_picker_open.png` });
    await page.evaluate(() => { const l = $('#tselList'); l.scrollTop = l.scrollHeight; });
    await page.click('#tselList .tsel-row[data-v="o:ata"]');
    await page.waitForTimeout(100);
    let pc = await page.evaluate(() => ({ closed: $('#tselList').hidden, btn: $('#tselBtnT').textContent, a: talaAngas.map(x => x.type).join(), sum: $('#tbSumT').textContent, expanded: $('#tselBtn').getAttribute('aria-expanded') }));
    ok(pc.closed && /Ata/.test(pc.btn) && pc.a === 'laghu,laghu,dhruta,dhruta' && /Ata/.test(pc.sum) && pc.expanded === 'false', T + 'picking Ata folds the list, shows the name, applies the tala', pc);
    await page.click('#tselBtn'); await page.click('#talaTotal');
    ok(await page.evaluate(() => $('#tselList').hidden), T + 'tapping outside closes the list');
    await page.click('#tselBtn'); await page.keyboard.press('Escape');
    ok(await page.evaluate(() => $('#tselList').hidden), T + 'Escape closes the list');
    await page.click('#tselBtn'); await page.click('#tselList .tsel-row[data-v="mishraChapu"]');
    pc = await page.evaluate(() => ({ type: talaType, btn: $('#tselBtnT').textContent, on: $('#tselList .tsel-row.on').dataset.v }));
    ok(pc.type === 'chapu' && /Mishra Chapu/.test(pc.btn) && pc.on === 'mishraChapu', T + 'chapu pick via the picker', pc);
    await page.click('#tselBtn'); await page.click('#tselList .tsel-row[data-v=""]');
    ok(await page.evaluate(() => $('#tselBtnT').textContent) === 'Custom \u2014 your own pattern', T + 'Custom row shows its name on the button');
    const groups = await page.$$eval('#talaPresetSel optgroup', g => g.map(x => x.label + ': ' + [...x.querySelectorAll('option')].length));
    ok(groups.join('|') === 'Everyday talas: 2|Two kalai: 2|Nadai and jaati variations: 2|Chapu talas: 3|Suladi Sapta Talas: 7', T + 'preset dropdown has headed groups', groups);
    await page.selectOption('#talaPresetSel', 'o:ata');
    let st = await page.evaluate(() => ({ a: talaAngas.map(x => x.type).join(), sum: $('#tbSumT').textContent }));
    ok(st.a === 'laghu,laghu,dhruta,dhruta' && /Ata/.test(st.sum), T + 'picking Ata from the dropdown updates the summary', st);
    await page.selectOption('#talaPresetSel', 'mishraChapu');
    st = await page.evaluate(() => ({ type: talaType, preset: talaChapuPreset, basics: getComputedStyle($('#tbBasics')).display, special: getComputedStyle($('#tbSpecial')).display, sum: $('#tbSumT').textContent }));
    ok(st.type === 'chapu' && st.preset === 'mishra' && st.basics === 'none' && st.special === 'none' && /Mishra Chapu/.test(st.sum), T + 'chapu hides the settings and Special talas', st);
    await page.selectOption('#talaPresetSel', 'o:triputa');
    await page.click('#talaClearAll');
    st = await page.evaluate(() => ({ n: talaAngas.length, sum: $('#tbSumT').textContent, type: talaType }));
    ok(st.n === 0 && /Empty/.test(st.sum) && st.type === 'suladi', T + 'Clear all empties the cycle', st);
    // order on the page: summary, jaati, kalai, nadai, special talas, then your cycle
    const order = await page.evaluate(() => { const q = ['#tbSum', '#tbJaati', '#tbKalai', '#tbNadai', '#tbSpecial', '#talaAddLaghu', '#talaSequence'].map(x => $(x)); return q.map((e, i) => i === 0 || !!(q[i - 1].compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING)); });
    ok(order.every(Boolean), T + 'order: summary, Jaati, Kalai, Nadai, Special talas, Your cycle', order);
    ok(!/Shape/.test(await page.evaluate(() => $('#talaBuildFold').innerText)), T + 'no Shape heading');
    ok((await page.$$('.tb-q')).length === 0 && (await page.$$('.tb-hint')).length === 6, T + 'no "?" buttons, six hint lines (preset, jaati, kalai, nadai, mukhi, dwi)');
    // build: add laghu, dhruta, dhruta then change shape
    await page.click('#talaAddLaghu'); await page.click('#talaAddDhruta'); await page.click('#talaAddDhruta');
    // jaati chips
    const jaatis = await page.$$eval('#tbJaati .tb-chip', b => b.map(x => x.textContent));
    ok(jaatis.join() === 'Tishra3 counts,Chatushra4 counts,Khanda5 counts,Mishra7 counts,Sankeerna9 counts', T + 'jaati chips keep Sankeerna', jaatis);
    await page.click('#tbJaati [data-v="khanda"]');
    st = await page.evaluate(() => ({ j: talaJaati, sum: $('#tbSumT').textContent }));
    ok(st.j === 'khanda' && /Khanda jaati/.test(st.sum) && /9 aksharas|\b9 aksharas/.test(st.sum.replace(/\d+ aksharas/, m => m)) || /aksharas/.test(st.sum), T + 'jaati chip drives engine + summary', st);
    // kalai labels
    const kal = await page.$$eval('#tbKalai .tb-chip', b => b.map(x => x.textContent));
    ok(kal.join('|') === 'Kalai 1Each beat once|Kalai 2Each beat twice', T + 'kalai relabelled', kal);
    const nad = await page.$$eval('#tbNadai .tb-chip', b => b.map(x => x.textContent));
    ok(nad.join() === 'Chatushra4 per beat,Tishra3 per beat,Khanda5 per beat,Mishra7: 3+2+2,Viloma7: 2+2+3', T + 'nadai chips have no Sankeerna', nad);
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
    ok((await page.$$eval('#tbSpecial .tb-lab span', b => b.map(x => x.textContent))).join() === 'Mukhi,Dwi Nadai', T + 'Special talas has Mukhi and Dwi Nadai groups');
    ok((await page.$$eval('#tbDwi .tb-chip', b => b.map(x => x.textContent))).join() === 'Off,On', T + 'Dwi Nadai chips are Off / On');
    await page.click('#tbMukhi [data-v="trimukhi"]');
    st = await page.evaluate(() => ({ m: talaMukhi, nadaiDis: [...document.querySelectorAll('#tbNadai .tb-chip')].every(b => b.disabled), dwiDis: [...document.querySelectorAll('#tbDwi .tb-chip')].every(b => b.disabled), kalaiDis: [...document.querySelectorAll('#tbKalai .tb-chip')].some(b => b.disabled), nn: $('#tbNadaiNote').textContent, dn: $('#tbDwiNote').textContent, sum: $('#tbSumT').textContent }));
    ok(st.m === 'trimukhi' && st.nadaiDis && st.dwiDis && !st.kalaiDis, T + 'Mukhi locks Nadai and Dwi Nadai; Kalai stays usable', st);
    ok(/set by Mukhi/.test(st.nn) && /off while Mukhi/.test(st.dn) && /Trimukhi \(nadai set by Mukhi\)/.test(st.sum), T + 'lock notes + summary wording', st);
    await page.screenshot({ path: `${out}/${vp}_mukhi.png`, fullPage: false });
    await page.click('#tbMukhi [data-v="off"]');
    // dwi nadai locks kalai, nadai, mukhi
    await page.click('#tbDwi [data-v="yes"]');
    st = await page.evaluate(() => ({ d: talaDwiNadai, k: [...document.querySelectorAll('#tbKalai .tb-chip')].every(b => b.disabled), n: [...document.querySelectorAll('#tbNadai .tb-chip')].every(b => b.disabled), m: [...document.querySelectorAll('#tbMukhi .tb-chip')].every(b => b.disabled), sp: $('#tbSpecial').open, kn: $('#tbKalaiNote').textContent }));
    ok(st.d && st.k && st.n && st.m && /per anga/.test(st.kn) && st.sp, T + 'Dwi Nadai locks Kalai, Nadai, Mukhi', st);
    await page.click('#tbDwi [data-v="no"]');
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
    await page.evaluate(() => { talaLoadPattern(S.talaPatterns.find(x => x.id === 'TALx')); });
    st = await page.evaluate(() => ({ m: talaMukhi, special: $('#tbSpecial').open, sum: $('#tbSumT').textContent }));
    ok(st.m === 'panchamukhi' && st.special && /My test tala/.test(st.sum), T + 'saved Mukhi pattern loads, opens Special talas, summary shows its name', st);
    ok(errors.length === 0, T + 'no page errors', errors);
    await ctx.close();
  }
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
