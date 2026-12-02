# -*- coding: utf-8 -*-
"""
Ambiance sonore ORIGINALE (100 % synthétisée : aucun échantillon, aucune musique tierce -> libre d'usage commercial)
pour la pub « Ton partenaire a l'indice qui te manque » : tic-tac, papier, clochette d'hôtel, nappe grave.

    python3 make_audio_pub.py  ->  video/build/audio_pub.wav  (44,1 kHz, stéréo, 21 s)
Les instants sont calés sur le montage (pub.js) : clac à 5,25 s, papier à 7/9/11,15/13 s, tampon à 12,15 s,
carillons d'objets à 13,6/15/16,1 s, clochette à 17,0 s.
"""
import os
import wave

import numpy as np

SR = 44100
DUR = 21.0
N = int(SR * DUR)
T = np.arange(N) / SR
rng = np.random.default_rng(2170)


def add(buf, sig, t0):
    i0 = int(t0 * SR)
    if i0 >= N:
        return
    n = min(len(sig), N - i0)
    buf[i0:i0 + n] += sig[:n]


def hp(x):                                   # passe-haut très simple (différence)
    return np.diff(np.concatenate([[0.0], x]))


def lp(x, a):                                # passe-bas à un pôle
    y = np.zeros_like(x); s = 0.0
    for i in range(len(x)):
        s += a * (x[i] - s); y[i] = s
    return y


def env_seg(t0, t1, att, rel):
    e = np.minimum(np.clip((T - t0) / att, 0, 1), np.clip((t1 - T) / rel, 0, 1))
    return e * e * (3 - 2 * e)


# --- nappe grave (La mineur 9 sans tierce haute), très discrète, qui s'épaissit avec le montage
pad = np.zeros(N)
for (t0, t1, notes, g) in (
    (0.0, 8.0, [55.0, 82.41], .55),
    (6.0, 14.0, [55.0, 82.41, 110.0, 130.81], .75),
    (12.5, 17.6, [55.0, 82.41, 110.0, 164.81, 246.94], .95),
    (16.6, 21.0, [55.0, 82.41, 110.0, 164.81, 220.0, 329.63], 1.0),
):
    e = env_seg(t0, t1, 1.2, 1.4)
    s = sum(np.sin(2 * np.pi * f * T) + .35 * np.sin(2 * np.pi * f * 1.003 * T + .7) for f in notes) / len(notes)
    pad += s * e * g
pad *= (.085 * (1 + .12 * np.sin(2 * np.pi * .18 * T)))

# --- tic-tac de pendule (0–5,2 s) : alternance « tic » (aigu) / « tac » (grave)
tick = np.zeros(N)
k = 0
t = .25
while t < 5.2:
    f = 1900.0 if k % 2 == 0 else 1350.0
    L = int(.09 * SR); tt = np.arange(L) / SR
    click = hp(rng.standard_normal(L)) * np.exp(-tt / .004) * .22
    wood = np.sin(2 * np.pi * f * tt) * np.exp(-tt / .012) * .34 + np.sin(2 * np.pi * (f / 3.2) * tt) * np.exp(-tt / .03) * .22
    add(tick, (click + wood) * (1 - .55 * max(0, (t - 4.2) / 1.0)), t)
    t += .5; k += 1

# --- papier : froissement / glissement filtré (bande médiums-aigus avec petits « pops »)
paper = np.zeros(N)
for (t0, g, d) in ((7.0, .55, .42), (9.0, .4, .35), (11.15, .5, .45), (13.0, .5, .5), (5.9, .0, .1)):
    if g == 0:
        continue
    L = int(d * SR); tt = np.arange(L) / SR
    n = rng.standard_normal(L)
    y = hp(lp(n, .55)) * 4                        # coupe les graves et les très hauts
    e = np.sin(np.pi * np.clip(tt / d, 0, 1)) ** 2 * (1 + .6 * rng.random(L) ** 4)
    pops = np.zeros(L)
    for p in rng.integers(0, L - 400, 9):
        pops[p:p + 160] += hp(rng.standard_normal(160)) * np.exp(-np.arange(160) / 30) * 1.6
    add(paper, (y * e + pops * .5) * g * .09, t0)

