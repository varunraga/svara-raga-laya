// Checks that the build id is the same in index.html (comment and BUILD) and sw.js (shell name), and that WHATSNEW starts with it.
// Run: node tools/check-build.js
const fs = require('fs'), root = __dirname + '/..';
const h = fs.readFileSync(root + '/index.html', 'utf8'), w = fs.readFileSync(root + '/sw.js', 'utf8');
const a = (h.match(/<!-- Build: ([^ ]+) -->/) || [])[1], b = (h.match(/const BUILD = '([^']+)'/) || [])[1], c = (w.match(/SHELL_NAME = 'srl-shell-([^']+)'/) || [])[1], d = (h.match(/const WHATSNEW = \[\s*\{id:'([^']+)'/) || [])[1];
console.log({ comment: a, BUILD: b, sw: c, whatsNewTop: d });
if (!a || a !== b || a !== c || a !== d) { console.log('MISMATCH: the build id must be the same in all four places'); process.exit(1); }
console.log('OK: build ' + a);

// Media version: a phone keeps each recording and picture by file name. If a media file changes under the same name,
// MEDIA_NAME in sw.js must be bumped, or phones keep playing the old file. tools/media-manifest.json records a hash of
// every media file and the MEDIA_NAME it was recorded under.
//   node tools/check-build.js                 checks
//   node tools/check-build.js --accept-media  records the current files (run it after bumping MEDIA_NAME, or after adding new files)
const crypto = require('crypto'), mf = root + '/tools/media-manifest.json';
const mediaName = (w.match(/MEDIA_NAME = '([^']+)'/) || [])[1];
const mediaList = JSON.parse('[' + (w.match(/const MEDIA = \[([\s\S]*?)\];/) || [, ''])[1].replace(/,\s*$/, '') + ']');
const hashes = {}; for (const f of mediaList) { try { hashes[f] = crypto.createHash('sha1').update(fs.readFileSync(root + '/' + f)).digest('hex'); } catch (e) { console.log('MISSING media file listed in sw.js: ' + f); process.exit(1); } }
if (process.argv.includes('--accept-media')) { fs.writeFileSync(mf, JSON.stringify({ mediaName, files: hashes }, null, 1) + '\n'); console.log('Recorded ' + mediaList.length + ' media files under ' + mediaName); process.exit(0); }
if (!fs.existsSync(mf)) { console.log('No media manifest yet. Run: node tools/check-build.js --accept-media'); process.exit(1); }
const m = JSON.parse(fs.readFileSync(mf, 'utf8')), changed = Object.keys(hashes).filter(f => m.files[f] && m.files[f] !== hashes[f]), added = Object.keys(hashes).filter(f => !m.files[f]);
if (changed.length && m.mediaName === mediaName) { console.log('MEDIA CHANGED under the same name (' + mediaName + '): ' + changed.slice(0, 8).join(', ') + (changed.length > 8 ? ' ...' : '') + '\nBump MEDIA_NAME in sw.js, then run: node tools/check-build.js --accept-media'); process.exit(1); }
if (m.mediaName !== mediaName || added.length || changed.length) console.log('Note: media list differs from the manifest (' + added.length + ' new, ' + changed.length + ' changed). Run: node tools/check-build.js --accept-media');
console.log('OK: media ' + mediaName + ', ' + mediaList.length + ' files');
