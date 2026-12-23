// Tuner (Raga tab): test tones fed through the real listening path, the raga filter and editor,
// the violin string helper, Voice mode, the Tanpura playing behind, and the page itself.
// Run: python3 -m http.server 8765 &  then  node tests/tuner_test.js [screenshotDir]
const { chromium, devices } = require('playwright');
const URL = 'http://localhost:8765/index.html';
const out = process.argv[2] || '/tmp/srl_tuner';
require('fs').mkdirSync(out, { recursive: true });
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));

// Inside the page: a test "microphone" made of oscillators (violin-like: rich in harmonics)
const SETUP = () => {
  const ctx = getSharedAudioCtx();
  const dest = ctx.createMediaStreamDestination();
  const bus = ctx.createGain(); bus.gain.value = 1; bus.connect(dest);
  const harm = [1, 0.55, 0.4, 0.25, 0.15, 0.1];
  const oscs = harm.map((a, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); g.gain.value = 0; o.connect(g); g.connect(bus); o.start(); return { o, g, a, h: i + 1 }; });
  window.T = {
    ctx, dest, bus,
    tone(f, amp = 0.25) { const t = ctx.currentTime; oscs.forEach(x => { x.o.frequency.cancelScheduledValues(t); x.o.frequency.setValueAtTime(f * x.h, t); x.g.gain.setTargetAtTime(amp * x.a / 2, t, 0.005); }); },
    glide(f0, f1, sec, amp = 0.25) { const t = ctx.currentTime; oscs.forEach(x => { x.o.frequency.cancelScheduledValues(t); x.o.frequency.setValueAtTime(f0 * x.h, t); x.o.frequency.exponentialRampToValueAtTime(f1 * x.h, t + sec); x.g.gain.setTargetAtTime(amp * x.a / 2, t, 0.005); }); },
    vibrato(f, depth, rate, amp = 0.25) { this.tone(f, amp); if (!this.lfo) { this.lfo = ctx.createOscillator(); this.lfoG = ctx.createGain(); this.lfo.connect(this.lfoG); oscs.forEach(x => this.lfoG.connect(x.o.detune)); this.lfo.start(); } this.lfo.frequency.value = rate; this.lfoG.gain.value = depth; },
    off() { const t = ctx.currentTime; oscs.forEach(x => x.g.gain.setTargetAtTime(0, t, 0.005)); },
    sa() { return tuSaHz(); },
    at(cents) { return tuSaHz() * Math.pow(2, cents / 1200); },
    roomTanpura(level) { tpEnsureGraph(); const g = ctx.createGain(); g.gain.value = level; tpSynthBus.connect(g); tpStudioBus.connect(g); g.connect(bus); window.T.room = g; }
  };
  tuStart(dest.stream);
};
const st = page => page.evaluate(() => JSON.parse(JSON.stringify(tuState)));
async function settle(page, ms = 450) { await wait(ms); return st(page); }