# --- « clac » des deux indices qui se rejoignent (5,25 s) + scintillement
clack = np.zeros(N)
L = int(.5 * SR); tt = np.arange(L) / SR
add(clack, np.sin(2 * np.pi * 150 * tt * np.exp(-tt * 4)) * np.exp(-tt / .09) * .55 + hp(rng.standard_normal(L)) * np.exp(-tt / .012) * .2, 5.25)
for j, f in enumerate((1568.0, 2093.0, 2637.0)):
    L2 = int(1.1 * SR); t2 = np.arange(L2) / SR
    add(clack, np.sin(2 * np.pi * f * t2) * np.exp(-t2 / .45) * .07, 5.3 + .07 * j)

# --- fil doré / recoupement (10,2 s) : scintillement
spark = np.zeros(N)
L = int(1.0 * SR); tt = np.arange(L) / SR
add(spark, (np.sin(2 * np.pi * 1760 * tt) + .6 * np.sin(2 * np.pi * 2349 * tt)) * np.exp(-tt / .35) * (1 + .5 * np.sin(2 * np.pi * 14 * tt)) * .06, 10.15)

# --- tampon du verdict (12,15 s) : choc grave + claque de papier
stamp = np.zeros(N)
L = int(.6 * SR); tt = np.arange(L) / SR
add(stamp, np.sin(2 * np.pi * (60 + 90 * np.exp(-tt * 18)) * tt) * np.exp(-tt / .16) * .75 + hp(rng.standard_normal(L)) * np.exp(-tt / .02) * .25, 12.15)


def bell(f0, amp, decay_scale=1.0, length=3.5):
    L = int(length * SR); tt = np.arange(L) / SR
    parts = ((1.0, 1.0, 2.2), (2.41, .55, 3.0), (4.17, .32, 4.6), (6.38, .18, 6.5), (0.5, .4, 1.6))
    return sum(a * np.sin(2 * np.pi * f0 * m * tt) * np.exp(-d * tt / decay_scale) for (m, a, d) in parts) * amp


# --- carillons discrets pour chaque objet (billet, cassette, sceau)
chimes = np.zeros(N)
for t0, f in ((13.62, 1318.5), (14.98, 1568.0), (16.12, 1760.0)):
    add(chimes, bell(f, .09, 1.2, 2.2), t0)

# --- clochette de réception : double « ding » à l'apparition de la clé (17,0 s)
desk = np.zeros(N)
add(desk, bell(1480.0, .5, 1.0, 3.8), 17.0)
add(desk, bell(1480.0, .36, 1.0, 3.4), 17.3)

mono = pad + tick + paper + clack + spark + stamp + chimes + desk + hp(rng.standard_normal(N)) * .0016
sh = int(.0008 * SR)
left = mono + .22 * np.roll(pad, sh) + .1 * np.roll(chimes + desk, sh * 3)
right = mono + .22 * np.roll(pad, -sh) + .1 * np.roll(chimes + desk, -sh * 3)
st = np.stack([left, right], axis=1)
st = np.tanh(st * 1.1) / 1.1
st = st / np.max(np.abs(st)) * (10 ** (-3 / 20))
fade = np.clip(T / .05, 0, 1) * np.clip((DUR - T) / 1.0, 0, 1)
st *= fade[:, None]

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "build")
os.makedirs(out, exist_ok=True)
path = os.path.join(out, "audio_pub.wav")
with wave.open(path, "wb") as wf:
    wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(SR)
    wf.writeframes((st * 32767).astype("<i2").tobytes())
print("audio :", path, "| pic %.1f dBFS" % (20 * np.log10(np.max(np.abs(st)))))
