// The Ready card dims the screen and blocks taps behind it (tests/ready_test.js checks that). Older tests that click the screen behind
// the card use this init script to let those clicks through, as before.
module.exports = () => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.tu-ready::before,.pr-ready::before{pointer-events:none!important}'; document.head.appendChild(st); }); };