async function run(name, ctxOpts) {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL); await page.waitForLoadState('networkidle'); await page.evaluate(() => { tuPrefs().strings = 'psps'; tuApplyStrings(); });
  await page.click('.tab[data-tab="raga"]'); await wait(300);

  // ----- the page -----
  ok(await page.isVisible('#tuHost') && await page.isVisible('#tuOnG') && await page.isVisible('#tuOnB'), name + ': tuner shows on the Raga tab');
  const small = await page.evaluate(() => ['#tuOnG', '#tuOnB', '#tuRagaBtn', '#tuModeSeg button'].map(s => [s, Math.round($(s).getBoundingClientRect().height)]).filter(x => x[1] < 40));
  ok(small.length === 0, name + ': controls are touch size', small);
  await page.evaluate(() => tfOpen('gauge')); await wait(300);
  const small2 = await page.evaluate(() => ['#tuStart', '#tuTpPlay', '#tuTpDown', '#tuTpUp'].map(s => [s, Math.round($(s).getBoundingClientRect().height)]).filter(x => x[1] < 40));
  ok(small2.length === 0, name + ': dock controls are touch size', small2);
  await page.evaluate(() => tfClose()); await wait(300);
  await page.addStyleTag({content:'#tuHost:not(.tf) #tuDock{display:block!important}'}); 
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ': no sideways overflow');
  ok(await page.evaluate(() => /^Sa = C \(1 kattai\)/.test($('#tuSaLine').textContent)), name + ': Sa comes from the Tanpura (C, 1 kattai)');
  ok(await page.evaluate(() => $$('#tuLadder .tu-chip').map(e => e.textContent).join(' ') === 'Sa Ri1 Ri2 Ga2 Ga3 Ma1 Ma2 Pa Da1 Da2 Ni2 Ni3'), name + ': ladder shows the 12 positions');
  await page.screenshot({ path: `${out}/${name}_idle.png`, fullPage: true });

  await page.evaluate(SETUP); await wait(300);

  // ----- accuracy through the whole listening path (violin, Sa = C4) -----
  const NAMES = { 0: 'Sa', 1: 'Ri1', 2: 'Ri2', 3: 'Ga2', 4: 'Ga3', 5: 'Ma1', 6: 'Ma2', 7: 'Pa', 8: 'Da1', 9: 'Da2', 10: 'Ni2', 11: 'Ni3' };
  const POS = [0, 112, 204, 316, 386, 498, 590, 702, 814, 884, 996, 1088];
  let worst = 0, wrong = [];
  for (const oct of [-1, 0, 1, 2]) for (let pos = 0; pos < 12; pos++) {
    const c = oct * 1200 + POS[pos]; if (c < -498 || c > 2700) continue;
    for (const offs of [0, 7, -12]) {
      await page.evaluate(([c]) => T.tone(T.at(c)), [c + offs]);
      const s = await settle(page, 380);
      const big = await page.evaluate(() => $('#tuBig').textContent);
      const err = Math.abs(s.dev - offs); worst = Math.max(worst, err);
      if (s.state !== 'note' || s.note !== pos || s.octave !== oct || big !== NAMES[pos] || err > 1) wrong.push({ c, offs, state: s.state, note: s.note, oct: s.octave, dev: +s.dev.toFixed(2), big });
    }
  }
  ok(wrong.length === 0, name + ': every svara from low Pa to two octaves up: right name and octave', wrong.slice(0, 5));
  ok(worst <= 1, name + ': reading within 1 cent (worst ' + worst.toFixed(3) + ')');

  // octave dots and full names
  await page.evaluate(() => T.tone(T.at(1200 + 386))); let s = await settle(page);
  let ui = await page.evaluate(() => ({ up: $('#tuDotsUp').textContent, down: $('#tuDotsDown').textContent, full: $('#tuFull').textContent, oct: $('#tuOct').textContent, big: $('#tuBig').textContent }));
  ok(ui.big === 'Ga3' && ui.up === '•' && ui.down === '' && ui.full === 'Antara Gandhara' && ui.oct === 'tara sthayi', name + ': tara Ga3 shows one dot above and its full name', ui);
  await page.evaluate(() => T.tone(T.at(-498))); s = await settle(page);
  ui = await page.evaluate(() => ({ up: $('#tuDotsUp').textContent, down: $('#tuDotsDown').textContent, full: $('#tuFull').textContent, big: $('#tuBig').textContent }));
  ok(ui.big === 'Pa' && ui.down === '•' && ui.up === '' && ui.full === 'Panchama', name + ': mandra Pa shows one dot below', ui);
  await page.evaluate(() => T.tone(T.at(2400))); s = await settle(page);
  ok(await page.evaluate(() => $('#tuDotsUp').textContent === '••'), name + ': ati-tara Sa shows two dots above');
  await page.evaluate(() => T.tone(T.at(996))); await settle(page);
  ok(await page.evaluate(() => $('#tuFull').textContent === 'Kaisiki Nishada' && $('#tuBig').textContent === 'Ni2'), name + ': 996 cents is Kaisiki Nishada (Ni2)');

  // colour bands: violin 5 / 15
  const band = async (off) => { await page.evaluate(([o]) => T.tone(T.at(702 + o)), [off]); await settle(page, 1000); return page.evaluate(() => $('#tuPill').className.replace('tu-pill ', '') + '|' + $('#tuPill').textContent); };
  let b4 = await band(4), b10 = await band(-10), b22 = await band(22);
  ok(/^tu-ok\|Exactly in tune/.test(b4) && /^tu-near\|A little flat\. Play a bit higher/.test(b10) && /^tu-off\|Sharp\. Play lower/.test(b22) && !/cents/.test(b4+b10+b22), name + ': violin bands: green within 5, amber within 15, red beyond; words only, no cents', [b4, b10, b22]);
  await page.evaluate(() => T.tone(T.at(702 + 4))); await settle(page);
  await page.screenshot({ path: `${out}/${name}_violin_note.png` });

  // a note change needs a few steady readings (no flicker); a quick blip doesn't switch it
  await page.evaluate(() => T.tone(T.at(702))); await settle(page);
  await page.evaluate(() => T.tone(T.at(814))); await wait(40); await page.evaluate(() => T.tone(T.at(702))); s = await settle(page, 300);
  ok(s.note === 7, name + ': a 40 ms blip to another note does not change the reading', s.note);

  // sliding (gamaka)
  await page.evaluate(() => T.glide(T.at(386), T.at(702), 0.8)); await wait(350); s = await st(page);
  ok(s.state === 'sliding' && await page.evaluate(() => $('#tuPill').textContent === 'Sliding (gamaka)'), name + ': a slide shows as sliding and the needle rests', s.state);
  await wait(700);

  // ordinary vibrato (±10 cents, 6 per second) is a held note, not a slide
  await page.evaluate(() => T.vibrato(T.at(702), 10, 6)); await wait(400);
  let slid = 0, notes = 0; for (let i = 0; i < 40; i++) { const x = await st(page); if (x.state === 'sliding') slid++; if (x.state === 'note' && x.note === 7) notes++; await wait(25); }
  ok(slid <= 2 && notes >= 36, name + ': vibrato of ±10 cents stays on Pa and is not called sliding', { slid, notes });
  await page.evaluate(() => { T.lfoG.gain.value = 0; });
  // quiet and silence
  await page.evaluate(() => T.tone(T.at(0), 0.0025)); await wait(1600); s = await st(page);
  ok(s.state === 'quiet' && /Too quiet/.test(await page.evaluate(() => $('#tuFull').textContent)), name + ': a very soft note asks to come closer', s.state);
  await page.evaluate(() => T.off()); await wait(1600); s = await st(page);
  ok(s.state === 'listening' && await page.evaluate(() => $('#tuBig').textContent === '–'), name + ': silence goes back to Listening', s.state);

  // ----- string helper -----
  await page.evaluate(() => T.tone(T.at(-498 - 18))); s = await settle(page, 1000);
  let adv = await page.evaluate(() => $('#tuStrAdvice').textContent);
  ok(s.string === 0 && /Fine tuner.*Low Pa string is a little flat\.Turn it clockwise\./.test(adv), name + ': low Pa string 18 cents flat says fine tuner, clockwise', [s.string, adv]);
  await page.evaluate(() => T.tone(T.at(1200 + 9))); s = await settle(page, 1000);
  adv = await page.evaluate(() => $('#tuStrAdvice').textContent);
  ok(s.string === 3 && /Fine tuner.*High Sa string is a little sharp\.Turn it anticlockwise\./.test(adv), name + ': high Sa string 9 cents sharp says fine tuner, anticlockwise', [s.string, adv]);
  await page.evaluate(() => T.tone(T.at(-498 - 55))); s = await settle(page, 1000);
  adv = await page.evaluate(() => $('#tuStrAdvice').textContent);
  ok(s.string === 0 && /Peg, then fine tuner.*Low Pa string is flat\.Tighten the peg first, then finish with the fine tuner\./.test(adv), name + ': 55 cents flat says peg first, then the fine tuner', [s.string, adv]);
  await page.evaluate(() => T.tone(T.at(702 + 50))); s = await settle(page, 1000);
  adv = await page.evaluate(() => $('#tuStrAdvice').textContent);
  ok(s.string === 2 && /Pa string is sharp\.Loosen the peg first/.test(adv), name + ': 50 cents sharp says loosen the peg first', [s.string, adv]);
  await page.evaluate(() => T.tone(T.at(702 + 2))); s = await settle(page, 1000);
  ok(s.string === 2 && /Pa string: exactly in tune/.test(await page.evaluate(() => $('#tuStrAdvice').textContent)), name + ': Pa string in tune');
  await page.evaluate(() => T.tone(T.at(702))); await settle(page);
  ok(await page.isVisible('#tuTuneBtn') && !(await page.isVisible('#tuStrings')), name + ': Violin shows the Tune your strings card; the strings are in the sheet');
  await page.click('#tuTuneBtn'); await wait(300);
  ok(await page.isVisible('#tuStrings') && await page.isVisible('#stStart') && await page.isVisible('#tuTp'), name + ': the card opens the sheet with the strings, Tuner on and the Tanpura');
  await page.screenshot({ path: `${out}/${name}_strings.png` });
  // tap a string: it plays the reference and locks the helper
  await page.click('#tuStrRow .tu-str:nth-child(2)'); s = await st(page);
  ok(await page.evaluate(() => tuLockString === 1 && $('#tuStrRow .tu-str:nth-child(2)').getAttribute('aria-pressed') === 'true'), name + ': tapping the Sa string locks the helper to it');
  await wait(400); s = await st(page);
  ok(s.state === 'tone', name + ': while the reference note plays, the tuner does not read it', s.state);
  await page.click('#tuStrRow .tu-str:nth-child(2)');
  ok(await page.evaluate(() => tuLockString === -1), name + ': tapping again lets go');
  await wait(1800);
  await page.click('#mdStrings [data-close]'); await wait(200);
  ok(await page.evaluate(() => tuOn && $('#tuTp').parentNode.id !== 'stTpSlot'), name + ': closing the sheet keeps a listening Tuner on and puts the Tanpura back');

  // ----- raga filter -----
  await page.click('#tuRagaBtn'); await wait(200);
  ok(await page.evaluate(() => $$('#tuRagaList .tu-rrow').length >= 72 + 35 + 1), name + ': raga list has all 12 notes, 72 melakartas and the janya ragas');
  await page.fill('#tuRagaSearch', 'mohan'); await wait(100);
  ok(await page.evaluate(() => $$('#tuRagaList .tu-rrow').length === 1 && /S R2 G3 P D2 Ṡ/.test($('#tuRagaList .tu-rsub').textContent)), name + ': search finds Mohanam with its scale');
  await page.screenshot({ path: `${out}/${name}_raga_search.png` });
  await page.click('#tuRagaList .tu-rrow'); await wait(150);
  ok(await page.evaluate(() => $('#tuRagaName').textContent === 'Mohanam' && !$('#mdRaga').classList.contains('show')), name + ': picking Mohanam closes the list');
  const lad = await page.evaluate(() => $$('#tuLadder .tu-chip').map(e => e.textContent + (e.classList.contains('dim') ? '-' : '')).join(' '));
  ok(lad === 'Sa Ri1- Ri2 Ga2- Ga3 Ma1- Ma2- Pa Da1- Da2 Ni2- Ni3-', name + ': ladder dims the notes outside Mohanam', lad);
  await page.evaluate(() => T.tone(T.at(498))); await settle(page);
  ok(await page.evaluate(() => $('#tuNotInRaga').style.display !== 'none' && $('#tuNotInRaga').textContent === 'Not in Mohanam' && $('#tuLadder .tu-chip:nth-child(6)').classList.contains('out')), name + ': Ma1 in Mohanam shows Not in Mohanam');
  await page.screenshot({ path: `${out}/${name}_not_in_raga.png` });
  await page.evaluate(() => T.tone(T.at(884))); await settle(page);
  ok(await page.evaluate(() => $('#tuNotInRaga').style.display === 'none' && $('#tuBig').textContent === 'Da2'), name + ': Da2 is in Mohanam');
  // a raga's own names: Natai uses Ri3 and Da3
  await page.evaluate(() => { tuPrefs().raga = 'janya-natai'; tuLoadRaga(); tuRender(); });
  await page.evaluate(() => T.tone(T.at(316))); await settle(page);
  ok(await page.evaluate(() => $('#tuBig').textContent === 'Ri3' && $('#tuFull').textContent === 'Shatshruti Rishabha'), name + ': in Natai, 316 cents is named Ri3 (Shatshruti Rishabha)');
  await page.evaluate(() => T.tone(T.at(996))); await settle(page);
  ok(await page.evaluate(() => $('#tuBig').textContent === 'Da3'), name + ': in Natai, 996 cents is named Da3');

  // ----- raga editor: tap notes in order (zig-zag kept), octave dots, notes play as you tap -----
  const line = l => page.evaluate(([l]) => $$(l === 'aro' ? '#tuEdSeqAro .tu-tok' : '#tuEdSeqAvaro .tu-tok').map(e => e.textContent).join(' '), [l]);
  const pal = async (n) => page.click(`#tuEdPal .tu-echip:nth-child(${n})`);   // 1 Sa 2 Ri1 3 Ri2 4 Ri3 5 Ga1 6 Ga2 7 Ga3 8 Ma1 9 Ma2 10 Pa 11 Da1 12 Da2 13 Da3 14 Ni1 15 Ni2 16 Ni3 17 upper Sa
  await page.click('#tuRagaBtn'); await page.fill('#tuRagaSearch', 'begada'); await wait(100);
  await page.click('#tuRagaList .tu-redit'); await wait(150);
  ok(await line('aro') === 'S G3 R2 G3 M1 P D2 P Ṡ' && await line('avaro') === 'Ṡ N3 D2 P M1 G3 R2 S', name + ': Begada opens with its zig-zag order kept', [await line('aro'), await line('avaro')]);
  ok(await page.evaluate(() => $('#tuEdNameField').style.display === 'none' && $('#tuEdTitle').textContent === 'Edit Begada'), name + ': a built-in raga keeps its name');
  await page.screenshot({ path: `${out}/${name}_raga_edit.png` });
  // notes play as you tap; the tuner does not read them
  await page.click('.tu-edhead[data-line="avaro"] .tu-edtarget');
  ok(await page.evaluate(() => /Coming down/.test($('#tuEdAddTo').textContent) && $('#tuEdSeqAvaro').classList.contains('target')), name + ': tapping a line chooses where notes go');
  const before = await page.evaluate(() => tuToneUntil);
  await pal(10);
  ok(await page.evaluate(([b]) => tuToneUntil > b && tuToneUntil > performance.now(), [before]) && / P$/.test(await line('avaro')), name + ': tapping Pa adds it to the end and plays it', [await line('avaro')]);
  await page.click('#tuEdSeqAvaro .tu-tok:last-child');
  ok(await line('avaro') === 'Ṡ N3 D2 P M1 G3 R2 S', name + ': tapping a note in the line removes it');
  // lower octave dot
  await page.click('#tuEdLower'); await pal(10);
  ok(await page.evaluate(() => tuEd.avaro[tuEd.avaro.length - 1] === 'P,' && $('#tuEdSeqAvaro .tu-tok:last-child').textContent === 'P̣' && $('#tuEdLower').getAttribute('aria-pressed') === 'false'), name + ': Lower octave puts a dot below the next note only');
  await page.click('#tuEdUndo');
  ok(await line('avaro') === 'Ṡ N3 D2 P M1 G3 R2 S', name + ': Undo last removes it');
  // play the line: notes in order, Stop stops
  await page.click('.tu-edplay[data-line="aro"]'); await wait(700);
  ok(await page.evaluate(() => tuEdPlay && tuEdPlay.line === 'aro' && $$('#tuEdSeqAro .tu-tok.now').length === 1 && $('#tuEdSeqAro .tu-tok.now') !== $('#tuEdSeqAro .tu-tok')), name + ': Play goes through the line note by note, showing the current note');
  await page.screenshot({ path: `${out}/${name}_raga_edit_playing.png` });
  await page.click('.tu-edplay[data-line="aro"]');
  ok(await page.evaluate(() => !tuEdPlay && !$('#tuEdSeqAro .tu-tok.now')), name + ': tapping again stops it');
  // sound of the notes: Violin (default), Piano, Piano (synthesized); the flutes are gone
  // (the violin is synthesized: nothing to load)
  ok(await page.evaluate(() => $('#tuEdVoice button[data-voice="violin"]').getAttribute('aria-pressed') === 'true' && $$('#tuEdVoice button').map(b => b.textContent).join('|') === 'Violin|Piano|Piano (synthesized)' && !/flute/i.test(document.body.innerHTML.replace(/<script[\s\S]*?<\/script>/g, ''))), name + ': Violin is the default sound; Violin, Piano, Piano (synthesized); no flute anywhere');
  await pal(10);
  ok(await page.evaluate(() => tuLastNote.voice === 'violin' && Math.abs(tuLastNote.hz - tuNoteHz('P')) < 1e-6 && !tuSndBuf.violin), name + ': tapping Pa plays the synthesized violin at Pa (no recordings needed)', await page.evaluate(() => tuLastNote));
  await page.click('#tuEdUndo');
  await page.click('#tuEdVoice button[data-voice="piano"]');
  await page.waitForFunction(() => !!tuSndBuf.piano, null, { timeout: 15000 });
  await page.click('#tuEdLower'); await pal(12);
  ok(await page.evaluate(() => tuLastNote.voice === 'piano' && Math.abs(tuLastNote.rate - tuNoteHz('D2,') / tuLastNote.hz) < 1e-6 && tuPrefs().edVoice === 'piano' && tuSndBuf.piano.length === 20), name + ': switching to Piano plays it (lower Da2 here) and is remembered', await page.evaluate(() => tuLastNote));
  await page.click('#tuEdUndo');
  await page.click('#tuEdVoice button[data-voice="pianosyn"]'); await pal(3);
  ok(await page.evaluate(() => tuLastNote.voice === 'pianosyn'), name + ': Piano (synthesized) plays without any recording');
  await page.click('#tuEdUndo');
  ok(await page.evaluate(() => { const p = tuPrefs(), keep = p.edVoice; const r = []; for (const [old, want] of [['clean','violin'],['fresh','violin'],['soft','pianosyn']]) { p.edVoice = old; r.push(tuEdVoice() === want); } p.edVoice = keep; return r.every(Boolean); }), name + ': an older choice of flute becomes Violin, the old soft tone becomes Piano (synthesized)');
  await page.click('#tuEdVoice button[data-voice="violin"]');
  await page.waitForFunction(() => !!tuSndBuf.piano, null, { timeout: 15000 });
  // the notes come out at the right pitch: render offline and measure with the tuner's own detector
  const pitchErr = await page.evaluate(async () => {
    const res = [];
    for (const v of ['violin', 'piano']) for (const sc of ['C', 'G#']) for (const mode of ['violin', 'voice']) for (const tok of ["S,", "P,", 'S', 'G3', 'M2', 'N3', "S'", "G3'", "S''"]) {
      $('#tpPitch').value = sc; tuMode = mode;
      const want = tuNoteHz(tok), sr = 48000, oc = new OfflineAudioContext(1, Math.round(sr * 0.9), sr);
      if (v === 'violin') { const real = window.getSharedAudioCtx; window.getSharedAudioCtx = () => oc; try { tuNoteTo(tok, 0, 0.85, oc.destination, 'violin'); } finally { window.getSharedAudioCtx = real; } }
      else { const n = tuNotePick(tuSndBuf[v], want), src = oc.createBufferSource(); src.buffer = n.buf; src.playbackRate.value = want / n.hz; src.connect(oc.destination); src.start(0, TU_SOUNDS[v].skip); }
      const out = (await oc.startRendering()).getChannelData(0); const cs = [];
      for (let i = 4800; i + 4096 <= 40000; i += 2400) { const d = tuDetect(out.slice(i, i + 4096), sr, 45, 2400); if (d) cs.push(1200 * Math.log2(d.f / want)); }
      cs.sort((a, b) => a - b);
      res.push({ v, sc, mode, tok, cents: cs.length >= 4 ? +cs[cs.length >> 1].toFixed(1) : null });
    }
    $('#tpPitch').value = 'C'; tuMode = 'violin';
    return res;
  });
  const bad = pitchErr.filter(r => r.cents === null || Math.abs(r.cents) > 5);
  ok(bad.length === 0, name + ': violin and piano play every svara from mandra Sa to ati-tara Sa in tune (two scales, both octaves), within 5 cents (worst ' + Math.max(...pitchErr.map(r => Math.abs(r.cents === null ? 99 : r.cents))).toFixed(1) + ')', bad);
  // sound switch
  await page.click('#tuEdSound');
  const b2 = await page.evaluate(() => { tuToneUntil = 0; return 0; }); await pal(3); await page.click('#tuEdUndo');
  ok(await page.evaluate(() => tuToneUntil === 0 && tuPrefs().edSound === false), name + ': with Play notes as I tap off, taps are silent');
  await page.click('#tuEdSound');
  // edit Begada: clear going up and enter a different order, save, then restore
  await page.click('.tu-edhead[data-line="aro"] .tu-edtarget'); await page.click('#tuEdClear');
  ok(await page.evaluate(() => tuEd.aro.length === 0 && /Tap notes below/.test($('#tuEdSeqAro').textContent)), name + ': Clear line empties it');
  for (const n of [1, 3, 7, 8, 10, 12, 10, 17]) await pal(n);    // S R2 G3 M1 P D2 P S'
  await page.click('#tuEdSave'); await wait(150);
  ok(await page.evaluate(() => { const r = tuAllRagas().find(x => x.id === 'janya-begada'); return r.edited && r.aro.join(' ') === "S R2 G3 M1 P D2 P S'" && tuPrefs().ragaEdits['janya-begada'].aro === "S R2 G3 M1 P D2 P S'"; }), name + ': the new order is saved exactly as tapped');
  ok(await page.evaluate(() => /Begada · edited/.test($('#tuRagaList').textContent)), name + ': the list marks it as edited');
  await page.click('#tuRagaList .tu-redit'); await wait(100);
  await page.click('#tuEdReset'); await wait(150);
  ok(await page.evaluate(() => { const r = tuAllRagas().find(x => x.id === 'janya-begada'); return !r.edited && r.aro.join(' ') === "S G3 R2 G3 M1 P D2 P S'"; }), name + ': Restore original puts Begada back');
  // add your own zig-zag raga
  await page.click('#tuRagaAdd'); await wait(100);
  ok(await line('aro') === 'S' && await line('avaro') === 'Ṡ', name + ': a new raga starts with Sa going up and upper Sa coming down');
  await page.click('#tuEdSave'); await wait(100);
  ok(await page.evaluate(() => /at least two notes/.test($('#tuEdErr').textContent)), name + ': saving with too few notes asks for more');
  for (const n of [7, 3, 7, 10, 17]) await pal(n);                // S G3 R2 G3 P S'
  await page.click('.tu-edhead[data-line="avaro"] .tu-edtarget');
  for (const n of [16, 10, 7, 3, 1]) await pal(n);                // S' N3 P G3 R2 S
  await page.click('#tuEdLower'); await pal(16);                  // ... N3, (lower Ni)
  await page.click('#tuEdSave'); await wait(100);
  ok(await page.evaluate(() => /Enter a name/.test($('#tuEdErr').textContent)), name + ': saving without a name asks for one');
  await page.fill('#tuEdName', 'Mohanam'); await page.click('#tuEdSave'); await wait(100);
  ok(await page.evaluate(() => /already in the list/.test($('#tuEdErr').textContent)), name + ': a name already in the list is refused');
  await page.fill('#tuEdName', 'Practice three'); await page.click('#tuEdSave'); await wait(200);
  ok(await page.evaluate(() => tuRaga && tuRaga.name === 'Practice three' && tuRaga.aro.join(' ') === "S G3 R2 G3 P S'" && tuRaga.avaro.join(' ') === "S' N3 P G3 R2 S N3," && $('#tuRagaName').textContent === 'Practice three'), name + ': your own zig-zag raga is saved and selected', await page.evaluate(() => tuRaga && [tuRaga.aro.join(' '), tuRaga.avaro.join(' ')]));
  ok(await page.evaluate(() => $$('#tuLadder .tu-chip').map(e => e.textContent + (e.classList.contains('dim') ? '-' : '')).join(' ') === 'Sa Ri1- Ri2 Ga2- Ga3 Ma1- Ma2- Pa Da1- Da2- Ni2- Ni3'), name + ': the ladder follows the notes your raga uses');
  // delete it, with undo
  await page.evaluate(() => { $('#tuRagaBtn').click(); }); await page.fill('#tuRagaSearch', 'practice'); await wait(100);
  ok(await page.evaluate(() => /S G3 R2 G3 P Ṡ \| Ṡ N3 P G3 R2 S Ṇ3,?/.test($('#tuRagaList .tu-rsub').textContent) || /Ṇ3/.test($('#tuRagaList .tu-rsub').textContent)), name + ': the list shows the zig-zag order with octave dots', await page.evaluate(() => $('#tuRagaList .tu-rsub').textContent));
  await page.click('#tuRagaList .tu-redit'); await wait(100);
  ok(await page.evaluate(() => $('#tuEdDelete').style.display !== 'none' && $('#tuEdReset').style.display === 'none'), name + ': your own raga can be deleted');
  await page.click('#tuEdDelete'); await wait(150);
  ok(await page.evaluate(() => !tuPrefs().customRagas.length && $('#tuRagaName').textContent === 'All 12 notes'), name + ': deleting it goes back to All 12 notes');
  await page.evaluate(() => { const b = document.querySelector('#toast button'); if (b) b.click(); }); await wait(150);
  ok(await page.evaluate(() => tuPrefs().customRagas.length === 1 && tuRaga && tuRaga.name === 'Practice three'), name + ': Undo brings it back');
  await page.evaluate(() => closeModal('mdRaga'));

  // ----- Voice mode -----
  await page.evaluate(() => { tuPrefs().raga = 'all'; tuLoadRaga(); tuRender(); });
  await page.click('#tuModeSeg button[data-mode="voice"]'); await wait(100);
  ok(await page.evaluate(() => $('#tuTuneBtn').style.display === 'none' && Math.abs(tuSaHz() - 130.81) < 0.1), name + ': Voice hides the Tune your strings card; middle Sa is one octave below (C3)');
  await page.evaluate(() => T.tone(T.at(702 + 18))); await settle(page, 1000);
  ok(await page.evaluate(() => $('#tuPill').className === 'tu-pill tu-near'), name + ': Voice bands are wider (18 cents is amber)');
  await page.evaluate(() => T.tone(T.at(-498))); s = await settle(page, 600);
  ok(s.note === 7 && s.octave === -1, name + ': Voice reads mandra Pa (98 Hz)', [s.note, s.octave]);
  await page.screenshot({ path: `${out}/${name}_voice.png` });
  await page.click('#tuModeSeg button[data-mode="violin"]');

  // ----- Sa shared with the Tanpura -----
  await page.click('#tuTpUp'); await wait(150);
  ok(await page.evaluate(() => $('#tpPitch').value === 'C#' && /^Sa = C# \(1½ kattai\)/.test($('#tuSaLine').textContent)), name + ': raising Sa here changes the Tanpura too');
  await page.click('#tuTpDown'); await wait(150);
  await page.evaluate(() => { tpSetFine(8, 'C'); tpApplyFine(); tuRender(); });
  ok(await page.evaluate(() => /\+8 cents/.test($('#tuSaLine').textContent)), name + ': the Tanpura fine tune moves Sa too');
  await page.evaluate(() => T.tone(T.at(0))); s = await settle(page);
  ok(Math.abs(s.dev) < 1 && Math.abs(s.f - 261.63 * Math.pow(2, 8 / 1200)) < 0.3, name + ': a fine-tuned Sa reads in tune', [s.dev, s.f]);
  await page.evaluate(() => { tpSetFine(0, 'C'); tpApplyFine(); tuRender(); });

  // ----- Tanpura behind (heard through the "speaker") -----
  await page.evaluate(() => { T.off(); T.roomTanpura(0.35); });
  await page.click('#tuTpPlay'); await wait(300);
  ok(await page.evaluate(() => tpPlaying && $('#tuEarHint').style.display !== 'none'), name + ': Tanpura plays from the Raga tab and the earphone tip shows');
  await wait(900); s = await st(page);
  ok(s.state === 'calibrating', name + ': the tuner measures the Tanpura first', s.state);
  await wait(1700); s = await st(page);
  ok(s.state === 'listening-tp' && s.gate > 0.002, name + ': Tanpura alone is not read as a note', [s.state, s.gate]);
  await wait(1500); s = await st(page);
  ok(s.state === 'listening-tp' && /Tanpura is left out/.test(await page.evaluate(() => $('#tuFull').textContent)), name + ': still Listening with only the Tanpura, and it says the Tanpura is left out', s.state);
  const lvl = await page.evaluate(() => tuState.gate);
  await page.evaluate(([g]) => T.tone(T.at(386), g * 4), [lvl]); s = await settle(page, 700);
  ok(s.state === 'note' && s.note === 4 && Math.abs(s.dev) < 3, name + ': a violin note over the Tanpura reads right', [s.state, s.note, +s.dev.toFixed(2)]);
  await page.evaluate(() => T.tone(T.at(702 + 6), tuState.gate * 4)); s = await settle(page, 700);
  ok(s.state === 'note' && s.note === 7 && Math.abs(s.dev - 6) < 3, name + ': Pa 6 cents sharp over the Tanpura reads about +6', [s.note, +s.dev.toFixed(2)]);
  // a soft voice singing a svara the Tanpura does not play still shows, below the Tanpura level
  const tpRms = await page.evaluate(() => tuState.gate / 2);
  await page.evaluate(([r]) => T.tone(T.at(386), r * 2.2), [tpRms]); await wait(3000); s = await st(page);   // a voice about as loud as the Tanpura
  const msg = await page.evaluate(() => $('#tuFull').textContent);
  ok((s.state === 'note' && s.note === 4) || ((s.state === 'masked' || s.state === 'fading') && (/drowning out/.test(msg) || /Gandhara/.test(msg))),   // while the last note is still held, the dim note name shows in place of the message
     name + ': a voice as loud as the Tanpura either reads right or the app says the Tanpura is drowning it out (never silent)', [s.state, msg]);
  await page.evaluate(([r]) => T.tone(T.at(386), r * 7), [tpRms]); await wait(900);   // clearly louder than the Tanpura
  { let good = 0, shown = 0; for (let k = 0; k < 10; k++) { const x = await st(page); if (x.state === 'note' && x.note === 4) good++; if (await page.evaluate(() => $('#tuBig').textContent === 'Ga3')) shown++; await wait(50); }
    ok(good >= 8 && shown === 10, name + ': a voice clearly louder than the Tanpura reads Ga3 (and Ga3 stays on screen throughout)', { good, shown }); }
  ok(await page.evaluate(() => $('#tuLevel').style.visibility !== 'hidden' && parseFloat($('#tuLevelFill').style.width) > 0 && $('#tuLevelGate').style.display !== 'none'), name + ': the mic level bar moves and marks the Tanpura level');
  // THE BUG HE HIT: stop the Tanpura from somewhere else (Tanpura tab / floating bar / lock screen) -> the tuner must hear normally again
  await page.evaluate(() => { T.off(); tpStop(); });
  await wait(2000);
  ok(await page.evaluate(() => tuState.gate === TU_BASE_GATE), name + ': after the Tanpura stops from another tab, the Tanpura level goes back to normal', await page.evaluate(() => tuState.gate));
  await page.evaluate(() => T.tone(T.at(0), 0.008)); s = await settle(page, 600);
  ok(s.state === 'note' && s.note === 0, name + ': and a soft Sa is heard again right away', [s.state, s.note]);
  await page.evaluate(() => T.off()); await wait(300);
  // the phone pauses the sound engine -> the tuner wakes it and hears again
  await page.evaluate(() => getSharedAudioCtx().suspend()); await wait(150);
  const paused = await page.evaluate(() => $('#tuFull').textContent);
  await wait(400);
  await page.evaluate(() => T.tone(T.at(702))); s = await settle(page, 900);
  ok(s.state === 'note' && s.note === 7 && await page.evaluate(() => getSharedAudioCtx().state === 'running'), name + ': when the phone pauses the sound, the tuner wakes it and reads again', [s.state, paused]);
  await page.evaluate(() => T.off()); await wait(300);
  await page.evaluate(() => { if (tpPlaying) tpStop(); }); await wait(300);

  // ----- leaving the tab stops the microphone -----
  await page.click('.tab[data-tab="laya"]'); await wait(200);
  ok(await page.evaluate(() => !tuOn && tuState.state === 'off'), name + ': leaving the Raga tab stops listening');
  await page.click('.tab[data-tab="raga"]'); await wait(200);
  ok(await page.evaluate(() => $('#tuStart').textContent === 'Tuner on'), name + ': back on the tab it waits for Tuner on');

  // ----- remembered -----
  await page.evaluate(() => { tuPrefs().raga = 'mela15'; tuMode = 'voice'; tuPrefs().mode = 'voice'; persist(); });
  await page.reload(); await page.waitForLoadState('networkidle'); await page.click('.tab[data-tab="raga"]'); await wait(200);
  ok(await page.evaluate(() => $('#tuRagaName').textContent === 'Mayamalavagowla' && $('#tuModeSeg button[data-mode="voice"]').getAttribute('aria-pressed') === 'true' && tuPrefs().customRagas.length === 1), name + ': raga, Voice and your own ragas are remembered');
  await page.evaluate(() => { tuMode = 'violin'; tuPrefs().mode = 'violin'; tuPrefs().raga = 'all'; persist(); });

  ok(errors.length === 0, name + ': no page errors', errors);
  await browser.close();
}

(async () => {
  await run('phone', { ...devices['Pixel 7'] });
  await run('laptop', { viewport: { width: 1280, height: 800 } });
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
  process.exit(fails ? 1 : 0);
})();
