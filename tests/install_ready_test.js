// Install hint (iPhone), Install button (Android) and the "Ready offline" bar. Run: python3 -m http.server 8765 &  then  node tests/install_ready_test.js 8765
const { chromium, devices } = require('playwright');
const port = process.argv[2] || '8765', URL = 'http://localhost:' + port + '/index.html', out = '/tmp/srl_install'; require('fs').mkdirSync(out, { recursive: true });
let bad = 0; const ok = (v, m, x) => { if (!v) { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } else console.log('PASS', m); };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
async function open(b, kind, init) {
  const base = kind === 'ios' ? { ...devices['Pixel 7'], userAgent: IPHONE_UA } : { ...devices['Pixel 7'] };
  const c = await b.newContext(base); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  if (init) await p.addInitScript(init);
  await p.addInitScript(() => { try { localStorage.setItem('srl_tour_seen', '1'); } catch (e) {} });
  await p.goto(URL); return { c, p, errs };
}
const barText = p => p.evaluate(() => { const b = document.getElementById('netBar'); return b.classList.contains('show') ? b.textContent : ''; });
const waitReady = p => p.waitForFunction(() => offReady && offReady(), null, { timeout: 90000 });
(async () => {
  const b = await chromium.launch();
  // ---- Android
  let { c, p, errs } = await open(b, 'android');
  await waitReady(p); await p.waitForTimeout(2000);
  let t = await barText(p);
  ok(/Ready offline\. The app now works without internet\./.test(t), 'Android: the Ready offline bar shows once the app is saved', t);
  await p.screenshot({ path: out + '/a1-ready.png' });
  ok(await p.evaluate(() => { const r = document.getElementById('nbNo').getBoundingClientRect(); return r.height >= 44 && r.width >= 44; }), 'the OK button is 44 px or more');
  await p.click('#nbNo'); await p.waitForTimeout(400);
  ok(await barText(p) === '', 'OK hides it');
  await p.reload(); await waitReady(p); await p.waitForTimeout(2500);
  ok(await barText(p) === '', 'it does not come back on the next visit', await barText(p));
  // install prompt arrives
  await p.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = () => { window.__prompted = 1; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); });
  await p.waitForTimeout(2000);
  t = await barText(p);
  ok(/Install this app on your phone/.test(t) && await p.isVisible('#nbGo'), 'Android: the install bar offers an Install button', t);
  await p.screenshot({ path: out + '/a2-install.png' });
  await p.click('#btnSettings'); await p.waitForTimeout(500);
  ok(await p.isVisible('#btnInstall') && /Install the app/.test(await p.textContent('#btnInstall')), 'Settings has an Install the app button');
  ok(await p.evaluate(() => { const r = document.getElementById('btnInstall').getBoundingClientRect(); return r.height >= 44; }), 'Settings install button is 44 px or more');
  ok(await p.textContent('#appOfflineStatus') === 'Ready offline', 'Settings: the app shows Ready offline', await p.textContent('#appOfflineStatus'));
  await p.evaluate(() => { const m = document.querySelector('#mdSettings .modal'); m.scrollTop = 560; }); await p.waitForTimeout(300);
  await p.screenshot({ path: out + '/a3-settings.png' });
  ok(await barText(p) === '', 'no bar over an open Settings window', await barText(p));
  await p.click('#btnInstall'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => window.__prompted === 1), 'tapping Install opens the phone install prompt');
  ok(!(await p.isVisible('#btnInstall')), 'the button is gone after the prompt');
  await p.evaluate(() => window.dispatchEvent(new Event('appinstalled'))); await p.waitForTimeout(300);
  ok(errs.length === 0, 'Android: no page errors', errs);
  await c.close();
  // Android without a prompt yet (menu help), "Not now" is remembered
  ({ c, p, errs } = await open(b, 'android'));
  await waitReady(p); await p.evaluate(() => localStorage.setItem('srl_offline_told', '1'));
  await p.click('#btnSettings'); await p.waitForTimeout(500);
  ok(/three dots/.test(await p.textContent('#instTxt')) && !(await p.isVisible('#btnInstall')), 'Android without a prompt: Settings explains the Chrome menu');
  await c.close();
  // ---- iPhone (Safari tab)
  ({ c, p, errs } = await open(b, 'ios'));
  await waitReady(p); await p.waitForTimeout(2000);
  t = await barText(p);
  ok(/Ready offline\. To keep it saved, add it to your Home Screen\./.test(t), 'iPhone: the Ready offline bar points to the Home Screen', t);
  await p.screenshot({ path: out + '/i1-ready.png' });
  await p.click('#nbNo'); await p.waitForTimeout(2200);
  t = await barText(p);
  ok(/Add this app to your Home Screen/.test(t) && !(await p.isVisible('#nbGo')), 'iPhone: then the install hint shows, with no Install button', t);
  await p.screenshot({ path: out + '/i2-hint.png' });
  await p.click('#nbNo'); await p.waitForTimeout(2200);
  ok(await barText(p) === '', 'Not now hides it');
  await p.reload(); await waitReady(p); await p.waitForTimeout(2500);
  ok(await barText(p) === '', 'and it stays hidden on the next visit', await barText(p));
  await p.click('#btnSettings'); await p.waitForTimeout(500);
  ok(/in Safari: open the menu beside the address bar, tap Share, then Add to Home Screen/.test(await p.textContent('#instTxt')), 'iPhone: Settings has the steps');
  await p.evaluate(() => { const m = document.querySelector('#mdSettings .modal'); m.scrollTop = 560; }); await p.waitForTimeout(300);
  await p.screenshot({ path: out + '/i3-settings.png' });
  ok(errs.length === 0, 'iPhone: no page errors', errs);
  await c.close();
  // ---- installed app: no hint, no install bar
  ({ c, p, errs } = await open(b, 'ios', () => { Object.defineProperty(navigator, 'standalone', { get: () => true }); }));
  await waitReady(p); await p.waitForTimeout(2200);
  t = await barText(p);
  ok(/Ready offline\. The app now works without internet\./.test(t), 'installed app: plain Ready offline message', t);
  await p.click('#nbNo'); await p.waitForTimeout(2200);
  ok(await barText(p) === '', 'installed app: no install suggestion afterwards', await barText(p));
  await p.click('#btnSettings'); await p.waitForTimeout(500);
  ok(/Installed\./.test(await p.textContent('#instTxt')), 'installed app: Settings says Installed');
  await c.close();
  // ---- the tour holds the bar back
  ({ c, p, errs } = await open(b, 'android'));
  await waitReady(p); await p.evaluate(() => { localStorage.removeItem('srl_offline_told'); tourOpen(); }); await p.waitForTimeout(2200);
  ok(await barText(p) === '', 'the bar waits while the welcome tour is open', await barText(p));
  await p.evaluate(() => document.getElementById('tour').classList.remove('show')); await p.waitForTimeout(3600);
  ok(/Ready offline/.test(await barText(p)), 'and shows once the tour is closed');
  await c.close();
  await b.close(); console.log(bad ? 'FAILED ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
