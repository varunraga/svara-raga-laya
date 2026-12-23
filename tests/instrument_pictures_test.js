// Violin, Voice, Piano, synth keyboard, Mic and Metronome pictures: shown, loaded, nothing sticks out, lock-screen art for the Metronome.
const {chromium, devices} = require('playwright'); const port = process.argv[2] || 8765; let bad = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if(!c) bad++; };
(async () => {
  const b = await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
  for(const w of [320, 360, 412, 820]){
    const c = await b.newContext({...devices['Pixel 7'], viewport:{width:w, height:800}, serviceWorkers:'block'}); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(`http://localhost:${port}/index.html`); await p.waitForTimeout(700); await p.evaluate(() => { try{ lsSet('tour_seen','1'); }catch(e){} });
    const pics = sel => p.evaluate(s => [...document.querySelectorAll(s + ' img.pic')].map(i => i.complete && i.naturalWidth > 0 && getComputedStyle(i).display !== 'none'), sel);
    const fit = sel => p.evaluate(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return e.scrollWidth <= e.clientWidth + 1 && r.right <= innerWidth + 1 && r.left >= -1; }, sel);
    await p.click('.tab[data-tab=raga]'); await p.waitForTimeout(300);
    let r = await pics('#tuModeSeg'); ok(r.length === 2 && r.every(Boolean) && await fit('#tuModeSeg'), `${w}px Listening to: Violin and Voice pictures, fits`);
    await p.addStyleTag({content:'#tuHost:not(.tf) #tuDock{display:block!important}'}); await p.click('#tuStart'); await p.waitForTimeout(500);
    ok((await pics('#tuStart')).length === 1, `${w}px Start/Tuner off keeps the Mic picture`); await p.evaluate(() => { const b = document.querySelector('#tuStart'); if(b.classList.contains('on')) b.click(); });
    await p.evaluate(() => { if(typeof tfClose === 'function') tfClose(); }); await p.click('.tab[data-tab=svara]'); await p.waitForTimeout(300);
    ok((await pics('#tpMicMatch')).every(Boolean) && await fit('#tpMicMatch'), `${w}px Match from mic button has the Mic, fits`);
    const mt = await p.evaluate(() => { const t = document.querySelector('.mt-title'), row = t.closest('.mt-row'), i = t.querySelector('img.pic-mt'); return {img: i.complete && i.naturalWidth > 0, word: getComputedStyle(t.querySelector('.mtt')).display !== 'none', fits: row.scrollWidth <= row.clientWidth + 1}; });
    ok(mt.img && mt.fits && (w > 520 ? mt.word : !mt.word), `${w}px Metronome card: picture${mt.word ? ' + word' : ' alone'}, fits`);
    await p.evaluate(() => mtStart()); await p.click('.tab[data-tab=laya]'); await p.waitForTimeout(700);
    const fb = await p.evaluate(() => { const bar = document.querySelector('#mtFloatBar'), r = bar.getBoundingClientRect(); return {shown: getComputedStyle(bar).display !== 'none', img: bar.querySelector('img.pic-mt').naturalWidth > 0, inside: r.left >= 0 && r.right <= innerWidth, art: navigator.mediaSession.metadata.artwork.map(a => a.src.split('/').pop()).join()}; });
    ok(fb.shown && fb.img && fb.inside, `${w}px Metronome pill has the picture, fits`); ok(fb.art === 'mt-art-192-v1.webp', `${w}px lock-screen art for the Metronome: ${fb.art}`);
    await p.evaluate(() => mtStop());
    await p.click('.tab[data-tab=abhyasa]').catch(() => {}); await p.evaluate(() => abOpenLesson('sarali', 1)); await p.waitForTimeout(700);
    r = await pics('#abSound'); ok(r.length === 3 && r.every(Boolean), `${w}px Lesson played on: ${r.length} pictures`); ok(w < 340 || await fit("#abSound"), `${w}px Lesson played on fits`);
    r = await pics('#abInst'); ok(r.length === 2 && (w <= 340 || r.every(Boolean)) && await fit('#abInst'), `${w}px You play or sing: pictures, fits`);
    ok((await pics('#abVbBtn')).every(Boolean) && await fit('#abBar'), `${w}px lesson bar Violin button has the picture, bar fits`);
    ok(errs.length === 0, `${w}px no page errors ${errs.join('|')}`);
    await c.close();
  }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
