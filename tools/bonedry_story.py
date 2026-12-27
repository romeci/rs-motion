#!/usr/bin/env python3
"""Monta os rigs BoneDry do elenco (SVG fatiado) e exporta .bd2d.json p/ o Remotion.

Pipeline consolidado: SVG em camadas (tools/svg_character.py) -> skeleton_2d +
bind_skin_2d (pesos geodésicos) -> clips por IK/keyframes dirigidos pelas falas
(dialogo2.json: tempos + amps) -> .bd2d.json avaliado por frame em
src/components/SkinnedFigure.tsx. Saída somada ao master (nada de fatia girando:
a pele deforma por pesos, ombro/cotovelo são ossos de verdade).

Uso: python3 tools/bonedry_story.py   (requer bonedry nativo em ~/.local/bin)
"""
import json, math, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets" / "bonedry-src"
BIN = Path.home() / ".local" / "bin" / "bonedry"
D2 = json.loads((ROOT / "src" / "data" / "dialogo2.json").read_text())
TOTAL_S = D2["totalFrames"] / 30.0

def smooth01(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)

def path_from_waypoints(waypoints, t0=0.0, t1=None, step=0.1):
    """waypoints: [(t,x,y)...] -> pontos amostrados com interpolação cosseno."""
    t1 = TOTAL_S if t1 is None else t1  # total_s embutido em t1 pelo chamador
    pts = []
    t = t0
    while t <= t1 + 1e-6:
        # encontra segmento
        for i in range(len(waypoints) - 1):
            (ta, xa, ya), (tb, xb, yb) = waypoints[i], waypoints[i + 1]
            if ta <= t <= tb:
                u = 0 if tb == ta else smooth01((t - ta) / (tb - ta))
                pts.append((round(t, 3), round(xa + (xb - xa) * u, 4), round(ya + (yb - ya) * u, 4)))
                break
        else:
            pts.append((round(t, 3), round(waypoints[-1][1], 4), round(waypoints[-1][2], 4)))
        t += step
    return pts

def hand_path(bones, side, windows, total_s=None):
    """windows: [(t_start, t_end, (dx,dy) alvo relativo ao punho em repouso)].
    Retorna pontos absolutos (x,y) amostrados p/ ik_track."""
    total_s = TOTAL_S if total_s is None else total_s
    wrist = next(b["tail_m"] for b in bones if b["name"] == f"arm_fore_{side}")
    wx, wy = wrist
    wps = [(0.0, wx, wy)]
    for (ts, te, (dx, dy)) in windows:
        wps.append((ts, wx, wy))
        wps.append((ts + 0.28, wx + dx, wy + dy))
        wps.append((max(ts + 0.3, te - 0.25), wx + dx, wy + dy))
        wps.append((te, wx, wy))
    wps.append((total_s, wx, wy))
    wps.sort()
    return [(x, y) for (_t, x, y) in path_from_waypoints(wps, t1=total_s)]

def head_keys(name, spec, data=None, total_s=None):
    """Chaves de cabeça (graus) das falas do personagem + idle suave."""
    data = D2 if data is None else data
    total_s = TOTAL_S if total_s is None else total_s
    keys = []
    t = 0.0
    while t <= total_s:
        ang = math.sin(t * 0.9) * 1.3  # idle vivo
        for line in data["lines"]:
            if line["speaker"] != name:
                continue
            ls, le = line["startFrame"] / 30.0, (line["startFrame"] + line["durFrames"]) / 30.0
            if ls <= t <= le:
                f = int((t - ls) * 30)
                amp = line["amps"][min(f, len(line["amps"]) - 1)]
                ang = 1.5 + amp * 5.5 + math.sin(t * 11.0) * amp * 1.6
        keys.append((round(t, 3), round(ang, 2)))
        t += 0.12
    return keys

