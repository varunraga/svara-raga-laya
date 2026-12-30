// The Ready card ("Start") holds a Sadhana round, ear round or the Tuner until it is pressed. Older tests that begin a round
// straight away use this init script to press it for them; tests/ready_test.js checks the card itself without it.
module.exports = () => { setInterval(() => { for (const id of ['prRdyGo', 'tuReadyGo']) { const b = document.getElementById(id); if (b && b.getClientRects().length) b.click(); } }, 60); };
