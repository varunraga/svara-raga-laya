# Run: python3 tests/make_voices.py   (writes tests/audio/voice/*.wav and cases.json; used by tests/voice_test.js)
# Realistic sung-voice test signals: glottal pulses with jitter/shimmer, vowel formants, breath noise,
# vibrato, room echo and a phone-mic response (low cut ~150 Hz, high cut ~7 kHz). Writes one WAV per case.
import numpy as np, wave, sys, json
from scipy.signal import lfilter, butter, sosfilt
sr = 48000
import os
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'audio', 'voice'); os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(1)
VOWELS = {'aa':[(730,90),(1090,110),(2440,170)], 'ee':[(270,60),(2290,100),(3010,150)], 'oo':[(300,70),(870,90),(2240,150)]}
def formant(x, f, bw):
    r = np.exp(-np.pi*bw/sr); th = 2*np.pi*f/sr
    return lfilter([1-r], [1, -2*r*np.cos(th), r*r], x)
def voice(f0, vowel, dur=3.0, breath=0.08, vib_c=25, jitter=0.006, shimmer=0.08, level=0.05):
    n = int(sr*dur); t = np.arange(n)/sr
    cents = vib_c*np.sin(2*np.pi*5.5*t) * np.minimum(1, t/0.8)           # vibrato fades in
    f = f0*2**(cents/1200)
    # glottal pulse train with jitter (period-to-period) and shimmer
    src = np.zeros(n); ph = 0.0; amp = 1.0
    i = 0
    while i < n:
        per = sr/f[int(i)] * (1 + jitter*rng.standard_normal())
        amp = 1 + shimmer*rng.standard_normal()
        k = int(i); L = int(per)
        if k+L >= n: break
        tt = np.arange(L)/L
        pulse = np.where(tt < 0.6, np.sin(np.pi*tt/0.6)**2, 0)               # Rosenberg-like open phase
        src[k:k+L] += amp*np.gradient(pulse)
        i += per
    src += breath*rng.standard_normal(n)*np.std(src)
    y = sum(formant(src, F, B) for F, B in VOWELS[vowel])
    env = np.minimum(1, t/0.12)*np.minimum(1, (dur-t)/0.15)
    y *= env
    # room: a few early reflections and a short tail
    for d, g in [(0.011,0.35),(0.019,0.25),(0.031,0.18),(0.047,0.12)]:
        k = int(d*sr); y[k:] += g*y[:-k]
    tail = rng.standard_normal(int(0.25*sr))*np.exp(-np.arange(int(0.25*sr))/(0.06*sr))*0.02
    y = np.convolve(y, np.concatenate([[1], tail]))[:n]
    # phone mic
    y = sosfilt(butter(2, [150, 7000], btype='band', fs=sr, output='sos'), y)
    y = y/np.sqrt(np.mean(y[int(0.3*sr):]**2))*level
    y += rng.standard_normal(n)*0.0008                                    # room hiss
    return y
cases = []
for who, sa in [('male', 130.81), ('female', 207.65)]:
    for vowel in ['aa','ee','oo']:
        for cents in [0, 386, 702, 1200]:
            for level in [0.05, 0.012]:
                cases.append(dict(who=who, vowel=vowel, cents=cents, level=level, f0=sa*2**(cents/1200), sa=sa))
out = []
for i, c in enumerate(cases):
    y = voice(c['f0'], c['vowel'], level=c['level'])
    pcm = (np.clip(y, -1, 1)*32767).astype('<i2').tobytes()
    out.append({**c, 'pcm': i})
    with wave.open(f'{OUT}/v{i:02d}.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(pcm)
json.dump(out, open(f'{OUT}/cases.json','w'))
print(len(out), 'cases')
