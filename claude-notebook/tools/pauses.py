"""Print silent gaps inside each narration line (to anchor animation on words)."""
import json, sys
from pathlib import Path

tl = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
e, fps = tl["energy"]["data"], tl["energy"]["fps"]
for l in tl["lines"]:
    a, b = int(l["start"] * fps), int(l["end"] * fps)
    segs, run = [], None
    for i in range(a, b):
        quiet = e[i] < 25
        if quiet and run is None:
            run = i
        if not quiet and run is not None:
            if i - run >= 7:
                segs.append((round((run - a) / (b - a), 2), round(run / fps, 2), round((i - run) / fps, 2)))
            run = None
    print(l["id"], l["start"], l["end"], l["text"])
    print("   pauses (frac, t, dur):", segs)