def sample_wrist(bones, side, windows, total_s):
    """Alvo do punho (t,x,y) amostrado 0,1s: waypoints das janelas + retorno."""
    w = next(b["tail_m"] for b in bones if b["name"] == f"arm_fore_{side}")
    wx, wy = w
    wps = [(0.0, wx, wy)]
    for _w in windows:
        ts, te, (dx, dy) = _w[:3]
        wps += [(ts, wx, wy), (ts + 0.28, wx + dx, wy + dy),
                (max(ts + 0.3, te - 0.25), wx + dx, wy + dy), (te, wx, wy)]
    wps.append((total_s, wx, wy)); wps.sort()
    out, t = [], 0.0
    while t <= total_s + 1e-6:
        for i in range(len(wps) - 1):
            (ta, xa, ya), (tb, xb, yb) = wps[i], wps[i + 1]
            if ta <= t <= tb:
                u = smooth01(0 if tb == ta else (t - ta) / (tb - ta))
                out.append((round(t, 3), xa + (xb - xa) * u, ya + (yb - ya) * u)); break
        else:
            out.append((round(t, 3), wps[-1][1], wps[-1][2]))
        t += 0.1
    return out

def ik2_deg(S, L1, L2, W, prev_E, centerx):
    """IK 2-bones em Python -> ângulos de mundo (graus) upper/fore + cotovelo.
    (ik_track do BoneDry não reproduziu repouso na nossa convenção — FK
    keyframed em ângulo de mundo é o caminho provado nas contact-sheets.)"""
    dx, dy = W[0] - S[0], W[1] - S[1]
    dist0 = math.hypot(dx, dy) or 1e-9
    d = max(abs(L1 - L2) + 0.05, min(dist0, L1 + L2 - 0.02))
    ux, uy = dx / dist0, dy / dist0
    Wc = (S[0] + ux * d, S[1] + uy * d)
    a1 = math.atan2(uy, ux)
    off = math.acos(max(-1.0, min(1.0, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))))
    best = None
    for sgn in (1, -1):
        a = a1 + sgn * off
        E = (S[0] + L1 * math.cos(a), S[1] + L1 * math.sin(a))
        score = abs(E[0] - centerx) * 2 - (math.hypot(E[0] - prev_E[0], E[1] - prev_E[1]) if prev_E else 0)
        if best is None or score > best[0]:
            best = (score, a, E)
    _, a, E = best
    return round(math.degrees(a), 2), round(math.degrees(math.atan2(Wc[1] - E[1], Wc[0] - E[0])), 2), E

def wrist_delta_at(windows, t):
    """Delta de punho (graus rel. ao antebraço) no tempo t: 4º elemento da
    janela (ts, te, (dx,dy), wrist_deg) com ataque/release suaves."""
    for w in windows:
        if len(w) < 4:
            continue
        ts, te, _d, wd = w[0], w[1], w[2], w[3]
        if ts <= t < te:
            env = smooth01((t - ts) / 0.28) * smooth01((te - t) / 0.25)
            return wd * max(0.0, min(1.0, env))
    return 0.0

