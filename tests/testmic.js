// A test "microphone" inside the page: violin-like oscillators fed into the tuner's real listening path.
// Shared by the practice tests. (tests/tuner_test.js keeps its own copy.)
const SETUP = () => {
  const ctx = getSharedAudioCtx();
  const dest = ctx.createMediaStreamDestination();
  const bus = ctx.createGain(); bus.gain.value = 1; bus.connect(dest);
  const harm = [1, 0.55, 0.4, 0.25, 0.15, 0.1];
  const oscs = harm.map((a, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); g.gain.value = 0; o.connect(g); g.connect(bus); o.start(); return { o, g, a, h: i + 1 }; });
  window.T = {
    ctx, dest, bus,
    tone(f, amp = 0.25) { const t = ctx.currentTime; oscs.forEach(x => { x.o.frequency.cancelScheduledValues(t); x.o.frequency.setValueAtTime(f * x.h, t); x.g.gain.setTargetAtTime(amp * x.a / 2, t, 0.005); }); },
    glide(f0, f1, sec, amp = 0.25) { const t = ctx.currentTime; oscs.forEach(x => { x.o.frequency.cancelScheduledValues(t); x.o.frequency.setValueAtTime(f0 * x.h, t); x.o.frequency.exponentialRampToValueAtTime(f1 * x.h, t + sec); x.g.gain.setTargetAtTime(amp * x.a / 2, t, 0.005); }); },
    vibrato(f, depth, rate, amp = 0.25) { this.tone(f, amp); if (!this.lfo) { this.lfo = ctx.createOscillator(); this.lfoG = ctx.createGain(); this.lfo.connect(this.lfoG); oscs.forEach(x => this.lfoG.connect(x.o.detune)); this.lfo.start(); } this.lfo.frequency.value = rate; this.lfoG.gain.value = depth; },
    off() { const t = ctx.currentTime; oscs.forEach(x => x.g.gain.setTargetAtTime(0, t, 0.005)); },
    sa() { return tuSaHz(); },
    at(cents) { return tuSaHz() * Math.pow(2, cents / 1200); },
    roomTanpura(level) { tpEnsureGraph(); const g = ctx.createGain(); g.gain.value = level; tpSynthBus.connect(g); tpStudioBus.connect(g); g.connect(bus); window.T.room = g; }
  };
  tuStart(dest.stream);
};
module.exports = SETUP;
