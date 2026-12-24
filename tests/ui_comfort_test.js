// Play button at the top, tab titles, "First string" label, tap targets 44 px, no small text (phone)
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ ...devices['Pixel 7'] }); const p = await c.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  let bad = 0; const ok = (v, m) => { if (!v) { bad++; console.log('FAIL', m); } else console.log('PASS', m); };
  await p.goto('http://localhost:8765/index.html'); await p.evaluate(() => localStorage.setItem('srl_tour_seen', '1')); await p.reload(); await p.waitForTimeout(1200);
  const y = s => p.evaluate(s => document.querySelector(s).getBoundingClientRect().top, s);
  ok(await y('#tpPlay') < await y('#tpScaleChips'), 'Play button sits above the scale chips');
  ok(await p.evaluate(() => { const r = document.getElementById('tpPlay').getBoundingClientRect(); return r.width >= 56 && Math.abs(r.width - r.height) < 1; }), 'Play button is a round 56px+ button');
  ok(await p.evaluate(() => /First string/.test(document.getElementById('tpStringSeg').previousElementSibling.textContent)), 'label says First string');
  ok(await p.evaluate(() => /kattai/.test(document.getElementById('tpNowTxt').textContent) && /First string/.test(document.getElementById('tpNowSub').textContent)), 'status shows scale and first string');
  await p.click('#tpPlay'); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => document.getElementById('tpNow').classList.contains('on') && /Stop tanpura/.test(document.getElementById('tpPlay').textContent)), 'Play turns into Stop while playing');
  await p.click('#tpPlay'); await p.waitForTimeout(300);
  await p.evaluate(() => go('raga')); await p.waitForTimeout(400);
  ok(await p.evaluate(() => { const b = [...document.querySelectorAll('#tuViewSeg button')], r = document.querySelector('#tuViewSeg').getBoundingClientRect(), bn = document.querySelector('#paneRaga .banner').getBoundingClientRect();
    return b.map(e => e.querySelector('.vt').textContent + ':' + e.querySelector('small').textContent).join('|') === 'Tuner:Check your pitch live|Sadhana:Guided svara practice' && b.every(e => e.querySelector('svg') && e.offsetHeight >= 60) && r.top - bn.bottom >= 10; }), 'raga tab: the green bar names its two pages, with a gap below the banner');
  for (const [tab, t] of [['svara', 'Tanpura'], ['raga', ''], ['laya', 'Tala'], ['abhyasa', 'Lessons']]) {
    await p.evaluate(t => document.querySelector('.tab[data-tab="' + t + '"]').click(), tab); await p.waitForTimeout(500);
    if (t) ok(await p.evaluate(([tab, t]) => { const e = document.querySelector('#pane' + tab[0].toUpperCase() + tab.slice(1) + ' .tab-ttl'); return !!e && e.offsetParent !== null && e.querySelector('b').textContent === t; }, [tab, t]), tab + ' tab has the title ' + t);
    const r = await p.evaluate(() => { const tiny = [], sm = []; document.querySelectorAll('button,a,input:not([type=hidden]),select,[role=button]').forEach(e => { const r = e.getBoundingClientRect(); const cd = e.closest('details'); if (e.closest('svg') || (cd && !cd.open && !e.closest('summary')) || r.width < 2 || r.height < 2 || e.type === 'range' || getComputedStyle(e).visibility === 'hidden') return; if (r.height < 43.5 || r.width < 43.5) tiny.push((e.id || e.className || e.tagName) + ''); }); document.querySelectorAll('body *').forEach(e => { const cd = e.closest('details'); if (e.closest('svg') || (cd && !cd.open && !e.closest('summary'))) return; if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return; if (e.getBoundingClientRect().width < 1) return; const fs = parseFloat(getComputedStyle(e).fontSize); if (fs > 0 && fs < 12) sm.push(e.id || e.className || e.tagName); }); return { tiny, sm }; });
    ok(r.tiny.filter(x => x !== 'talaPresetSel').length === 0, tab + ' taps are 44px+ ' + r.tiny.join(','));
    ok(r.sm.length === 0, tab + ' no text under 12px ' + r.sm.join(','));
  }
  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  await b.close(); console.log(bad ? 'FAILED ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