def build_bd(name, spec, gestures, data=None, total_s=None, svg_name=None, extra_keys=None):
    total_s = TOTAL_S if total_s is None else total_s
    lines = []
    lines.append(f'art = load_svg("{svg_name or name}.svg", ppu=100)')
    bones = spec["bones"]
    bl = [f'bone("{b["name"]}"' + (f', parent="{b["parent"]}"' if b["parent"] else "") +
          f', head=({b["head_m"][0]}, {b["head_m"][1]}), tail=({b["tail_m"][0]}, {b["tail_m"][1]}))' for b in bones]
    lines.append(f'rig = skeleton_2d("{name}")\n  | ' + "\n  | ".join(bl))
    # sem ik_constraint/ik_track: braços via FK keyframed (ik2_deg acima)
    for part, pbones in spec["binds"].items():
        bl2 = ", ".join(f'"{b}"' for b in pbones)
        lines.append(f'  | bind_skin_2d(mesh="{part}", bones=[{bl2}], method="geodesic", res=14, mode="cor")')
    clip = [f'clip = rig\n  | animate(name="story", duration={round(total_s,3)}, fps=30, loop=false)']
    centerx = next(b["head_m"][0] for b in bones if b["name"] == "pelvis")
    for side in ("R", "L"):
        wins = gestures.get(side, [])
        sup = next(b for b in bones if b["name"] == f"arm_upper_{side}")
        sfo = next(b for b in bones if b["name"] == f"arm_fore_{side}")
        S = tuple(sup["head_m"])
        L1 = math.hypot(sup["tail_m"][0] - S[0], sup["tail_m"][1] - S[1])
        L2 = math.hypot(sfo["tail_m"][0] - sfo["head_m"][0], sfo["tail_m"][1] - sfo["head_m"][1])
        prev_E = tuple(sup["tail_m"])
        rest_w = tuple(sfo["tail_m"])
        au_rest = round(math.degrees(math.atan2(sup["tail_m"][1] - S[1], sup["tail_m"][0] - S[0])), 2)
        af_rest = round(math.degrees(math.atan2(rest_w[1] - sfo["head_m"][1], rest_w[0] - sfo["head_m"][0])), 2)
        _has_hand = any(b["name"] == f"hand_{side}" for b in bones)
        for (t, x, y) in sample_wrist(bones, side, wins, total_s):
            if math.hypot(x - rest_w[0], y - rest_w[1]) < 1e-6:
                au, af, prev_E = au_rest, af_rest, tuple(sup["tail_m"])
            else:
                au, af, prev_E = ik2_deg(S, L1, L2, (x, y), prev_E, centerx)
            clip.append(f'  | keyframe(time={t}, link="arm_upper_{side}", angle={au})')
            clip.append(f'  | keyframe(time={t}, link="arm_fore_{side}", angle={af})')
            if _has_hand:
                clip.append(f'  | keyframe(time={t}, link="hand_{side}", angle={round(af + wrist_delta_at(wins, t), 2)})')
    for (t, a) in head_keys(name, spec, data=data, total_s=total_s):
        clip.append(f'  | keyframe(time={t}, link="head", angle={round(90 + a, 2)})')
        clip.append(f'  | keyframe(time={t}, link="torso", angle={round(90 + a*0.35, 2)})')
    for link, keys in (extra_keys or {}).items():
        for (t, a) in keys:
            clip.append(f'  | keyframe(time={t}, link="{link}", angle={round(a, 2)})')
    clip.append('  | lint(swept_collision=false)')
    lines.append("\n".join(clip))
    return "\n".join(lines) + "\n"

def line_win(idx, attack=0.0):
    l = D2["lines"][idx]
    return (l["startFrame"] / 30.0 + attack, (l["startFrame"] + l["durFrames"]) / 30.0)

def main():
    gestures = {
        "ernesto": {"R": [(*line_win(0)[:1], 0, 0)], "L": []},  # placeholder substituído abaixo
    }
    # gestos por personagem: (início, fim, desloc. do punho em metros)
    G = {
        "ernesto": {
            "R": [line_win(0) + ((0.16, 0.30),), (line_win(5)[0], line_win(5)[1], (0.10, 0.06))],
            "L": [line_win(0) + ((-0.16, 0.30),)],
        },
        "beatriz": {
            "R": [(line_win(1)[0], line_win(1)[1], (0.07, 0.10)),
                  (line_win(3)[0], line_win(3)[1], (0.36, 0.26)),
                  (line_win(6)[0] + 1.2, line_win(6)[1] + 0.5, (0.30, 0.52))],
            "L": [],
        },
        "lia": {
            "R": [(line_win(2)[0], line_win(2)[1], (0.08, 0.52)),
                  (line_win(4)[0], line_win(4)[1], (0.32, 0.24)),
                  (line_win(6)[0] + 1.4, line_win(6)[1] + 0.5, (0.26, 0.46))],
            "L": [(line_win(4)[0], line_win(4)[1], (-0.10, 0.20))],
        },
    }
    # normaliza janelas p/ (t0, t1, (dx,dy))
    def W(spec):
        return [(w[0], w[1], w[2]) for w in spec]
    G = {k: {s: W(v) for s, v in d.items()} for k, d in G.items()}
    for name in ("beatriz", "ernesto", "lia"):
        spec = json.loads((SRC / f"{name}.bones.json").read_text())
        bd = build_bd(name, spec, G[name])
        (SRC / f"{name}.bd").write_text(bd)
        r = subprocess.run([str(BIN), "eval", "--strict", "--out", str(SRC / f"{name}.bd2d.json"),
                            "--out", f"/tmp/{name}_sheet.png", str(SRC / f"{name}.bd")],
                           cwd=ROOT, capture_output=True, text=True, timeout=300)
        print(name, "rc=", r.returncode, (r.stdout + r.stderr).strip().splitlines()[-1:] )
    # cachorro: rig simples + rabo/cabeça
    dog_bd = build_dog()
    (SRC / "bidu.bd").write_text(dog_bd)
    r = subprocess.run([str(BIN), "eval", "--strict", "--out", str(SRC / "bidu.bd2d.json"),
                        "--out", "/tmp/bidu_sheet.png", str(SRC / "bidu.bd")],
                       cwd=ROOT, capture_output=True, text=True, timeout=300)
    print("bidu rc=", r.returncode, (r.stdout + r.stderr).strip().splitlines()[-1:])

