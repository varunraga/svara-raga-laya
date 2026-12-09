# Svara Raga Laya

A practice companion for Carnatic music students: tanpura (Svara), tuner and swara practice (Raga), and tala (Laya).
It needs no login and no internet after the first visit. Everything stays on your device.

Open it at **https://varunraga.github.io/svara-raga-laya/** and use "Add to Home screen" or "Install" to keep it as an app.

## Files

| Path | What it is |
|---|---|
| `index.html` | The whole app: one file, no outside libraries. The first line holds the build marker. |
| `sw.js` | Service worker. Two stores: `srl-shell-<build>` for the app page (renewed each release: bump `SHELL_NAME`) and `srl-media-v1` for recordings, pictures and icons (kept across releases; bump `MEDIA_NAME` only if a media file is replaced under the same name). It never touches other apps' stores on varunraga.github.io, and re-saves anything missing each time the app opens online. |
| `manifest.webmanifest` | Install details: name, icons and colours. |
| `audio/` | Studio tanpura loops, named `<Scale>_<pa or ma>.<ext>` with `#` written as `sharp` (for example `Csharp_pa.m4a`). `audio/manifest.json` lists them. Also the two Manjira tick sounds for the Tala, and two flute notes (`flute-clean-c5.m4a`, `flute-fresh-c5.m4a`, both recorded C5 at 523.2 Hz) that the raga editor shifts to play each svara. |
| `img/` | Tab banners, round logo, and the hand pictures for the Tala hand view. |
| `icons/` | App icon in the sizes needed. |
| `tools/precompute_loops.js` | Works out each studio loop's seamless join once and saves it in `audio/manifest.json`. Run it after adding or replacing a recording. |
| `tests/` | Playwright checks. Start `tests/srv.sh`, then run `node tests/phase1_test.js`, `tanpura_test.js`, `tala_app_test.js`, `tala_presets_plan_test.js` and `tala_builder_test.js`, `batch1_test.js`, plus `offline_store_test.js` which starts its own server (the two Tala presets/builder tests are adapted from RAGA Music Classes). |

Saved settings and patterns are also mirrored to a second store (`srl-data-v1`) and restored automatically if the main copy is lost; the app asks the browser to keep its storage. Tala patterns can be shared as links (`#tala=…`), which open in the app and offer to add the pattern.

Studio recordings © Varun. Not for reuse without permission.

Storage keys all start with `srl_` so they never clash with other apps served from `varunraga.github.io`.
