// Back up and restore (Settings): the file holds every saved choice, restore replaces what is on the phone, bad files are refused.
// Run: NODE_PATH=$(npm root -g) node tests/backup_test.js <port>
const { chromium } = require('playwright'); const fs = require('fs');
const port = process.argv[2] || '8765'; let bad = 0; const ok = (c, n, x) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x))); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, acceptDownloads: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { if (!localStorage.getItem('srl_tour_seen')) { localStorage.setItem('srl_tour_seen', '1'); localStorage.setItem('srl_offline_told', '1'); localStorage.setItem('srl_whats_seen', 'x'); } });
  await p.goto('http://localhost:' + port + '/index.html'); await p.waitForTimeout(800);
  const openSet = async () => { await p.evaluate(() => { const g = document.querySelector('[aria-label="Settings"]'); g.click(); }); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('#bkCard').scrollIntoView()); };
  await p.evaluate(() => { S.meta = S.meta || {}; S.meta.bkTest = 'before'; persist(); localStorage.setItem('srl_tala_accent', '1'); localStorage.setItem('srl_debug', '1'); localStorage.setItem('srl_offline_told', '1'); });
  await openSet();
  ok(await p.isVisible('#bkExport') && await p.isVisible('#bkImport'), 'Both buttons are in Settings');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#bkExport')]);
  const path = '/tmp/srl-backup-test.json'; await dl.saveAs(path); const j = JSON.parse(fs.readFileSync(path, 'utf8'));
  ok(/^Svara-Raga-Laya-backup-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename()), 'The file has a clear name', dl.suggestedFilename());
  ok(j.app === 'svara-raga-laya' && JSON.parse(j.data.srl_state).meta.bkTest === 'before' && j.data.srl_tala_accent === '1', 'The file holds the saved settings and the tala accent');
  ok(!('srl_debug' in j.data) && !('srl_offline_told' in j.data), 'Debug and install notes are left out');
  // change things, then restore
  await p.evaluate(() => { S.meta.bkTest = 'after'; persist(); localStorage.setItem('srl_tala_accent', '0'); localStorage.setItem('srl_junk', '1'); });
  await p.setInputFiles('#bkFile', path); await p.waitForTimeout(300);
  ok(await p.isVisible('#bkAsk') && /Restoring replaces/.test(await p.textContent('#bkMsg')), 'Choosing a file asks before replacing');
  ok(await p.evaluate(() => S.meta.bkTest) === 'after', 'Nothing changed yet');
  await p.click('#bkNo'); ok(await p.isHidden('#bkAsk'), 'Cancel closes the question');
  await p.evaluate(() => { document.querySelector('#bkFile').value = ''; }); await p.setInputFiles('#bkFile', path); await p.waitForTimeout(200);
  await Promise.all([p.waitForEvent('load'), p.click('#bkYes')]); await p.waitForTimeout(800);
  const after = await p.evaluate(() => ({ t: S.meta.bkTest, a: localStorage.getItem('srl_tala_accent'), junk: localStorage.getItem('srl_junk'), dbg: localStorage.getItem('srl_debug') }));
  ok(after.t === 'before' && after.a === '1' && after.junk === null, 'Restore brings back the saved state and removes what was added later', after);
  ok(after.dbg === '1', 'Debug switch is not touched');
  // bad files
  await openSet();
  for (const [name, text, re] of [['not json', 'hello', /not a backup/], ['other app', JSON.stringify({ app: 'x', data: {} }), /not a backup/], ['foreign key', JSON.stringify({ app: 'svara-raga-laya', data: { evil: '1' } }), /not recognise/], ['damaged state', JSON.stringify({ app: 'svara-raga-laya', data: { srl_state: '{oops' } }), /damaged/], ['empty', JSON.stringify({ app: 'svara-raga-laya', data: {} }), /empty/]]) {
    fs.writeFileSync('/tmp/srl-bad.json', text); await p.evaluate(() => { document.querySelector('#bkFile').value = ''; }); await p.setInputFiles('#bkFile', '/tmp/srl-bad.json'); await p.waitForTimeout(250);
    ok(re.test(await p.textContent('#bkMsg')) && await p.isHidden('#bkAsk'), 'Refused: ' + name, await p.textContent('#bkMsg'));
  }
  ok(await p.evaluate(() => S.meta.bkTest) === 'before', 'A refused file changes nothing');
  ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 360, 'No sideways scroll');
  ok(errs.length === 0, 'No page errors', errs);
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(bad ? 1 : 0);
})();
