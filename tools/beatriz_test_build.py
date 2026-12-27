#!/usr/bin/env python3
"""Build do clip-teste da Beatriz (1 personagem): FK keyframed em TODOS os
joints — ombro/cotovelo/punho, quadril/joelho/tornozelo, cabeça/torso/pelve.
Gestos: aceno com punho oscilando (fala 0), apontar (fala 1), duas mãos +
marcha no lugar com joelho/tornozelo/pelve (fala 2).
Alvos em frações da altura da figura (H do bones.json)."""
import importlib.util, json, math, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
_spec = importlib.util.spec_from_file_location("bs", ROOT / "tools" / "bonedry_story.py")
bs = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(bs)

def gait_keys(bones, t0, t1, period=0.75):
    """Marcha frontal no lugar (FK angular, graus de mundo): tesoura das
    coxas ±9°, joelho dobra na fase de balanço, pé achata no apoio e
    descola a ponta no impulso; pelve balança ±2,5°."""
    def rest(name):
        b = next(x for x in bones if x["name"] == name)
        return math.degrees(math.atan2(b["tail_m"][1] - b["head_m"][1], b["tail_m"][0] - b["head_m"][0]))
    keys = {k: [] for k in ("pelvis", "leg_upper_L", "leg_upper_R", "shin_L", "shin_R", "foot_L", "foot_R")}
    t = t0
    while t <= t1 + 1e-9:
        env = max(0.0, min(1.0, (t - t0) / 0.4, (t1 - t) / 0.4))
        env = env * env * (3 - 2 * env)
        ph_R = 2 * math.pi * (t - t0) / period
        keys["pelvis"].append((round(t, 3), rest("pelvis") + 2.5 * math.sin(ph_R) * env))
        for side, ph0 in (("R", 0.0), ("L", math.pi)):
            sgn = 1 if side == "R" else -1
            ph = ph_R + ph0
            swing = math.sin(ph)
            lift = max(0.0, math.sin(ph + 1.1))
            push = max(0.0, math.sin(ph - 2.0))
            thigh_w = rest(f"leg_upper_{side}") + 4.5 * swing * env
            shin_w = thigh_w - sgn * 14 * lift * env
            foot_w = rest(f"foot_{side}") - (4.5 * swing - sgn * 14 * lift) * 0.35 * env - sgn * 10 * push * env
            keys[f"leg_upper_{side}"].append((round(t, 3), thigh_w))
            keys[f"shin_{side}"].append((round(t, 3), shin_w))
            keys[f"foot_{side}"].append((round(t, 3), foot_w))
        t += 0.1
    return keys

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
             off_to("R", SR[0] + (0.20 if k % 2 else 0.14) * Hfig, SR[1] + 0.10 * Hfig),
             18 if k % 2 else -18) for k in range(4)]
    G = {"R": wave + [win(1) + (off_to("R", SR[0] + 0.34 * Hfig, SR[1] - 0.06 * Hfig), 0),
                     win(2) + (off_rest(0.10, 0.03), 12)],
         "L": [win(2) + (off_rest(-0.10, 0.03), -12)]}
    g0, g1 = win(2)
    extra = gait_keys(bones, g0, g1)
    bd = bs.build_bd("beatriz", sp, G, data=data, total_s=data["totalSec"], extra_keys=extra).replace("res=14", "res=48")
    (ROOT / "assets/bonedry-src/beatriz-test.bd").write_text(bd)
    out = ROOT / "assets/bonedry-src/beatriz-test.bd2d.json"
    r = subprocess.run([str(bs.BIN), "eval", "--strict", "--out", str(out),
                        str(ROOT / "assets/bonedry-src/beatriz-test.bd")],
                       cwd=ROOT, capture_output=True, text=True, timeout=270)
    print("rc=", r.returncode, "->", out)
    if r.returncode:
        print((r.stdout + r.stderr)[-1200:])

if __name__ == "__main__":
    main()
