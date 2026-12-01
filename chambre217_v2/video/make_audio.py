# -*- coding: utf-8 -*-
"""
Piste sonore ORIGINALE (synthétisée, aucune musique tierce, aucun service) pour la version verticale.
Ambiance « salle d'écoute » : nappe douce, souffle de bande, clics de montage, carillon final.

    python3 make_audio.py  ->  video/build/audio_vertical.wav  (44,1 kHz, stéréo, 20 s)
"""
import os
import wave

import numpy as np

SR = 44100
DUR = 20.0
N = int(SR * DUR)
T = np.arange(N) / SR
rng = np.random.default_rng(217)

CUTS = [2.0, 4.0, 6.0, 7.25, 8.5, 9.75, 11.0, 11.4, 12.2, 13.0, 15.0]   # changements de plan visibles à l'image
WHOOSH = [3.86, 5.86, 7.11, 8.36, 9.61]                                  # balayages avant les changements de gros plan


def env_seg(t0, t1, att=.7, rel=.9):
    """Enveloppe douce d'un segment [t0, t1] (montée et descente progressives)."""
    e = np.zeros(N)
    a = np.clip((T - t0) / att, 0, 1)
    r = np.clip((t1 - T) / rel, 0, 1)
    e = np.minimum(a, r)
    return e * e * (3 - 2 * e)


def tone(f, detune=.0015):
    return (np.sin(2 * np.pi * f * T) + .6 * np.sin(2 * np.pi * f * (1 + detune) * T + .8) +
            .12 * np.sin(2 * np.pi * 2 * f * T))


CHORDS = [   # (début, fin, notes, basse)
    (0.0, 6.4, [164.81, 220.00, 261.63, 329.63, 493.88], 55.00),      # La mineur 9
    (5.6, 11.4, [130.81, 220.00, 261.63, 329.63, 392.00], 43.65),     # Fa maj 9 (sans la fondamentale)
    (10.6, 15.4, [130.81, 196.00, 261.63, 293.66, 329.63], 65.41),    # Do add 9
    (14.6, 20.0, [164.81, 220.00, 246.94, 261.63, 329.63, 440.00], 55.00),  # La mineur add 9, résolution
]
pad = np.zeros(N)
bass = np.zeros(N)
for (t0, t1, notes, root) in CHORDS:
    e = env_seg(t0, t1)
    s = sum(tone(f) for f in notes) / len(notes)
    pad += s * e
    bass += np.sin(2 * np.pi * root * T) * e
trem = 1 + .12 * np.sin(2 * np.pi * .22 * T)
pad = pad * trem * .16
bass = bass * .20

# pizzicati doux (arpège) de 2 s à 15 s, très discrets, puis quelques notes cristallines pendant l'écran final
pluck = np.zeros(N)
arp = {0: [220.0, 329.63, 392.0, 493.88], 1: [174.61, 261.63, 329.63, 440.0], 2: [196.0, 261.63, 329.63, 392.0], 3: [220.0, 329.63, 493.88, 659.25]}
step = 60 / 96 / 2
k = 0
t = 2.0
while t < 19.2:
    ci = 0 if t < 6.0 else 1 if t < 11.0 else 2 if t < 15.0 else 3
    f = arp[ci][k % 4]
    gain = .06 if t < 15.0 else .045
    i0 = int(t * SR)
    L = int(.9 * SR)
    tt = np.arange(min(L, N - i0)) / SR
    pluck[i0:i0 + len(tt)] += gain * np.sin(2 * np.pi * f * tt) * np.exp(-5.5 * tt)
    t += step if t < 15.0 else step * 2
    k += 1

# clics de montage (bruit court filtré) et balayages
click = np.zeros(N)
for c in CUTS:
    i0 = int(c * SR); L = int(.018 * SR)
    n = rng.standard_normal(L) * np.exp(-np.arange(L) / (.004 * SR))
    n = np.diff(np.concatenate([[0], n]))            # filtre passe-haut simple -> clic net
    click[i0:i0 + L] += .35 * n
whoosh = np.zeros(N)
for w in WHOOSH:
    i0 = int(w * SR); L = int(.3 * SR)
    n = rng.standard_normal(L)
    y = np.zeros(L); lp = 0.0
    for j in range(L):                                  # passe-bas dont la fréquence monte
        a = .02 + .30 * (j / L) ** 1.5
        lp += a * (n[j] - lp); y[j] = lp
    shape = np.sin(np.pi * np.arange(L) / L) ** 2
    whoosh[i0:i0 + L] += y * shape * .9

# mise en route de la bande (0 – 0,8 s)
start = np.zeros(N)
L = int(.8 * SR); tt = np.arange(L) / SR
f_glide = 60 + 160 * (tt / .8) ** 2
start[:L] = .16 * np.sin(2 * np.pi * np.cumsum(f_glide) / SR) * np.sin(np.pi * tt / .8)

# carillon final (15,0 s) et second carillon plus doux (16,4 s)
chime = np.zeros(N)
for (t0, f0, g) in ((15.0, 880.0, .20), (16.4, 659.25, .10)):
    i0 = int(t0 * SR); L = int(3.2 * SR); tt = np.arange(L) / SR
    b = sum(a * np.sin(2 * np.pi * f0 * m * tt + p) * np.exp(-d * tt) for (m, a, d, p) in
            ((1, 1.0, 1.3, 0), (2.76, .35, 2.4, .5), (5.4, .15, 4.0, 1.0)))
    chime[i0:i0 + L] += g * b

# souffle de bande
hiss = rng.standard_normal(N)
hiss = np.diff(np.concatenate([[0], hiss])) * .0035

mono = pad + bass + pluck + click + whoosh * .12 + start + chime + hiss
# stéréo légère : la nappe et les pizzicati s'écartent un peu
shift = int(.0009 * SR)
left = mono + .25 * np.roll(pad, shift) + .15 * np.roll(pluck, shift * 2)
right = mono + .25 * np.roll(pad, -shift) + .15 * np.roll(pluck, -shift * 2)
st = np.stack([left, right], axis=1)

# écrêtage doux, normalisation à -3 dBFS, entrée et sortie progressives
st = np.tanh(st * 1.15) / 1.15
st = st / np.max(np.abs(st)) * (10 ** (-3 / 20))
fade_in = np.clip(T / .05, 0, 1); fade_out = np.clip((DUR - T) / .9, 0, 1)
st = st * (fade_in * fade_out)[:, None]

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "build")
os.makedirs(out, exist_ok=True)
path = os.path.join(out, "audio_vertical.wav")
with wave.open(path, "wb") as wf:
    wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(SR)
    wf.writeframes((st * 32767).astype("<i2").tobytes())
print("audio :", path, "pic %.1f dBFS" % (20 * np.log10(np.max(np.abs(st)))))
