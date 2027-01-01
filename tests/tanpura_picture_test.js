// The Tanpura picture in the pill, the full-screen Tala view, the lesson bar and the lock-screen player: nothing sticks out, the word goes where there is no room.
const {chromium, devices} = require('playwright'); const port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if(!c) bad++; };
(async () => {
  const b = await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
  for(const w of [320, 340, 341, 360, 412, 820]){
    const c = await b.newContext({...devices['Pixel 7'], viewport:{width:w, height:800}, serviceWorkers:'block'}); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(`http://localhost:${port}/index.html`); await p.waitForTimeout(700);
    await p.evaluate(() => { try{ lsSet('tour_seen','1'); }catch(e){} });
    await p.click('.tab[data-tab=abhyasa]'); await p.evaluate(() => tpStart()); await p.waitForTimeout(800);
    const fb = await p.evaluate(() => { const bar = document.querySelector('#tpFloatBar'), i = bar.querySelector('img.tpi'), r = bar.getBoundingClientRect(); return {shown: getComputedStyle(bar).display !== 'none', img: i && i.naturalWidth > 0 && i.getBoundingClientRect().height > 20, inside: r.left >= 0 && r.right <= innerWidth}; });
    ok(fb.shown && fb.img && fb.inside, `${w}px: pill shows picture and fits`);
    await p.click('.tab[data-tab=laya]'); await p.evaluate(() => { tpStop(); talaStart(); }); await p.waitForTimeout(1200);
    const fs = await p.evaluate(() => { const q = s => document.querySelector(s), mix = q('.tpv-mix'), tp = q('#pvTp'), mr = mix.getBoundingClientRect(), tr = tp.getBoundingClientRect(), top = q('.tpv-top').getBoundingClientRect();
      return {mixIn: mr.left >= 0 && mr.right <= innerWidth + 1, mixOver: mix.scrollWidth <= mix.clientWidth + 1, word: getComputedStyle(tp.querySelector('.tpw')).display !== 'none', btnIn: tr.right <= innerWidth && tr.left >= 0, img: !!tp.querySelector('img.tpi') && !!mix.querySelector('img.tpi')}; });
    ok(fs.mixIn && fs.mixOver && fs.btnIn && fs.img, `${w}px: full-screen view fits, button ${fs.word ? 'with word' : 'picture only'}`);
    ok(w > 340 ? fs.word : !fs.word, `${w}px: word ${w > 340 ? 'kept' : 'dropped'} in the full-screen button`);
    await p.evaluate(() => talaStop());
    await p.click('.tab[data-tab=abhyasa]').catch(() => {}); await p.evaluate(() => abOpenLesson('sarali', 1)); await p.waitForTimeout(700);
    const ab = await p.evaluate(() => { const v = document.querySelector('.ab-vols'), l = v.querySelector('label'), s = l.querySelector('input'); const r = v.getBoundingClientRect(); return {img: !!l.querySelector('img.tpi'), slider: Math.round(s.getBoundingClientRect().width), inside: v.scrollWidth <= v.clientWidth + 1 && r.right <= innerWidth}; });
    ok(ab.img && ab.inside && ab.slider >= 40, `${w}px: lesson bar fits, Tanpura slider ${ab.slider} px`);
    ok(errs.length === 0, `${w}px: no page errors ${errs.join('|')}`);
    await c.close();
  }
  const c = await b.newContext({...devices['Pixel 7'], serviceWorkers:'block'}); const p = await c.newPage(); await p.goto(`http://localhost:${port}/index.html`); await p.waitForTimeout(700);
  await p.evaluate(() => { tpStart(); }); await p.waitForTimeout(800);
  const art = await p.evaluate(() => navigator.mediaSession.metadata.artwork.map(a => a.src.split('/').pop()));
  ok(art.join() === 'tp-art-192-v2.webp,tp-art-512-v2.webp', 'lock-screen player uses the Tanpura picture: ' + art.join());
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
