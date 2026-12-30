// Checks that the build id is the same in index.html (comment and BUILD) and sw.js (shell name), and that WHATSNEW starts with it.
// Run: node tools/check-build.js
const fs = require('fs'), root = __dirname + '/..';
const h = fs.readFileSync(root + '/index.html', 'utf8'), w = fs.readFileSync(root + '/sw.js', 'utf8');
const a = (h.match(/<!-- Build: ([^ ]+) -->/) || [])[1], b = (h.match(/const BUILD = '([^']+)'/) || [])[1], c = (w.match(/SHELL_NAME = 'srl-shell-([^']+)'/) || [])[1], d = (h.match(/const WHATSNEW = \[\s*\{id:'([^']+)'/) || [])[1];
console.log({ comment: a, BUILD: b, sw: c, whatsNewTop: d });
if (!a || a !== b || a !== c || a !== d) { console.log('MISMATCH: the build id must be the same in all four places'); process.exit(1); }
console.log('OK: build ' + a);
