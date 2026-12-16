"""
Assemble the chosen voice lines into one narration track + timeline.json
(line start/end times and a 60 fps loudness envelope for lip sync).
"""
import json
import os
from pathlib import Path

import numpy as np
import soundfile as sf
import librosa

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = json.loads(Path(os.environ.get("TTS_SCRIPT", ROOT / "script.json")).read_text(encoding="utf-8"))
LINES = Path(os.environ.get("TTS_LINES", ROOT / "audio" / "lines"))
OUT = Path(os.environ.get("WEB_DIR", ROOT / "web")) / "data"
OUT.mkdir(parents=True, exist_ok=True)

SR = 48000
LEAD_IN = float(os.environ.get("LEAD_IN", 3.4))      # unicycle entrance before the first word
FPS = 60


def main():
    pieces = []
    t = LEAD_IN
    lines = []
    for ln in SCRIPT["lines"]:
        w, sr = sf.read(str(LINES / f"{ln['id']}.wav"), dtype="float32")
        if w.ndim > 1:
            w = w.mean(axis=1)
        w = librosa.resample(w, orig_sr=sr, target_sr=SR)
        # loudness normalise each line to the same RMS (speech-active part)
        act = w[np.abs(w) > 0.02]
        rms = float(np.sqrt(np.mean(act ** 2))) if len(act) else 0.1
        w = w * (0.13 / max(rms, 1e-4))
        w = np.clip(w, -0.98, 0.98)
        d = len(w) / SR
        lines.append({"id": ln["id"], "scene": ln["scene"], "text": ln["text"], "start": round(t, 3), "end": round(t + d, 3)})
        pieces.append((t, w))
        t += d + ln["gap"]
    total = t
    n = int(np.ceil(total * SR))
    voice = np.zeros(n, dtype=np.float32)
    for st, w in pieces:
        i = int(round(st * SR))
        voice[i:i + len(w)] += w[: max(0, min(len(w), n - i))]
    sf.write(OUT / "voice.wav", voice, SR)

    # lip-sync envelope: RMS per video frame, compressed and smoothed
    hop = SR // FPS
    env = []
    for f in range(int(np.ceil(total * FPS)) + 2):
        seg = voice[f * hop:(f + 1) * hop + hop // 2]
        env.append(float(np.sqrt(np.mean(seg ** 2))) if len(seg) else 0.0)
    env = np.array(env)
    ref = np.percentile(env[env > 1e-4], 92) if np.any(env > 1e-4) else 1
    env = np.clip(env / ref, 0, 1) ** 0.7
    env = np.convolve(env, [0.25, 0.5, 0.25], mode="same")
    data = [int(round(v * 255)) for v in env]

    tl = {"title": SCRIPT["title"], "duration": round(total, 3), "lines": lines, "energy": {"fps": FPS, "data": data}}
    (OUT / "timeline.json").write_text(json.dumps(tl, ensure_ascii=False), encoding="utf-8")
    print(f"total {total:.2f}s, {len(lines)} lines")
    for l in lines:
        print(f"  {l['id']}  {l['start']:7.2f} - {l['end']:7.2f}  {l['text']}")


if __name__ == "__main__":
    main()
