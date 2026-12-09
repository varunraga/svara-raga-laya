# Builds tests/audio/fake_mic.wav for tests/tuner_mic_test.js: a violin-like sound the browser plays
# as if it came from the microphone. Sa = C4 (261.63 Hz), the app's default scale.
#  0.0-1.5 s  room noise only
#  1.5-4.0 s  Pa string 18 cents flat (392.4 Hz x 2^(-18/1200)), slight bow noise
#  4.0-6.5 s  tara Ga3 (Antara Gandhara, 1586 cents above Sa) in tune, gentle vibrato
#  6.5-8.0 s  room noise only
import numpy as np, wave, sys
sr = 48000; n = int(sr*8.0); t = np.arange(n)/sr
rng = np.random.default_rng(7)
x = rng.normal(0, 0.0012, n)                       # room noise
def note(t0, t1, f, vib=0.0):
    m = (t >= t0) & (t < t1); tt = t[m] - t0
    ph = 2*np.pi*f*tt + (vib*f/5.5)*np.sin(2*np.pi*5.5*tt)   # vib: depth as a fraction of f
    sig = sum(a*np.sin(h*ph) for h, a in enumerate([1, .6, .45, .3, .2, .12, .08], start=1))
    env = np.minimum(1, tt/0.08) * np.minimum(1, (t1-t0-tt)/0.1)
    x[m] += 0.12*env*sig + rng.normal(0, 0.003, m.sum())*env   # bow noise
sa = 261.63
note(1.5, 4.0, sa*2**((702-18)/1200))
note(4.0, 6.5, sa*2**(1586/1200), vib=0.0015)
y = np.clip(x, -1, 1); pcm = (y*32767).astype('<i2')
with wave.open(sys.argv[1] if len(sys.argv) > 1 else 'tests/audio/fake_mic.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(pcm.tobytes())
