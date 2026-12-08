# Svara Raga Laya

A practice companion for Carnatic music students: tanpura (Svara), tuner and swara practice (Raga), and tala (Laya).
It needs no login and no internet after the first visit. Everything stays on your device.

Open it at **https://varunraga.github.io/svara-raga-laya/** and use "Add to Home screen" or "Install" to keep it as an app.

## Files

| Path | What it is |
|---|---|
| `index.html` | The whole app: one file, no outside libraries. The first line holds the build marker. |
| `sw.js` | Service worker. It saves the app, images and all studio tanpura loops for offline use. Bump `CACHE_NAME` on every release. |
| `manifest.webmanifest` | Install details: name, icons and colours. |
| `audio/` | Studio tanpura loops, named `<Scale>_<pa or ma>.<ext>` with `#` written as `sharp` (for example `Csharp_pa.m4a`). `audio/manifest.json` lists them. |
| `img/` | Banner. |
| `icons/` | App icon in the sizes needed. |
| `tools/precompute_loops.js` | Works out each studio loop's seamless join once and saves it in `audio/manifest.json`. Run it after adding or replacing a recording. |
| `tests/` | Playwright checks. Start `tests/srv.sh`, then run `node tests/phase1_test.js` and `node tests/tanpura_test.js`. |

Storage keys all start with `srl_` so they never clash with other apps served from `varunraga.github.io`.
