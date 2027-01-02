// Daily routine, the sheet where it is set up: one open card, the others folded, one tap for speed and how.
// Run: python3 -m http.server 8765 &  then  node tests/routine_sheet_test.js 8765
const { chromium } = require('playwright');
const port = process.argv[2] || '8765', out = '/tmp/srl_routine'; require('fs').mkdirSync(out, { recursive: true });
let bad = 0; const ok = (v, m, x) => { if (!v) { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } else console.log('PASS', m); };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  for (const [name, w, h, theme, lt] of [['phone', 360, 703, 'light', 'green'], ['dark', 360, 703, 'dark', 'green'], ['small', 320, 568, 'light', 'green'], ['iphone', 430, 873, 'light', 'green'], ['cream', 390, 760, 'light', 'cream'], ['plum', 390, 760, 'light', 'plum'], ['laptop', 1280, 800, 'light', 'green']]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: w < 900, hasTouch: w < 900, serviceWorkers: 'block' }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); const T = name + ': ';
    await p.addInitScript(() => { for (const k of ['srl_tour_seen', 'srl_offline_told', 'srl_inst_no']) localStorage.setItem(k, '1'); localStorage.setItem('srl_whats_seen', '2099'); });
    await p.goto('http://localhost:' + port + '/index.html'); await wait(1000);
    await p.evaluate(([th, lt]) => { document.querySelector('[data-theme-pick=' + th + ']').click(); const l = document.querySelector('.th-sw[data-lt="' + lt + '"]'); if (th === 'light' && l) l.click(); go('abhyasa'); }, [theme, lt]); await wait(300);
    const shot = n => p.screenshot({ path: out + '/' + name + '-' + n + '.png' }), st = () => p.evaluate(() => JSON.stringify(abRtEdit)), head = () => p.textContent('#abRtN'), press = s => w < 900 ? p.tap(s) : p.click(s);
    const fit = () => p.evaluate(() => { const m = document.querySelector('#mdAbRoutine .modal'), box = m.getBoundingClientRect(), f = document.querySelector('.rt-foot').getBoundingClientRect(); const cut = [...m.querySelectorAll('button, .rt-nm b, .rt-two .rt-sel')].filter(e => e.scrollWidth > e.clientWidth + 1 && e.clientWidth).map(e => e.className + ':' + e.textContent.slice(0, 20)); const small = [...m.querySelectorAll('button, .rt-two .rt-sel')].filter(e => { const r = e.getBoundingClientRect(); return r.height < 39.5 || r.width < 40; }).map(e => e.textContent.slice(0, 20)); return { side: m.scrollWidth - m.clientWidth, cut, small, foot: f.bottom <= box.bottom + 1 && f.top > box.top }; });
    await press('#abRtSet'); await wait(450); await shot('1-first');
    ok(await p.isVisible('#abRtHelp') && await head() === '1 step · 1 lesson' && await p.locator('.ab-rtrow.open').count() === 1, T + 'the first time: two lines of help and one open card', await head());
    let f = await fit(); ok(f.side <= 0 && !f.cut.length && !f.small.length && f.foot, T + 'everything fits, is big enough to tap, and Save is in sight', f);
    if (name === 'phone' || name === 'iphone') ok(await p.evaluate(() => document.getElementById('abRtAdd').getBoundingClientRect().bottom <= document.querySelector('.rt-foot').getBoundingClientRect().top + 11), T + 'Add lessons is in sight the first time');
    await p.selectOption('.open select[data-f="b"]', '3'); await press('.open [data-sp="2"]'); await press('.open [data-mode="listen"]');
    ok(await st() === '[{"t":"sarali","a":1,"b":3,"sp":2,"mode":"listen"}]' && await head() === '1 step · 3 lessons', T + 'lessons, speed and how are kept', await st());
    ok(await p.evaluate(() => [...document.querySelectorAll('.open [aria-pressed="true"]')].map(e => e.textContent).join() === '2nd,Listen' && document.querySelector('.open .rt-nm small').textContent === 'Lessons 1 to 3'), T + 'the chosen ones are lit');
    await p.selectOption('.open select[data-f="a"]', '5'); ok(JSON.parse(await st())[0].b === 5, T + 'From past To takes To along'); await p.selectOption('.open select[data-f="a"]', '1'); await p.selectOption('.open select[data-f="b"]', '3');
    await press('#abRtAdd'); await wait(500); await p.selectOption('.open select[data-f="t"]', 'alankara'); await p.selectOption('.open select[data-f="b"]', '7'); await press('.open [data-sp="tri"]');
    await press('#abRtAdd'); await wait(500); await p.selectOption('.open select[data-f="t"]', 'mandra'); await wait(300); await shot('2-three');
    const x = await p.evaluate(() => { const o = document.querySelector('.ab-rtrow.open'), m = document.querySelector('#mdAbRoutine .modal').getBoundingClientRect(), r = o.getBoundingClientRect(), f = document.querySelector('.rt-foot').getBoundingClientRect(); return { k: o.dataset.k, folded: [...document.querySelectorAll('.ab-rtrow:not(.open) .rt-nm')].map(e => e.innerText.replace('\n', ' | ')), nums: [...document.querySelectorAll('.rt-num u')].map(e => e.textContent).join(''), seen: (r.bottom <= f.top + 1 && r.top >= m.top - 1) || r.height > f.top - m.top - 20 }; });
    ok(x.k === '2' && x.nums === '123' && x.folded.join() === 'Sarali varisai 1 to 3 | 2nd speed · Listen,Fundamental alankara 1 to 7 | Trikalam · Listen' && x.seen, T + 'a new step opens, the others fold into one line each', x);
    f = await fit(); ok(f.side <= 0 && !f.cut.length && !f.small.length && f.foot, T + 'three steps: everything fits', f);
    await press('[data-open="0"]'); await wait(500); ok(await p.evaluate(() => abRtK === 0 && document.querySelectorAll('.ab-rtrow.open').length === 1 && document.querySelector('.ab-rtrow.open').dataset.k === '0'), T + 'a tap on a folded card opens it and folds the other'); ok(await p.evaluate(() => document.querySelector('#mdAbRoutine .modal').scrollTop < 2), T + 'the heading is in sight'); await shot('3-first-open');
    await press('[data-open="2"]'); await wait(400); await press('.open [data-del]'); await wait(300); ok(JSON.parse(await st()).length === 2 && await head() === '2 steps · 10 lessons', T + 'the cross takes a step away', await head());
    if (name === 'phone') { await press('.open [data-del]'); await press('.open [data-del]'); ok(await head() === 'No lessons yet' && await p.locator('.ab-rtrow').count() === 0, 'no step left: it says so'); await shot('4-empty'); await press('#abRtAdd'); await wait(300); ok(await p.locator('.ab-rtrow.open').count() === 1, 'Add lessons starts again'); }
    await press('#abRtSave'); await wait(400); ok(await p.evaluate(() => !document.getElementById('mdAbRoutine').classList.contains('show') && !!document.getElementById('abRtChange')), T + 'Save closes the sheet and the card on the page has the routine');
    await press('#abRtChange'); await wait(400); ok(!(await p.isVisible('#abRtHelp')) && await p.evaluate(() => abRtK === 0), T + 'the next time without the help lines');
    if (name === 'laptop') { await p.focus('.open [data-sp="1"]'); await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); ok(await p.evaluate(() => document.activeElement.dataset.sp === '2' && document.activeElement.getAttribute('aria-pressed') === 'true'), T + 'with the keyboard the place is kept'); }
    ok(!errs.length, T + 'no page errors', errs); await c.close();
  }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
