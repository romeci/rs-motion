#!/usr/bin/env python3
"""Build do clip-teste da Beatriz (1 personagem): FK keyframed nos braços
(ik2_deg de bonedry_story) + cabeça pelas falas -> beatriz-test.bd/.bd2d.json.
Gestos: aceno (fala 0), apontar estendido (fala 1), duas mãos perto do corpo
(fala 2). Alvos em frações da altura da figura (H do bones.json)."""
import importlib.util, json, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
_spec = importlib.util.spec_from_file_location("bs", ROOT / "tools" / "bonedry_story.py")
bs = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(bs)

def main():
    data = json.loads((ROOT / "src/data/beatriz-test.json").read_text())
    sp = json.loads((ROOT / "assets/bonedry-src/beatriz.bones.json").read_text())
    Hfig, bones = sp["H"], sp["bones"]
    def win(i):
        l = data["lines"][i]
        return (l["startFrame"] / 30.0, (l["startFrame"] + l["durFrames"]) / 30.0)
    def off_to(side, tx, ty):
        w = next(b["tail_m"] for b in bones if b["name"] == f"arm_fore_{side}")
        return (round(tx - w[0], 3), round(ty - w[1], 3))
    def S(side):
        return next(b["head_m"] for b in bones if b["name"] == f"arm_upper_{side}")
    def off_rest(dx, dy):
        return (round(dx * Hfig, 3), round(dy * Hfig, 3))
    SR, SL = S("R"), S("L")
    t0, t1 = win(0); seg = (t1 - t0) / 4
    wave = [(round(t0 + k * seg, 3), round(t0 + (k + 1) * seg, 3),
             off_to("R", SR[0] + (0.20 if k % 2 else 0.14) * Hfig, SR[1] + 0.10 * Hfig)) for k in range(4)]
    G = {"R": wave + [win(1) + (off_to("R", SR[0] + 0.34 * Hfig, SR[1] - 0.06 * Hfig),),
                     win(2) + (off_rest(0.10, 0.03),)],
         "L": [win(2) + (off_rest(-0.10, 0.03),)]}
    bd = bs.build_bd("beatriz", sp, G, data=data, total_s=data["totalSec"]).replace("res=14", "res=24")
    (ROOT / "assets/bonedry-src/beatriz-test.bd").write_text(bd)
    out = ROOT / "assets/bonedry-src/beatriz-test.bd2d.json"
    r = subprocess.run([str(bs.BIN), "eval", "--strict", "--out", str(out),
                        str(ROOT / "assets/bonedry-src/beatriz-test.bd")],
                       cwd=ROOT, capture_output=True, text=True, timeout=270)
    print("rc=", r.returncode, "->", out)

if __name__ == "__main__":
    main()
