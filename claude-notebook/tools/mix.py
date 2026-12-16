"""
Procedural sound design + score, mixed with the narration into web/data/master.wav.
All SFX are synthesised from noise / oscillators (no samples), timed from web/data/cues.json.
"""
import json
import math
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "web" / "data"
SR = 48000
rng = np.random.default_rng(7)


def tt(d):
    return np.arange(int(d * SR)) / SR


def env_exp(d, tau, attack=0.002):
    t = tt(d)
    e = np.exp(-t / tau)
    a = int(attack * SR)
    if a > 0:
        e[:a] *= np.linspace(0, 1, a)
    return e


def bp(x, lo, hi, order=2):
    sos = signal.butter(order, [lo / (SR / 2), hi / (SR / 2)], btype="band", output="sos")
    return signal.sosfilt(sos, x)


def lp(x, hi, order=2):
    sos = signal.butter(order, hi / (SR / 2), btype="low", output="sos")
    return signal.sosfilt(sos, x)


def hp(x, lo, order=2):
    sos = signal.butter(order, lo / (SR / 2), btype="high", output="sos")
    return signal.sosfilt(sos, x)


def noise(d):
    return rng.standard_normal(int(d * SR))


def sine(f, d, phase=0):
    t = tt(d)
    if np.isscalar(f):
        return np.sin(2 * np.pi * f * t + phase)
    return np.sin(2 * np.pi * np.cumsum(f) / SR + phase)


def bell(f, d=1.2, decay=0.5):
    t = tt(d)
    parts = [(1, 1.0, 1.0), (2.76, 0.45, 0.6), (5.4, 0.25, 0.35), (8.9, 0.12, 0.2)]
    out = sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t / (decay * dk)) for m, a, dk in parts)
    out[: int(0.002 * SR)] *= np.linspace(0, 1, int(0.002 * SR))
    return out


def norm(x, peak=1.0):
    m = np.max(np.abs(x)) + 1e-9
    return x / m * peak


