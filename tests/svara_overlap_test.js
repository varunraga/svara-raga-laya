// No svara of a lesson may touch its neighbour, a bar or the edge: every lesson, A / A+ / A++ tapped as a user does, every script and speed,
// in the serif of an Android phone (Noto Serif, wide) and in that of an iPhone (Georgia; Gelasio has the same widths).
// Needs the fonts "Noto Serif" and "Noto Sans Kannada" installed here; it says so when they are missing.
// NODE_PATH=$(npm root -g) node tests/svara_overlap_test.js [port] [width,width]
const { chromium } = require('playwright'); const PORT = process.argv[2] || 8765, WID = (process.argv[3] || '320,360,390,430').split(',').map(Number);
let pass = 0, fail = 0; const ok = (c, m, x) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : '\n   ' + (x || []).join('\n   '))); };
(async () => { const b = await chromium.launch();
  for (const font of ['Noto Serif', 'Gelasio']) for (const W of WID) {
    const p = await (await b.newContext({ viewport: { width: W, height: 760 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { for (const k of ['srl_tour_seen', 'srl_offline_told', 'srl_inst_no']) localStorage.setItem(k, '1'); localStorage.setItem('srl_whats_seen', '2099'); });
    await p.goto('http://localhost:' + PORT + '/index.html'); await p.addStyleTag({ content: '@font-face{font-family:Georgia;src:local("' + font + '"),local("' + font + ' Regular"),local("' + font.replace(' ', '') + '-Regular")}' }); await p.waitForTimeout(700);
    const r = await p.evaluate(async font => {
      await document.fonts.load('20px Georgia'); const cx = document.createElement('canvas').getContext('2d'); cx.font = '100px Georgia'; const w1 = cx.measureText('mama').width; cx.font = '100px "' + font + '"'; const w2 = cx.measureText('mama').width; cx.font = '100px monospace'; const real = Math.abs(w1 - w2) < .5 && Math.abs(w2 - cx.measureText('mama').width) > 1;
      go('abhyasa'); const T = [...$$('#abHome .ab-n')].map(x => [x.dataset.t, +x.dataset.n]), bad = [], stat = {}; let n = 0;
      const rects = el => { const o = [], tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let t; while ((t = tw.nextNode())) { if (!t.data.trim()) continue; const q = document.createRange(); q.selectNodeContents(t); const c = q.getBoundingClientRect(); if (c.width) o.push(c); } return o; };
      const box = el => { const q = rects(el); return q.length ? { l: Math.min(...q.map(c => c.left)), r: Math.max(...q.map(c => c.right)), t: el.textContent } : null; };
      const look = () => { let g = 99, at = '', fs = 0; const nt = $('#abNotes'), edge = nt.getBoundingClientRect();
        for (const row of nt.querySelectorAll('.ab-gr')) { if (!row.offsetWidth) continue; fs = fs || parseFloat(getComputedStyle(row).fontSize);
          for (const layer of ['.ab-sv', '.ab-sy']) { const it = []; for (const c of row.children) { if (c.classList.contains('ab-bar')) { const q = layer === '.ab-sv' && box(c); if (q) it.push(Object.assign(q, { bar: 1 })); } else if (c.classList.contains('ab-gc')) { const e = c.querySelector(layer) || (layer === '.ab-sv' ? c : null), q = e && box(e); if (q) it.push(q); } }
            it.forEach((q, i) => { if (i) { const d = q.l - it[i - 1].r; if (d < g) { g = d; at = it[i - 1].t + ' ' + q.t; } } if (q.r > edge.right + .5 || q.l < edge.left - .5) { g = -9; at = 'edge ' + q.t; } }); } }
        // the columns stand under each other: one centre for each column, on every row
        const col = {}; for (const row of nt.querySelectorAll('.ab-gr')) { if (!row.offsetWidth || row.closest('.ab-rcard')) continue; let j = 0; for (const c of row.children) { if (!c.classList.contains('ab-gc')) { if (c.classList.contains('ab-ge')) j++; continue; } const q = c.getBoundingClientRect(), x = (q.left + q.right) / 2; if (col[j] === undefined) col[j] = x; else if (Math.abs(col[j] - x) > 1) { g = -8; at = 'column ' + (j + 1) + ' is out of line at ' + c.textContent; } j++; } }
        return { g, at, fs }; };
      for (const [t, k] of T) { abPrefs().size = 0; abOpenLesson(t, k); const sps = [1, 2, 3].filter(s => { const c = $('#abSpeed [data-v="' + s + '"]'); return s === 1 || (c && !c.disabled); });
        for (const s of sps) { const c = $('#abSpeed [data-v="' + s + '"]'); if (c) c.click(); for (const w of ['sa', 'SRG', 'kn']) { $('#abWrite [data-v="' + w + '"]').click(); const f = [];
          for (const z of [0, 1, 2]) { $('#abSize [data-v="' + z + '"]').click(); n++; const q = look(); f.push(q.fs); const id = (abBuild().pc ? 'piece' : 'lesson') + ' A' + '+'.repeat(z) + ' ' + w, m = stat[id] = stat[id] || { lo: 99, hi: 0, gap: 99 }; m.lo = Math.min(m.lo, q.fs); m.hi = Math.max(m.hi, q.fs); m.gap = Math.min(m.gap, q.g); if (q.g < Math.max(1.5, q.fs * .1)) bad.push(t + k + ' speed ' + s + ' ' + w + ' A' + '+'.repeat(z) + ': "' + q.at + '" gap ' + q.g.toFixed(1) + ' at ' + q.fs.toFixed(1) + 'px'); }
          if (!(f[0] <= f[1] + .01 && f[1] < f[2])) bad.push(t + k + ' speed ' + s + ' ' + w + ': A, A+, A++ do not grow: ' + f.map(x => x.toFixed(1))); } }
      } return { n, bad, stat, real, over: document.documentElement.scrollWidth - innerWidth }; }, font);
    ok(r.real, font + ' ' + W + ': the font is installed here'); ok(!r.bad.length, font + ' ' + W + ': ' + r.n + ' views, nothing touches' + (r.bad.length ? ' (' + r.bad.length + ' do)' : ''), r.bad.slice(0, 12)); ok(r.over <= 0 && !errs.length, font + ' ' + W + ': no sideways scrolling, no errors', errs);
    if (process.env.STAT) console.log(Object.entries(r.stat).map(([k, v]) => '     ' + k.padEnd(18) + v.lo.toFixed(1) + '–' + v.hi.toFixed(1) + 'px, smallest gap ' + v.gap.toFixed(1)).join('\n'));
    await p.context().close(); }
  await b.close(); console.log('pass ' + pass + ' fail ' + fail); process.exit(fail ? 1 : 0); })();
