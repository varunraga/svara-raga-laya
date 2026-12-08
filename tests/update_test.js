// Checks that a new release shows on the next open, even though the server lets
// browsers keep files for 10 minutes (like GitHub Pages).
// Run: python3 tests/srv_pages.py &  then  node tests/update_test.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const file = path.join(__dirname, '..', 'index.html');
const URL = 'http://localhost:8766/index.html';
(async () => {
  const original = fs.readFileSync(file, 'utf8');
  let pass = false;
  const browser = await chromium.launch();
  try {
    const page = await (await browser.newContext()).newPage();
    await page.goto(URL);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); // now controlled by the service worker
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    const before = await page.evaluate(() => BUILD);
    await page.waitForTimeout(1500); // server dates files to the second
    fs.writeFileSync(file, original.replace(/const BUILD = '[^']+'/, "const BUILD = 'NEW-RELEASE'"));
    // Open the app fresh (like tapping its icon), not a reload, which always rechecks.
    await page.goto('about:blank');
    await page.goto(URL);
    const after = await page.evaluate(() => BUILD);
    pass = after === 'NEW-RELEASE';
    console.log((pass ? 'PASS' : 'FAIL') + ` new release shows on next open (${before} -> ${after})`);
    await page.context().setOffline(true);
    await page.reload();
    console.log('PASS still opens offline after update: ' + await page.evaluate(() => BUILD));
  } finally {
    fs.writeFileSync(file, original);
    await browser.close();
  }
  process.exit(pass ? 0 : 1);
})();
