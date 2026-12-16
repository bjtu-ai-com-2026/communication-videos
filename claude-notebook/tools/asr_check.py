"""ASR check: transcribe each chosen voice line with Paraformer and compare to the script."""
import json, re, sys, difflib
from pathlib import Path
import os
os.environ.setdefault("MODELSCOPE_CACHE", str(Path.home() / ".cache" / "modelscope"))
from funasr import AutoModel

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = json.loads((ROOT / "script.json").read_text(encoding="utf-8"))
only = set(sys.argv[1:])
model = AutoModel(model="paraformer-zh", disable_update=True, device="cuda:0")

norm = lambda s: re.sub(r"[^\u4e00-\u9fffA-Za-z0-9]", "", s).lower()
out = {}
for ln in SCRIPT["lines"]:
    if only and ln["id"] not in only:
        continue
    wav = str(ROOT / "audio" / "lines" / f"{ln['id']}.wav")
    res = model.generate(input=wav)
    hyp = res[0]["text"].replace(" ", "")
    ref = norm(ln["text"].replace("p", "批"))
    h = norm(hyp)
    ratio = difflib.SequenceMatcher(None, ref, h).ratio()
    out[ln["id"]] = {"ref": ln["text"], "hyp": hyp, "sim": round(ratio, 3)}
    print(f"{ln['id']}  {ratio:.2f}  REF {ln['text']}\n        HYP {hyp}", flush=True)
(ROOT / "audio" / "asr_report.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