def build_dog():
    spec = json.loads((SRC / "bidu.bones.json").read_text())
    lines = ['art = load_svg("bidu.svg", ppu=100)', 'rig = skeleton_2d("bidu")']
    bl = []
    for b in spec["bones"]:
        par = f', parent="{b["parent"]}"' if b["parent"] else ""
        bl.append(f'bone("{b["name"]}"{par}, head=({b["head_m"][0]}, {b["head_m"][1]}), tail=({b["tail_m"][0]}, {b["tail_m"][1]}))')
    lines.append("  | " + "\n  | ".join(bl))
    for part, pb in spec["binds"].items():
        bl2 = ", ".join(f'"{x}"' for x in pb)
        lines.append(f'  | bind_skin_2d(mesh="{part}", bones=[{bl2}], method="geodesic", res=12, mode="cor")')
    clip = [f'clip = rig\n  | animate(name="story", duration={round(TOTAL_S,3)}, fps=30, loop=false)']
    reveal = D2["lines"][4]["startFrame"] / 30.0
    t = 0.0
    while t <= TOTAL_S:
        excited = t >= reveal - 1.0
        wag = math.sin(t * (2 * math.pi * (2.2 if excited else 0.8))) * (24 if excited else 9)
        clip.append(f'  | keyframe(time={round(t,3)}, link="tail_1", angle={round(wag,2)})')
        ht = 7.0 if 6.0 < t < reveal else (-3.0 if excited else 0.0)
        clip.append(f'  | keyframe(time={round(t,3)}, link="head", angle={round(90 + ht + math.sin(t*0.9)*1.5,2)})')
        t += 0.08
    clip.append('  | lint(swept_collision=false)')
    lines.append("\n".join(clip))
    return "\n".join(lines) + "\n"

if __name__ == "__main__":
    main()

def postprocess_world(bd2d_path):
    """Converte tracks de ossos KEYFRAMED (head/torso/tail_1) de local p/ mundo.

    Fato empírico (experimento kf_test): keyframe() grava o ângulo cru (local),
    ossos sem chave/Ik gravam mundo. Mundo = pai_mundo - track + restLocal,
    onde restLocal = repouso_mundo(osso) - repouso_mundo(pai). Posições já vêm mundo.
    """
    import math as _m
    d = json.loads(Path(bd2d_path).read_text())
    rig, clip = d["rig"], d["clip"]
    links = {l["name"]: l for l in rig["links"]}
    parent = {}
    for j in rig["joints"]:
        parent[rig["links"][j["child"]]["name"]] = rig["links"][j["parent"]]["name"]
    def rest_ang(name):
        r = links[name]["rest_world"]["rot"]
        return _m.atan2(r["s"], r["c"])
    KEY = {"head", "torso", "tail_1"}
    world_ang = {}
    def compute(name, fi):
        if (name, fi) in world_ang:
            return world_ang[(name, fi)]
        tr = next(t for t in clip["link_tracks"] if t["link_name"] == name)
        raw = tr["angles"][fi]
        if name in KEY and name in parent:
            par = parent[name]
            rest_local = rest_ang(name) - rest_ang(par)
            val = compute(par, fi) - raw + rest_local
        else:
            val = raw
        world_ang[(name, fi)] = val
        return val
    for t in clip["link_tracks"]:
        if t["link_name"] in KEY:
            n_frames = len(t["angles"])
            t["angles"] = [round(compute(t["link_name"], fi), 6) for fi in range(n_frames)]
    Path(bd2d_path).write_text(json.dumps(d))
    print(f"world-convertido: {bd2d_path}")
