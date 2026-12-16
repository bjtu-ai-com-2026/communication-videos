"""
Voice pipeline for "一条消息有多重？"

Stage 1  VoiceDesign (1.7B): N anchor candidates from a natural-language voice brief.
         Pick the one whose pitch sits best in the warm elderly-male range.
Stage 2  Base (0.6B) ICL clone: every line is synthesised K times; each take is
         scored (pitch consistency with the anchor, speaking rate, internal silences,
         clipping) and the most "typical" valid take is kept. This catches gender
         drift, skipped words (too short) and repetitions (too long) automatically.

Usage:
  python tools/tts_generate.py            # anchors + lines
  python tools/tts_generate.py lines      # lines only (reuse chosen anchor)
  python tools/tts_generate.py lines a3 d2  # regenerate specific lines
"""
import json
import os
import re
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
import librosa

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = json.loads(Path(os.environ.get("TTS_SCRIPT", ROOT / "script.json")).read_text(encoding="utf-8"))
ANCHOR_DIR = ROOT / "audio" / "anchor"
LINES_DIR = Path(os.environ.get("TTS_LINES", ROOT / "audio" / "lines"))
TAKES_DIR = LINES_DIR / "takes"
for d in (ANCHOR_DIR, LINES_DIR, TAKES_DIR):
    d.mkdir(parents=True, exist_ok=True)

CACHE = Path(os.environ.get("TTS_MODEL_DIR", str(Path.home() / "models")))
VD_PATH = CACHE / "Qwen--Qwen3-TTS-12Hz-1.7B-VoiceDesign" / "snapshots" / "master"
BASE_PATH = CACHE / "Qwen--Qwen3-TTS-12Hz-0.6B-Base" / "snapshots" / "master"

N_ANCHORS = 4
K_TAKES = 3


def spoken_len(text: str) -> float:
    """Approximate number of syllables (CJK chars) + pause weight for punctuation."""
    cjk = len(re.findall(r"[\u4e00-\u9fff]", text))
    latin = len(re.findall(r"[A-Za-z]", text))
    pauses = len(re.findall(r"[，。！？：；、——…]", text))
    return cjk + latin * 0.8 + pauses * 0.6