# ---------------- SFX ----------------
def sfx(c):
    k = c["type"]
    d = c.get("dur", 0)
    p = c.get("pitch", 1.0)
    if k == "whoosh":
        d = max(d, 0.4)
        n = noise(d)
        t = tt(d)
        shape = np.sin(np.pi * t / d) ** 2
        # moving band: sweep centre
        out = np.zeros_like(n)
        segs = 24
        L = len(n) // segs + 1
        for i in range(segs):
            f = 400 + 2600 * math.sin(math.pi * (i + 0.5) / segs)
            s0, s1 = i * L, min(len(n), (i + 1) * L + 400)
            out[s0:s1] += bp(n[s0:s1], f * 0.6, min(f * 1.6, 20000)) * np.hanning(s1 - s0)
        return norm(out * shape, 0.5)
    if k == "pop":
        d = 0.12
        f = np.linspace(900 * p, 280 * p, int(d * SR))
        return norm(sine(f, d) * env_exp(d, 0.035), 0.6)
    if k == "pluck":
        f = 349.23 * 2 ** (c.get("semi", 0) / 12)
        N = int(SR / f)
        buf = rng.uniform(-1, 1, N)
        out = np.zeros(int(0.9 * SR))
        for i in range(len(out)):
            out[i] = buf[i % N]
            buf[i % N] = 0.5 * (buf[i % N] + buf[(i + 1) % N]) * 0.996
        return norm(lp(out, 5000), 0.55)
    if k in ("sparkle", "twinkle"):
        out = np.zeros(int(1.6 * SR))
        notes = [0, 4, 7, 12, 16] if k == "sparkle" else [12, 19]
        for i, n in enumerate(notes):
            b = bell(1396.9 * 2 ** (n / 12), 1.1, 0.25) * (0.8 - i * 0.08)
            s0 = int(i * 0.055 * SR)
            out[s0:s0 + len(b)] += b[: len(out) - s0]
        return norm(out, 0.4)
    if k == "ding":
        return norm(bell(880 * 2 ** (c.get("semi", 0) / 12), 1.4, 0.45), 0.5)
    if k == "typebell":
        return norm(bell(2600, 0.8, 0.2), 0.3)
    if k == "bonk":
        d = 0.25
        f = np.linspace(220, 140, int(d * SR))
        return norm(sine(f, d) * env_exp(d, 0.06) + 0.3 * hp(noise(d), 2000) * env_exp(d, 0.005), 0.6)
    if k == "thunk":
        d = 0.3
        return norm(sine(150, d) * env_exp(d, 0.07) + 0.5 * sine(310, d) * env_exp(d, 0.03) + 0.2 * lp(noise(d), 1500) * env_exp(d, 0.01), 0.6)
    if k == "stamp":
        d = 0.45
        body = sine(np.linspace(110, 60, int(d * SR)), d) * env_exp(d, 0.09)
        slap = lp(noise(d), 2500) * env_exp(d, 0.015)
        knock = sine(330, d) * env_exp(d, 0.03)
        return norm(body + 0.6 * slap + 0.4 * knock, 0.9)
    if k == "paper":
        d = 0.35
        n = bp(noise(d), 900, 6000)
        crackle = (rng.random(len(n)) < 0.004) * rng.standard_normal(len(n)) * 3
        e = np.sin(np.pi * tt(d) / d) ** 1.5
        return norm((n + hp(crackle, 1500)) * e, 0.45)
    if k == "type":
        d = 0.09
        click = hp(noise(d), 3000) * env_exp(d, 0.004)
        thock = sine(160 * p, d) * env_exp(d, 0.02)
        return norm(click + 0.7 * thock, 0.55)
    if k == "chalk":
        d = max(d, 0.1)
        n = bp(noise(d), 1800, 7000)
        t = tt(d)
        if c.get("smooth"):
            am = 0.6 + 0.4 * np.sin(2 * np.pi * 3.1 * t) ** 2
        else:
            am = np.zeros_like(t)
            pos = 0.0
            while pos < d:
                L = rng.uniform(0.05, 0.16)
                g = rng.uniform(0.02, 0.07)
                s0, s1 = int(pos * SR), int(min(d, pos + L) * SR)
                if s1 > s0:
                    seg = np.hanning(s1 - s0) ** 0.5 * rng.uniform(0.6, 1.0)
                    am[s0:s1] = seg
                pos += L + g
        grit = 1 + 0.6 * (rng.random(len(t)) < 0.02)
        e = np.minimum(1, np.minimum(t / 0.02, (d - t) / 0.03 + 0.01))
        return norm(n * am * grit * e, 0.4)
    if k == "coin":
        d = 0.9
        t = tt(d)
        out = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / dk) for f, a, dk in [(3150, 1, 0.35), (4720, 0.6, 0.25), (6080, 0.4, 0.18), (2100, 0.3, 0.3)])
        return norm(out + 0.4 * hp(noise(d), 4000) * env_exp(d, 0.004), 0.45)
    if k == "clink":
        d = 0.5
        t = tt(d)
        out = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / dk) for f, a, dk in [(2900, 1, 0.12), (4400, 0.6, 0.09), (6500, 0.3, 0.06)])
        return norm(out + 0.5 * hp(noise(d), 3000) * env_exp(d, 0.003), 0.5)
    if k == "whirr":
        d = max(d, 0.2)
        t = tt(d)
        fl = 0.5 + 0.5 * np.sin(2 * np.pi * 22 * t)
        return norm(bp(noise(d), 2500, 7000) * fl * np.sin(np.pi * t / d), 0.25)
    if k == "spinout":
        d = max(d, 0.4)
        out = np.zeros(int(d * SR))
        tpos, rate = 0.0, 12.0
        while tpos < d:
            s0 = int(tpos * SR)
            cl = hp(noise(0.012), 3000) * env_exp(0.012, 0.003) * (1 - tpos / d)
            out[s0:s0 + len(cl)] += cl[: len(out) - s0]
            tpos += 1 / rate
            rate *= 1.18
        return norm(out, 0.3)
    if k == "boing":
        d = 0.7
        t = tt(d)
        f = 260 + 180 * np.sin(np.pi * np.minimum(t / 0.25, 1)) * 0 + 120 * np.exp(-t * 4) * np.sin(2 * np.pi * 9 * t) + 140 * (1 - np.exp(-t * 10))
        return norm(sine(f, d) * env_exp(d, 0.25, 0.005), 0.55)
    if k == "zwip":
        d = 0.3
        f = np.linspace(1200, 320, int(d * SR)) if c.get("down") else np.linspace(320, 1500, int(d * SR))
        return norm(sine(f, d) * np.sin(np.pi * tt(d) / d) * 0.8, 0.35)
    if k == "pat":
        d = 0.08
        return norm((lp(noise(d), 900) + 1.5 * sine(150 * p, d)) * env_exp(d, 0.018), 0.5)
    if k == "squeak":
        d = 0.12
        return norm(sine(np.linspace(1700, 2500, int(d * SR)), d) * np.sin(np.pi * tt(d) / d), 0.25)
    if k == "roll":
        d = max(d, 0.3)
        t = tt(d)
        rumble = lp(noise(d), 300) * (0.7 + 0.3 * np.sin(2 * np.pi * 2.3 * t))
        ticks = np.zeros_like(t)
        for tp in np.arange(0.05, d, 0.21):
            s0 = int(tp * SR)
            cl = hp(noise(0.01), 2000) * env_exp(0.01, 0.002) * 0.3
            ticks[s0:s0 + len(cl)] += cl[: len(ticks) - s0]
        e = np.minimum(1, np.minimum(t / 0.2, (d - t) / 0.4 + 0.01))
        return norm((rumble + ticks) * e, 0.35)
    if k == "wind":
        d = max(d, 0.5)
        t = tt(d)
        n = bp(noise(d), 300, 1400)
        mod = 0.6 + 0.4 * np.sin(2 * np.pi * 0.7 * t + 1) * np.sin(2 * np.pi * 0.31 * t)
        e = np.minimum(1, np.minimum(t / 0.4, (d - t) / 0.4 + 0.01))
        return norm(n * mod * e, 0.35)
    if k == "sunrise":
        d = max(d, 1.0)
        t = tt(d)
        out = sum(np.sin(2 * np.pi * f * t) * (1 + 0.003 * np.sin(2 * np.pi * 5 * t)) for f in (349.23, 440.0, 523.25, 698.46))
        e = np.minimum(t / (d * 0.45), 1) * np.minimum(1, (d - t) / (d * 0.4))
        return norm(lp(out, 3000) * e, 0.3)
    if k == "card":
        d = 0.06
        return norm(hp(noise(d), 2500) * env_exp(d, 0.012) + 0.4 * sine(600, d) * env_exp(d, 0.01), 0.45)
    if k == "tick":
        d = 0.03
        return norm(bp(noise(d), 1000, 5000) * env_exp(d, 0.004), 0.4)
    if k == "click":
        d = 0.08
        a = hp(noise(d), 2500) * env_exp(d, 0.003)
        b = np.roll(a, int(0.035 * SR)) * 0.6
        return norm(a + b, 0.45)
    if k == "swish":
        d = 0.28
        t = tt(d)
        return norm(bp(noise(d), 1500, 8000) * np.sin(np.pi * t / d) ** 2, 0.35)
    if k == "bubble":
        d = 0.35
        f = np.linspace(380, 760, int(d * SR))
        return norm(sine(f, d) * env_exp(d, 0.09) * 0.8 + 0.3 * bell(1568, d, 0.15)[: int(d * SR)], 0.45)
    if k == "step":
        d = 0.12
        return norm((lp(noise(d), 500) + 0.6 * sine(90, d)) * env_exp(d, 0.03), 0.4)
    raise ValueError(k)


