// The seven fixed Suladi Sapta Tala cards.  Run: python3 -m http.server 8765 &  then  node tests/tala_fixed_test.js [dir]
const { chromium } = require('playwright');
const out = process.argv[2] || '/tmp/srl_fixed'; require('fs').mkdirSync(out, { recursive: true });
let fails = 0; const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html'); await p.waitForLoadState('networkidle');
  await p.click('.tab[data-tab="laya"]'); await wait(400);
  await p.evaluate(() => { document.getElementById('talaFundCard').open = true; }); await wait(200);
  const cards = await p.$$eval('#talaFundCard .tala-saved-chip', a => a.map(c => [c.querySelector('.tsc-name').textContent, c.querySelector('.tsc-sym').textContent, c.querySelector('.tsc-meta').textContent]));
  ok(JSON.stringify(cards.map(c => c[0] + '|' + c[2])) === JSON.stringify(['Dhruva|Chatushra 14', 'Matya|Chatushra 10', 'Rupaka|Chatushra 6', 'Jhampa|Mishra 10', 'Triputa|Tishra 7', 'Ata|Khanda 14', 'Eka|Chatushra 4']), 'seven cards with the Alankara jaati and beat counts', cards);
  ok(await p.$eval('#talaFixedRow', e => /The seven Suladi Sapta talas of the Fundamental Alankaras\./.test(e.textContent)), 'heading line');
  ok(await p.$$eval('#talaFixedRow button', a => a.every(b => !/Delete|Rename|Share/i.test(b.textContent) && !b.dataset.tsc.match(/del|ren|share/))), 'no delete, rename or share buttons');
  await p.evaluate(() => document.querySelector('#talaFixedRow').scrollIntoView({ block: 'start' })); await wait(200); await p.screenshot({ path: out + '/fixed.png' });
  // Load Triputa: Tisra 3 + 2 + 2 = 7 beats
  await p.click('#talaFundCard .tala-saved-chip:nth-child(5) button[data-tsc="load"]'); await wait(400);
  const st = await p.evaluate(() => ({ j: talaJaati, a: talaAngas.map(x => x.type).join(','), id: talaLoadedId, total: document.querySelector('#talaTotal').textContent }));
  ok(st.j === 'tishra' && st.a === 'laghu,dhruta,dhruta' && st.id === 'fx:triputa', 'Load sets Triputa in Tisra jaati', st);
  ok(/28 aksharas/.test(st.total), 'total is 7 beats of 4 aksharas = 28', st.total);
  ok(await p.$eval('#talaFundCard .tala-saved-chip.loaded .tsc-name', e => e.textContent) === 'Triputa', 'the loaded card is marked');
  ok(!(await p.$eval('#talaLoadedLine', e => e.style.display !== 'none' && /Update this pattern/.test(e.textContent))), 'no "Update this pattern" for a fixed card');
  // Play on Ata starts the tala
  await p.click('#talaFundCard .tala-saved-chip:nth-child(6) button[data-tsc="play"]'); await wait(800);
  ok(await p.evaluate(() => talaPlaying === true && talaJaati === 'khanda' && talaAngas.length === 4), 'Play loads Ata (Khanda) and starts it');
  await p.evaluate(() => talaStop()); 
  // the fixed cards are not in the saved patterns and do not change their count
  ok(await p.evaluate(() => (S.talaPatterns || []).length === 0), 'nothing was added to the saved patterns');
  // your own saved pattern still works next to them
  await p.evaluate(() => { S.talaPatterns = S.talaPatterns || []; S.talaPatterns.push({ id: 'u1', name: 'Mine', type: 'suladi', jaati: 'chatushra', kalai: 1, nadai: 'normal', angas: ['laghu'], updatedAt: Date.now() }); renderAll(); }); await wait(200);
  ok(await p.$eval('#talaSavedRow', e => /Saved patterns · 1/.test(e.textContent)), 'Saved patterns count ignores the fixed cards');
  ok(await p.$$eval('#talaFundCard .tala-saved-chip', a => a.length) === 7, 'still seven fixed cards');
  await p.evaluate(() => document.querySelector('#talaSavedRow').scrollIntoView({ block: 'center' })); await wait(200); await p.screenshot({ path: out + '/with_saved.png' });
  ok(errs.length === 0, 'no page errors', errs);
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
