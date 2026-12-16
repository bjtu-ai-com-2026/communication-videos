"""Sound for the notebook film: pen strokes, timed events from the scene code, gentle swing score, narration."""
import json, math, os, sys
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy import signal
sys.path.insert(0, str(Path(__file__).resolve().parent))
import mix as M

DATA = Path(os.environ["WEB_DIR"]) / "data"
SR = M.SR

def main():
    c = json.loads((DATA / "cues.json").read_text(encoding="utf-8"))
    total = c["duration"]
    n = int(math.ceil(total * SR))
    voice, _ = sf.read(str(DATA / "voice.wav"), dtype="float32")
    voice = np.pad(voice, (0, max(0, n - len(voice))))[:n]
    fx = np.zeros(n)
    def add(t, x, g):
        s0 = int(t * SR)
        if s0 < 0: x = x[-s0:]; s0 = 0
        m = min(len(x), n - s0)
        if m > 0: fx[s0:s0 + m] += x[:m] * g
    for s in c["strokes"]:
        x = M.sfx({"type": "chalk", "dur": s["t1"] - s["t0"], "smooth": s["kind"] == "ink"})
        add(s["t0"], M.hp(x, 3000), 0.2)
    for ev in c["events"]:
        add(ev["t"], M.sfx(ev), ev.get("gain", 0.5))
    # score: light swing; busier on the playful pages, sparse on the formula pages
    busy = {"P0": 0.5, "P1": 1.0, "P2": 0.8, "P3": 1.0, "P4": 0.45, "P5": 0.55, "P6": 1.0}
    secs = c["sections"]
    def sec_at(t):
        cur = secs[0]["p"]
        for s in secs:
            if t >= s["s"] - 1.0: cur = s["p"]
        return cur
    music = np.zeros(n + SR * 6)
    beat = 60 / 88; bar = beat * 4; sw = beat * 0.62
    prog = [[53, 57, 60, 64], [50, 53, 57, 60], [55, 58, 62, 65], [48, 52, 55, 58]]
    roots = [41, 38, 43, 36]
    rng = np.random.default_rng(5)
    def put(t, x, g):
        s0 = int(t * SR); m = min(len(x), len(music) - s0)
        if s0 >= 0 and m > 0: music[s0:s0 + m] += x[:m] * g
    b = 0
    end_card = c["endCard"]
    while b * bar < total:
        t0 = 0.8 + b * bar
        if t0 > end_card + 0.6:
            for m in [53, 57, 60, 64, 67]: put(t0, M.ep_note(M.NOTE(m), 4.5), 0.3)
            put(t0, M.bass_note(M.NOTE(41), 3.0), 0.7); put(t0 + 0.3, M.glock(M.NOTE(84), 2.0), 0.2)
            break
        d = busy[sec_at(t0)]
        ch = prog[b % 4]
        for m in ch:
            put(t0, M.ep_note(M.NOTE(m), beat * 1.5), 0.2)
            if d > 0.7: put(t0 + beat + sw, M.ep_note(M.NOTE(m), beat * 1.5), 0.15)
        put(t0, M.bass_note(M.NOTE(roots[b % 4]), beat * 1.6), 0.6)
        put(t0 + 2 * beat, M.bass_note(M.NOTE(roots[b % 4] + 7), beat * 1.2), 0.45 * d)
        if d > 0.7:
            for i in range(8):
                tp = t0 + (i // 2) * beat + (sw if i % 2 else 0)
                put(tp, M.hp(M.noise(0.05), 6000) * M.env_exp(0.05, 0.012), (0.05 if i % 2 else 0.025))
        if b % 2 == 1 and d > 0.6:
            for j in range(int(rng.integers(2, 4))):
                put(t0 + beat * (1 + 0.5 * j), M.glock(M.NOTE(int(rng.choice([72, 74, 77, 79, 81]))), 1.0), 0.1)
        b += 1
    music = M.lp(music[:n], 8000)
    venv = signal.fftconvolve(np.abs(voice), np.ones(int(0.25 * SR)) / int(0.25 * SR), mode="same")
    venv = np.clip(venv / (np.percentile(venv[venv > 1e-4], 90) + 1e-9), 0, 1)
    music = music / (np.sqrt(np.mean(music ** 2)) + 1e-9) * 0.045 * (1 - 0.5 * venv)
    fi, fo = int(1.2 * SR), int(2.0 * SR)
    music[:fi] *= np.linspace(0, 1, fi); music[-fo:] *= np.linspace(1, 0, fo)
    mixd = voice + fx * 0.5 + music
    peak = np.percentile(np.abs(mixd), 99.95)
    mixd = 0.94 * np.tanh(mixd / peak)
    sf.write(DATA / "master.wav", np.stack([mixd, mixd], 1).astype(np.float32), SR)
    db = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
    sc = 0.94 / peak; vm = venv > 0.3
    print(f"film master.wav {total:.2f}s | {len(c['strokes'])} pen strokes, {len(c['events'])} events | voice {db(voice[vm]*sc):.1f} dB, music under voice {db(music[vm]*sc):.1f} dB")

if __name__ == "__main__":
    main()