# ---------------- score ----------------
NOTE = lambda m: 440 * 2 ** ((m - 69) / 12)


def ep_note(f, d, vel=1.0):
    """FM electric piano"""
    t = tt(d)
    idx = 1.6 * np.exp(-t / 0.35) + 0.25
    mod = np.sin(2 * np.pi * f * t) * idx
    car = np.sin(2 * np.pi * f * t + mod)
    tine = 0.18 * np.sin(2 * np.pi * f * 4.0 * t) * np.exp(-t / 0.08)
    e = np.exp(-t / 1.1)
    e[: int(0.004 * SR)] *= np.linspace(0, 1, int(0.004 * SR))
    rel = int(0.08 * SR)
    e[-rel:] *= np.linspace(1, 0, rel)
    return (car + tine) * e * vel


def bass_note(f, d, vel=1.0):
    t = tt(d)
    x = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.1)
    e = np.exp(-t / 0.45)
    e[: int(0.006 * SR)] *= np.linspace(0, 1, int(0.006 * SR))
    rel = int(0.05 * SR)
    e[-rel:] *= np.linspace(1, 0, rel)
    return lp(x * e, 1200) * vel


def glock(f, d=1.0, vel=1.0):
    return bell(f, d, 0.35) * vel


def build_score(total, windows):
    bpm = 96
    beat = 60 / bpm
    bar = beat * 4
    out = np.zeros(int((total + 3) * SR))
    shaker = np.zeros_like(out)

    def put(buf, t0, x, g=1.0):
        s0 = int(t0 * SR)
        if s0 >= len(buf):
            return
        n = min(len(x), len(buf) - s0)
        buf[s0:s0 + n] += x[:n] * g

    def section_at(t):
        cur = "A"
        for w in windows:
            if t >= w["start"] - 0.2:
                cur = w["id"]
        return cur

    prog_main = [[53, 57, 60, 64], [50, 53, 57, 60], [55, 58, 62, 65], [48, 52, 55, 58]]   # Fmaj7 Dm7 Gm7 C7
    prog_board = [[58, 62, 65, 69], [57, 60, 64, 67], [55, 58, 62, 65], [48, 52, 55, 58]]  # Bbmaj7 Am7 Gm7 C7
    roots_main = [41, 38, 43, 36]
    roots_board = [46, 45, 43, 36]
    melody_pool = [72, 74, 77, 79, 81, 84]
    r = np.random.default_rng(3)
    n_bars = int(total / bar) + 2
    end_card = windows[-1]["start"] + 9.0
    for b in range(n_bars):
        t0 = b * bar
        if t0 > total:
            break
        sec = section_at(t0 + 0.1)
        board = sec == "D"
        prog = prog_board if board else prog_main
        roots = roots_board if board else roots_main
        ci = b % 4
        chord = prog[ci]
        root = roots[ci]
        dens = {"A": 1.0, "T": 0.6, "B": 0.9, "C": 1.0, "D": 0.6, "F": 1.0}.get(sec, 0.8)
        if t0 > end_card - 0.5:
            # final chord
            for m in [53, 57, 60, 64, 67]:
                put(out, t0, ep_note(NOTE(m), 4.5, 0.55))
            put(out, t0, bass_note(NOTE(41), 3.0, 0.9))
            put(out, t0 + 0.3, glock(NOTE(84), 2.0, 0.4))
            break
        # EP comping: beat 1 and the swung "and" of 2
        sw = beat * 0.62
        for m in chord:
            put(out, t0, ep_note(NOTE(m), beat * 1.4, 0.32 * dens))
            put(out, t0 + beat + sw, ep_note(NOTE(m), beat * 1.6, 0.26 * dens))
            if dens > 0.85:
                put(out, t0 + 3 * beat, ep_note(NOTE(m), beat * 0.9, 0.16))
        # bass: root on 1, fifth on 3, approach on 4&
        put(out, t0, bass_note(NOTE(root), beat * 1.6, 0.9))
        put(out, t0 + 2 * beat, bass_note(NOTE(root + 7), beat * 1.2, 0.7))
        nxt = roots[(ci + 1) % 4]
        if dens > 0.85:
            put(out, t0 + 3 * beat + sw, bass_note(NOTE(nxt + 1 if nxt + 1 != root else nxt - 1), beat * 0.6, 0.5))
        # shaker on swung 8ths
        if not board:
            for i in range(8):
                tp = t0 + (i // 2) * beat + (sw if i % 2 else 0)
                d = 0.05
                s = hp(noise(d), 6000) * env_exp(d, 0.012) * (0.5 if i % 2 else 0.25)
                put(shaker, tp, s, 0.12 * dens)
        # glockenspiel motif every other bar
        if b % 2 == 1 and dens > 0.65:
            k = r.integers(2, 4)
            for j in range(k):
                m = melody_pool[r.integers(0, len(melody_pool))]
                put(out, t0 + j * beat * 0.5 + beat * (1 if j == 0 else 1.5), glock(NOTE(m), 1.2, 0.18))
    # title flourish
    t_title = next(w["start"] for w in windows if w["id"] == "T")
    for i, m in enumerate([65, 69, 72, 77, 81, 84]):
        put(out, t_title + 0.1 + i * 0.07, glock(NOTE(m), 1.4, 0.25))
    music = out + shaker
    music = lp(music, 9000)
    return music


def main():
    cues = json.loads((DATA / "cues.json").read_text(encoding="utf-8"))
    voice, sr = sf.read(str(DATA / "voice.wav"), dtype="float32")
    assert sr == SR
    total = cues["duration"]
    n = int(math.ceil(total * SR))
    voice = np.pad(voice, (0, max(0, n - len(voice))))[:n]

    fx = np.zeros(n)
    for c in cues["cues"]:
        x = sfx(c) * c.get("gain", 0.5)
        s0 = int(c["t"] * SR)
        if s0 < 0:
            x = x[-s0:]
            s0 = 0
        m = min(len(x), n - s0)
        if m > 0:
            fx[s0:s0 + m] += x[:m]

    music = build_score(total, cues["windows"])[:n]
    music = np.pad(music, (0, max(0, n - len(music))))
    # ducking from voice envelope
    venv = np.abs(voice)
    win = int(0.25 * SR)
    venv = signal.fftconvolve(venv, np.ones(win) / win, mode="same")
    venv = np.clip(venv / (np.percentile(venv[venv > 1e-4], 90) + 1e-9), 0, 1)
    duck = 1 - 0.55 * venv
    music_rms = np.sqrt(np.mean(music ** 2)) + 1e-9
    music = music / music_rms * 0.045 * duck
    # fade in/out
    fi = int(1.5 * SR)
    music[:fi] *= np.linspace(0, 1, fi)
    fo = int(2.5 * SR)
    music[-fo:] *= np.linspace(1, 0, fo)

    mix = voice * 1.0 + fx * 0.5 + music
    # gentle bus compression + soft clip
    peak = np.percentile(np.abs(mix), 99.95)
    mix = mix / peak
    mix = 0.94 * np.tanh(mix)
    stereo = np.stack([mix, mix], axis=1).astype(np.float32)
    sf.write(DATA / "master.wav", stereo, SR)
    # level report
    def db(x): return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
    sc = 0.94 / peak
    vmask = venv > 0.3
    print(f"voice(active) {db(voice[vmask]*sc):.1f} dB | music under voice {db(music[vmask]*sc):.1f} dB | music alone {db(music[~vmask]*sc):.1f} dB | fx {db(fx[np.abs(fx)>1e-3]*0.5*sc):.1f} dB")
    print("master.wav", total, "s;", len(cues["cues"]), "cues; peak", float(np.max(np.abs(mix))))


if __name__ == "__main__":
    main()