def trim(wav: np.ndarray, sr: int, thresh_db: float = -42, pad: float = 0.06) -> np.ndarray:
    if wav.ndim > 1:
        wav = wav.mean(axis=-1)
    wav = wav.astype(np.float32)
    frame = int(sr * 0.02)
    rms = librosa.feature.rms(y=wav, frame_length=frame * 2, hop_length=frame)[0]
    db = 20 * np.log10(rms + 1e-9)
    ref = np.percentile(db, 95)
    idx = np.where(db > ref + thresh_db + 20)[0]
    if len(idx) == 0:
        return wav
    s = max(0, idx[0] * frame - int(pad * sr))
    e = min(len(wav), (idx[-1] + 1) * frame + int(pad * sr))
    out = wav[s:e].copy()
    f = min(int(0.012 * sr), len(out) // 4)
    out[:f] *= np.linspace(0, 1, f)
    out[-f:] *= np.linspace(1, 0, f)
    return out


def analyse(wav: np.ndarray, sr: int, text: str) -> dict:
    y = librosa.resample(wav, orig_sr=sr, target_sr=16000)
    f0, vflag, _ = librosa.pyin(y, fmin=60, fmax=400, sr=16000, frame_length=1024)
    f0v = f0[vflag & ~np.isnan(f0)]
    f0_med = float(np.median(f0v)) if len(f0v) else 0.0
    f0_p90 = float(np.percentile(f0v, 90)) if len(f0v) else 0.0
    # share of voiced frames above 200 Hz -> female/child drift indicator
    high_share = float(np.mean(f0v > 200)) if len(f0v) else 1.0
    dur = len(wav) / sr
    # longest internal silence
    hop = int(0.02 * 16000)
    rms = librosa.feature.rms(y=y, frame_length=hop * 2, hop_length=hop)[0]
    db = 20 * np.log10(rms + 1e-9)
    silent = db < (np.percentile(db, 95) - 38)
    longest, cur = 0, 0
    for s in silent:
        cur = cur + 1 if s else 0
        longest = max(longest, cur)
    return {
        "dur": round(dur, 3),
        "spc": round(dur / max(1.0, spoken_len(text)), 4),
        "f0_med": round(f0_med, 1),
        "f0_p90": round(f0_p90, 1),
        "high_share": round(high_share, 3),
        "max_sil": round(longest * 0.02, 2),
        "peak": round(float(np.max(np.abs(wav))), 3),
    }


def load(path, **kw):
    from qwen_tts import Qwen3TTSModel

    return Qwen3TTSModel.from_pretrained(
        str(path), device_map="cuda:0", dtype=torch.bfloat16, attn_implementation="sdpa", **kw
    )


def stage_anchor():
    v = SCRIPT["voice"]
    model = load(VD_PATH)
    report = []
    for i in range(N_ANCHORS):
        torch.manual_seed(1000 + i * 17)
        wavs, sr = model.generate_voice_design(
            text=v["anchor_text"], instruct=v["instruct"], language="Chinese",
            temperature=0.8, top_p=0.95,
        )
        w = trim(np.asarray(wavs[0]), sr)
        p = ANCHOR_DIR / f"anchor_{i}.wav"
        sf.write(p, w, sr)
        a = analyse(w, sr, v["anchor_text"])
        a["file"] = p.name
        report.append(a)
        print("anchor", i, a, flush=True)
    del model
    torch.cuda.empty_cache()

    def score(a):
        s = abs(a["f0_med"] - 118) / 10.0          # warm elderly male centre
        s += a["high_share"] * 20                   # punish falsetto/female drift
        s += max(0, a["spc"] - 0.30) * 40 + max(0, 0.17 - a["spc"]) * 40
        s += max(0, a["max_sil"] - 0.9) * 5
        return s

    best = min(report, key=score)
    (ANCHOR_DIR / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    chosen = ANCHOR_DIR / "chosen.json"
    if not chosen.exists():
        chosen.write_text(json.dumps({"file": best["file"], "f0_med": best["f0_med"]}), encoding="utf-8")
    print("chosen anchor:", best, flush=True)


def stage_lines(only=None):
    chosen = json.loads((ANCHOR_DIR / "chosen.json").read_text(encoding="utf-8"))
    ref_wav, ref_sr = sf.read(str(ANCHOR_DIR / chosen["file"]), dtype="float32")
    ref_f0 = chosen["f0_med"]
    model = load(BASE_PATH)
    prompt = model.create_voice_clone_prompt(
        ref_audio=(ref_wav, ref_sr), ref_text=SCRIPT["voice"]["anchor_text"], x_vector_only_mode=False
    )
    report_path = LINES_DIR / "report.json"
    report = json.loads(report_path.read_text(encoding="utf-8")) if report_path.exists() else {}

    for line in SCRIPT["lines"]:
        lid, text = line["id"], line["text"]
        if only and lid not in only:
            continue
        takes = []
        attempt = 0
        while attempt < K_TAKES * 3:
            torch.manual_seed(5000 + attempt * 101 + sum(map(ord, lid)) * 7)
            wavs, sr = model.generate_voice_clone(
                text=text, language="Chinese", voice_clone_prompt=prompt,
                temperature=0.75, top_p=0.9, repetition_penalty=1.05,
            )
            w = trim(np.asarray(wavs[0]), sr)
            a = analyse(w, sr, text)
            ok = (
                0.8 * ref_f0 <= a["f0_med"] <= 1.22 * ref_f0
                and a["high_share"] < 0.12
                and 0.15 <= a["spc"] <= 0.36
                and a["max_sil"] < 1.0
                and a["peak"] < 0.999
            )
            a["ok"] = bool(ok)
            a["take"] = attempt
            p = TAKES_DIR / f"{lid}_{attempt}.wav"
            sf.write(p, w, sr)
            takes.append((a, w, sr))
            print(lid, a, flush=True)
            attempt += 1
            if attempt >= K_TAKES and sum(t[0]["ok"] for t in takes) >= 2:
                break
        valid = [t for t in takes if t[0]["ok"]] or takes
        durs = np.array([t[0]["dur"] for t in valid])
        med = float(np.median(durs))
        best = min(valid, key=lambda t: abs(t[0]["dur"] - med) + abs(t[0]["f0_med"] - ref_f0) / 60)
        sf.write(LINES_DIR / f"{lid}.wav", best[1], best[2])
        report[lid] = {"chosen": best[0], "takes": [t[0] for t in takes], "text": text}
        report_path.write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
        print("==>", lid, "take", best[0]["take"], best[0], flush=True)


if __name__ == "__main__":
    args = sys.argv[1:]
    if not args:
        stage_anchor()
        stage_lines()
    elif args[0] == "anchor":
        stage_anchor()
    elif args[0] == "lines":
        stage_lines(set(args[1:]) or None)
