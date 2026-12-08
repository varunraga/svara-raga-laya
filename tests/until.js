// Poll an async check in the page until it returns true. Playwright's waitForFunction does not
// await an async check (a Promise counts as "true" at once), so async waits go through this.
module.exports = async function until(pg, fn, ms = 60000, arg) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try { if (await pg.evaluate(fn, arg)) return true; } catch (e) {}
    await new Promise(r => setTimeout(r, 300));
  }
  throw new Error('timed out waiting for: ' + fn.toString().slice(0, 140));
};
