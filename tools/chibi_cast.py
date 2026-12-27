#!/usr/bin/env python3
"""Elenco chibi AUTORADO v3 (mesmo padrão da Beatriz): Ernesto (velho),
Clara (mulher adulta) e Bidu (gato sentado). Formas Bézier por peça + FK
(osso) — sem malha, sem foto. Humanos reusam os landmarks/ossos da Beatriz
(640x900) p/ o ChibiFigure genérico; o gato tem rig próprio (corpo sentado).
Saídas: assets/chibi/{ernesto,clara,bidu}-rig.json + .svg (preview)."""
import json, math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "chibi"
W, Himg, CX = 640, 900, 320
INK = "#33231B"
NECK_Y, WAIST_Y, HIP_Y, KNEE_Y, ANKLE_Y = 430, 575, 605, 725, 822
SH = {"L": (228, 482), "R": (412, 482)}
EL = {"L": (196, 596), "R": (444, 596)}
WR = {"L": (188, 662), "R": (452, 662)}
TIP = {"L": (186, 708), "R": (454, 708)}
HIPX = {"L": 268, "R": 372}
KNEEX = {"L": 260, "R": 380}
ANKX = {"L": 258, "R": 382}
TOE = {"L": (206, 866), "R": (434, 866)}
EYE = {"L": (CX - 92, 284), "R": (CX + 92, 284)}


def ellipse(cx, cy, rx, ry):
    kx, ky = 0.5523 * rx, 0.5523 * ry
    return (f"M {cx - rx:.1f} {cy:.1f} C {cx - rx:.1f} {cy - ky:.1f} {cx - kx:.1f} {cy - ry:.1f} {cx:.1f} {cy - ry:.1f} "
            f"C {cx + kx:.1f} {cy - ry:.1f} {cx + rx:.1f} {cy - ky:.1f} {cx + rx:.1f} {cy:.1f} "
            f"C {cx + rx:.1f} {cy + ky:.1f} {cx + kx:.1f} {cy + ry:.1f} {cx:.1f} {cy + ry:.1f} "
            f"C {cx - kx:.1f} {cy + ry:.1f} {cx - rx:.1f} {cy + ky:.1f} {cx - rx:.1f} {cy:.1f} Z")


def circle(cx, cy, r):
    return ellipse(cx, cy, r, r)


def limb(x1, y1, x2, y2, w1, w2, bend=6):
    dx, dy = x2 - x1, y2 - y1
    L = max(1e-6, math.hypot(dx, dy)); ux, uy = -dy / L, dx / L
    mx, my = (x1 + x2) / 2, (y1 + y2) / 2
    c1 = (mx + ux * (w1 + bend), my + uy * (w1 + bend))
    c2 = (mx - ux * (w2 + bend), my - uy * (w2 + bend))
    p1 = (x1 + ux * w1, y1 + uy * w1); p2 = (x2 + ux * w2, y2 + uy * w2)
    p3 = (x2 - ux * w2, y2 - uy * w2); p4 = (x1 - ux * w1, y1 - uy * w1)
    return (f"M {p1[0]:.1f} {p1[1]:.1f} Q {c1[0]:.1f} {c1[1]:.1f} {p2[0]:.1f} {p2[1]:.1f} "
            f"Q {x2 + dx / L * w2:.1f} {y2 + dy / L * w2:.1f} {p3[0]:.1f} {p3[1]:.1f} "
            f"Q {c2[0]:.1f} {c2[1]:.1f} {p4[0]:.1f} {p4[1]:.1f} "
            f"Q {x1 - dx / L * w1:.1f} {y1 - dy / L * w1:.1f} {p1[0]:.1f} {p1[1]:.1f} Z")


def lerp(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


class Rig:
    def __init__(self):
        self.parts = []

    def P(self, pid, d, fill, bone, sw=5.0, sc=INK, opacity=1):
        self.parts.append({"id": pid, "d": d, "fill": fill, "bone": bone,
                            "sw": sw, "sc": sc, "op": opacity})


def human_bones():
    def ang(a, b):
        return round(math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])), 3)
    defs = [("pelvis", None, (CX, HIP_Y), (CX, WAIST_Y)),
            ("torso", "pelvis", (CX, WAIST_Y), (CX, NECK_Y)),
            ("head", "torso", (CX, NECK_Y), (CX, 92))]
    for s in ("L", "R"):
        defs += [(f"arm_upper_{s}", "torso", SH[s], EL[s]),
                 (f"arm_fore_{s}", f"arm_upper_{s}", EL[s], WR[s]),
                 (f"hand_{s}", f"arm_fore_{s}", WR[s], TIP[s]),
                 (f"leg_upper_{s}", "pelvis", (HIPX[s], HIP_Y), (KNEEX[s], KNEE_Y)),
                 (f"shin_{s}", f"leg_upper_{s}", (KNEEX[s], KNEE_Y), (ANKX[s], ANKLE_Y)),
                 (f"foot_{s}", f"shin_{s}", (ANKX[s], ANKLE_Y), TOE[s])]
    return {n: {"parent": p, "x": a[0], "y": a[1], "rest": ang(a, b),
                "len": round(math.hypot(b[0] - a[0], b[1] - a[1]), 2)} for n, p, a, b in defs}


def transform_rig(rig: Rig, bones, s, ax=320.0, ay=881.0, dy=0.0):
    """Escala uniforme das peças+ossos em torno de (ax, ay) — usados p/
    criança (0,72) e gato (0,59) manterem a base dos pés alinhada."""
    import re
    pat = re.compile(r"-?\d+\.?\d*")
    for p in rig.parts:
        toks = pat.findall(p["d"])
        assert len(toks) % 2 == 0, p["id"]
        vals = [float(t) for t in toks]
        out = []
        for i in range(0, len(vals), 2):
            out.append(f"{ax + (vals[i] - ax) * s:.1f}")
            out.append(f"{ay + (vals[i + 1] - ay) * s + dy:.1f}")
        it = iter(out)
        p["d"] = pat.sub(lambda _m: next(it), p["d"])
        if p["sw"]:
            p["sw"] = round(p["sw"] * s, 2)
    for b in bones.values():
        b["x"] = round(ax + (b["x"] - ax) * s, 2)
        b["y"] = round(ay + (b["y"] - ay) * s + dy, 2)
        b["len"] = round(b["len"] * s, 2)
    return rig, bones


def rig_bbox(rig):
    import re
    xs, ys = [], []
    for p in rig.parts:
        v = [float(t) for t in re.findall(r"-?\d+\.?\d*", p["d"])]
        xs += v[0::2]; ys += v[1::2]
    return min(xs), min(ys), max(xs), max(ys)


def save(name, rig: Rig, bones, mouth):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {Himg}">' + "".join(
        f'<path id="{p["id"]}" d="{p["d"]}" fill="{p["fill"]}" '
        + (f'stroke="{p["sc"]}" stroke-width="{p["sw"]}" stroke-linejoin="round" stroke-linecap="round"' if p["sw"] else 'stroke="none"')
        + (f' opacity="{p["op"]}"' if p["op"] != 1 else "") + "/>"
        for p in rig.parts) + "</svg>"
    out_parts = [{"id": p["id"], "d": p["d"], "fill": p["fill"], "bone": p["bone"],
                  "strokeWidth": p["sw"], "strokeColor": p["sc"], "opacity": p["op"]} for p in rig.parts]
    out = {"w": W, "h": Himg, "stroke": INK, "parts": out_parts, "bones": bones,
           "mouthStates": mouth, "landmarks": {}}
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{name}-rig.json").write_text(json.dumps(out, ensure_ascii=False))
    (OUT / f"{name}.svg").write_text(svg)
    print(f"{name}: {len(rig.parts)} peças, {len(bones)} ossos")


MOUTH = {"closed": ["mouth_closed"], "open": ["mouth_open", "tongue_open"],
         "big": ["mouth_big", "teeth_big", "tongue_big"]}


def mouth_parts(r, cy=394):
    r.P("mouth_closed", f"M 292 {cy} Q 320 {cy + 14} 348 {cy}", "#8E2F38", "head", 5)
    r.P("mouth_open", f"M 292 {cy - 2} Q 320 {cy + 8} 348 {cy - 2} Q 346 {cy + 24} 320 {cy + 28} Q 294 {cy + 24} 292 {cy - 2} Z", "#8E2F38", "head", 0)
    r.P("tongue_open", f"M 304 {cy + 16} Q 320 {cy + 30} 336 {cy + 16} Q 320 {cy + 22} 304 {cy + 16} Z", "#F28B9A", "head", 0)
    r.P("mouth_big", f"M 282 {cy - 4} Q 320 {cy + 8} 358 {cy - 4} Q 356 {cy + 36} 320 {cy + 44} Q 284 {cy + 36} 282 {cy - 4} Z", "#8E2F38", "head", 0)
    r.P("teeth_big", f"M 292 {cy} Q 320 {cy + 10} 348 {cy} Q 346 {cy + 12} 320 {cy + 14} Q 294 {cy + 12} 292 {cy} Z", "#FFFFFF", "head", 0)
    r.P("tongue_big", f"M 302 {cy + 26} Q 320 {cy + 42} 338 {cy + 26} Q 320 {cy + 34} 302 {cy + 26} Z", "#F28B9A", "head", 0)


def legs(r, skin, shoe, leg_fill=None):
    lf = leg_fill or skin
    for side, sgn in (("L", -1), ("R", 1)):
        r.P(f"leg_upper_{side}", limb(HIPX[side], HIP_Y - 16, KNEEX[side], KNEE_Y + 8, 24, 19, 4), lf, f"leg_upper_{side}", 0)
        r.P(f"shin_{side}", limb(KNEEX[side], KNEE_Y - 6, ANKX[side], ANKLE_Y + 16, 19, 16, 4), lf if leg_fill else skin, f"shin_{side}", 0)
        sx = ANKX[side] + sgn * 8
        r.P(f"shoe_{side}",
            f"M {sx - 54} 854 C {sx - 56} 830 {sx - 30} 820 {sx + 6} 822 C {sx + 38} 824 {sx + 56} 838 {sx + 54} 856 "
            f"C {sx + 40} 874 {sx - 30} 876 {sx - 46} 866 C {sx - 56} 860 {sx - 54} 854 Z", shoe, f"foot_{side}")
        r.P(f"sole_{side}", ellipse(sx, 868, 48, 13), "#3A2415", f"foot_{side}", 0)


def arms(r, upper_fill, fore_fill, sleeve_fill=None, hand_fill="#FFCFB0"):
    for side, sgn in (("L", -1), ("R", 1)):
        s_, e_, w_, t_ = SH[side], EL[side], WR[side], TIP[side]
        r.P(f"arm_upper_{side}", limb(lerp(s_, e_, 0.08)[0], lerp(s_, e_, 0.08)[1], lerp(e_, w_, 0.20)[0], lerp(e_, w_, 0.20)[1], 21, 17, 5), upper_fill, f"arm_upper_{side}", 0)
        if sleeve_fill:
            mx, my = lerp(s_, e_, 0.32)
            r.P(f"sleeve_{side}", limb(s_[0], s_[1] - 10, mx + sgn * 4, my + 6, 27, 22, 5), sleeve_fill, f"arm_upper_{side}")
        r.P(f"arm_fore_{side}", limb(lerp(e_, w_, -0.16)[0], lerp(e_, w_, -0.16)[1], lerp(w_, t_, 0.36)[0], lerp(w_, t_, 0.36)[1], 17, 14, 5), fore_fill, f"arm_fore_{side}", 0)
        hx, hy = lerp(w_, t_, 0.42)
        r.P(f"hand_{side}",
            f"M {hx - 24} {hy - 6} C {hx - 26} {hy - 26} {hx - 8} {hy - 36} {hx + 12} {hy - 30} "
            f"C {hx + 26} {hy - 22} {hx + 28} {hy + 4} {hx + 18} {hy + 20} "
            f"C {hx + 8} {hy + 34} {hx - 14} {hy + 34} {hx - 22} {hy + 18} "
            f"C {hx - 34} {hy + 14} {hx - 36} {hy - 2} {hx - 24} {hy - 6} Z", hand_fill, f"hand_{side}", 0)


def face_base(r, skin, iris, blush=True, eye_rx=52, eye_ry=58, iris_r=37, lash=True):
    for side, sgn in (("L", -1), ("R", 1)):
        r.P(f"ear_{side}", ellipse(CX + sgn * 176, 294, 21, 30), skin, "head")
    r.P("face",
        "M 320 52 C 422 52 494 128 496 234 C 498 332 444 412 360 434 C 338 440 302 440 280 434 "
        "C 196 412 142 332 144 234 C 146 128 218 52 320 52 Z", skin, "head")
    for side, sgn in (("L", -1), ("R", 1)):
        ex, ey = EYE[side]
        r.P(f"sclera_{side}", ellipse(ex, ey, eye_rx, eye_ry), "#FFFFFF", "head", 4.5)
        r.P(f"iris_{side}", circle(ex, ey, iris_r), iris, "head", 0)
        r.P(f"pupil_{side}", circle(ex, ey, iris_r * 0.57), "#14100E", "head", 0)
        r.P(f"spark_{side}", circle(ex - 12, ey - 15, 10), "#FFFFFF", "head", 0)
        r.P(f"spark2_{side}", circle(ex + 13, ey + 12, 4.5), "#FFFFFF", "head", 0)
        if lash:
            r.P(f"lash_{side}", f"M {ex - sgn * 46} {ey - 26} Q {ex - sgn * 12} {ey - 58} {ex + sgn * 34} {ey - 42}", "none", "head", 7)
        if blush:
            r.P(f"blush_{side}", ellipse(CX + sgn * 110, 354, 31, 18), "#F6A79B", "head", 0, 0.85)


# ---------------------------------------------------------------- ERNESTO
def ernesto():
    skin, gray, shirt, pants = "#E8B48C", "#B8B4AC", "#8A5A2B", "#2A2A3A"
    r = Rig()
    legs(r, skin, "#4A2E1F", leg_fill=pants)
    r.P("neck", limb(CX, 418, CX, 492, 23, 23, 0), skin, "torso", 0)
    r.P("neck_shadow", ellipse(CX, 448, 30, 12), "#D89A68", "torso", 0)
    # calça (pelve) + camisa (torso) com gola e botões
    r.P("pants", "M 228 566 C 220 620 214 664 226 706 Q 320 722 414 706 C 426 664 420 620 412 566 Q 320 590 228 566 Z", pants, "pelvis")
    r.P("bodice", "M 228 486 Q 320 452 412 486 C 424 536 430 572 428 606 Q 320 630 212 606 C 210 572 216 536 228 486 Z", shirt, "torso")
    r.P("collar", "M 282 470 Q 320 496 358 470 L 344 448 Q 320 462 296 448 Z", "#EDE4D3", "torso")
    for i, by in enumerate((522, 556, 590)):
        r.P(f"button_{i}", circle(CX, by, 7), "#3A2415", "torso", 0)
    face_base(r, skin, "#5B4A35", blush=False, eye_rx=40, eye_ry=44, iris_r=29, lash=False)
    # sobrancelhas grossas cinzas + ruguinhas da testa
    for side, sgn in (("L", -1), ("R", 1)):
        ex, ey = EYE[side]
        r.P(f"brow_{side}", f"M {ex - sgn * 44} {ey - 72} Q {ex} {ey - 86} {ex + sgn * 44} {ey - 76}", "#8C8578", "head", 13)
    for i, ry in enumerate((188, 206)):
        r.P(f"wrinkle_{i}", f"M 262 {ry} Q 320 {ry - 10} 378 {ry}", "#C98A5B", "head", 4)
    # óculos redondos + ponte + hastes
    for side, sgn in (("L", -1), ("R", 1)):
        ex, ey = EYE[side]
        r.P(f"glass_{side}", ellipse(ex, ey, 64, 62), "none", "head", 6, "#241A12")
    r.P("glass_bridge", "M 292 282 Q 320 272 348 282", "none", "head", 6, "#241A12")
    # nariz maior + bigode cinza
    r.P("nose", "M 312 330 Q 330 348 318 360", "#C97F52", "head", 4.5)
    r.P("mustache", "M 320 382 C 304 368 278 368 272 380 C 268 392 286 400 306 398 C 314 397 318 392 320 388 C 322 392 326 397 334 398 C 354 400 372 392 368 380 C 362 368 336 368 320 382 Z", gray, "head")
    mouth_parts(r, cy=406)
    # cabelo curto cinza: topo ralo (entradas altas) + laterais
    r.P("hair_front",
        "M 158 212 C 162 104 228 34 320 30 C 412 34 478 104 482 212 C 450 150 416 118 378 118 "
        "C 384 96 362 78 332 84 C 326 85 314 85 308 84 C 278 78 256 96 262 118 C 224 118 190 150 158 212 Z",
        gray, "head")
    for side, sgn in (("L", -1), ("R", 1)):
        cx = CX + sgn * 184
        r.P(f"hair_side_{side}",
            f"M {cx - sgn * 20} 176 C {cx - sgn * 34} 224 {cx - sgn * 30} 252 {cx - sgn * 16} 272 "
            f"C {cx - sgn * 6} 280 {cx + sgn * 12} 278 {cx + sgn * 18} 260 C {cx + sgn * 16} 224 {cx + sgn * 10} 198 {cx - sgn * 2} 186 "
            f"C {cx - sgn * 10} 174 {cx - sgn * 14} 172 {cx - sgn * 20} 176 Z", gray, "head")
    arms(r, shirt, shirt, hand_fill=skin)  # manga longa da camisa segue o braço; mão de pele
    save("ernesto", r, human_bones(), MOUTH)


# ------------------------------------------------------------------- CLARA
def clara():
    skin, hair, hair_l, dress = "#F2C49B", "#1E1A16", "#4A3A30", "#B84A6B"
    r = Rig()
    # cabelo de fundo longo + coque
    r.P("hair_back",
        "M 320 26 C 448 26 538 126 546 284 C 550 386 530 476 484 526 C 458 556 420 552 398 528 "
        "C 386 514 374 516 362 528 C 330 556 310 556 278 528 C 266 516 254 514 242 528 "
        "C 220 552 182 556 156 526 C 110 476 90 386 94 284 C 102 126 192 26 320 26 Z", hair, "torso")
    r.P("bun", circle(CX, 44, 40), hair, "head")
    r.P("bun_shine", ellipse(CX - 12, 32, 22, 10), hair_l, "head", 0)
    legs(r, skin, "#241A12")
    r.P("neck", limb(CX, 418, CX, 492, 23, 23, 0), skin, "torso", 0)
    r.P("neck_shadow", ellipse(CX, 448, 30, 12), "#E0A878", "torso", 0)
    r.P("skirt", "M 224 566 C 212 618 198 662 184 702 Q 320 726 456 702 C 442 662 428 618 416 566 Q 320 588 224 566 Z", dress, "pelvis")
    r.P("bodice", "M 232 486 Q 320 454 408 486 C 416 528 422 560 426 594 Q 320 618 214 594 C 218 560 224 528 232 486 Z", dress, "torso")
    r.P("belt", "M 216 584 Q 320 608 424 584 L 426 604 Q 320 628 214 604 Z", "#5C2434", "torso")
    r.P("collar", ellipse(CX, 472, 52, 20), "#FFFFFF", "torso")
    face_base(r, skin, "#3A2415", blush=True)
    for side, sgn in (("L", -1), ("R", 1)):
        cx = CX + sgn * 186
        r.P(f"hair_lock_{side}",
            f"M {cx - sgn * 30} 150 C {cx - sgn * 58} 240 {cx - sgn * 60} 360 {cx - sgn * 44} 470 "
            f"C {cx - sgn * 30} 528 {cx + sgn * 8} 556 {cx + sgn * 34} 540 C {cx + sgn * 46} 528 {cx + sgn * 34} 500 "
            f"C {cx + sgn * 22} 420 {cx + sgn * 26} 280 {cx + sgn * 6} 190 C {cx - sgn * 2} 162 {cx - sgn * 16} 146 {cx - sgn * 30} 150 Z",
            hair, "head")
        r.P(f"lock_shine_{side}", ellipse(cx + sgn * 14, 300, 13, 74), hair_l, "head", 0)
        r.P(f"earring_{side}", circle(CX + sgn * 178, 330, 9), "#E8B84B", "head", 0)
        ex, ey = EYE[side]
        r.P(f"brow_{side}", f"M {ex - sgn * 40} {ey - 78} Q {ex} {ey - 94} {ex + sgn * 42} {ey - 82}", hair, "head", 7)
    # franja lateral varrida (coque baixo de salão)
    r.P("hair_front",
        "M 152 216 C 154 116 224 40 320 36 C 416 40 486 116 488 216 "
        "C 440 158 380 138 316 148 C 258 157 200 176 152 216 Z", hair, "head")
    r.P("fringe_shine",
        "M 210 96 C 250 64 310 54 360 66 C 316 84 258 98 220 122 C 202 132 196 112 210 96 Z", hair_l, "head", 0)
    r.P("nose", "M 315 334 Q 325 345 319 354", "#D98E63", "head", 4)
    mouth_parts(r)
    arms(r, skin, skin, sleeve_fill=dress, hand_fill=skin)
    save("clara", r, human_bones(), MOUTH)


# -------------------------------------------------------------------- LIA
def lia():
    """Criança de 7 anos: 72% da altura adulta (transform no fim), maria-
    chiquinhas, franja reta, vestido rosa do registro."""
    skin, hair, hair_l, dress = "#F2C49B", "#6B4226", "#96684A", "#E5738C"
    r = Rig()
    r.P("hair_back",
        "M 320 26 C 448 26 538 126 546 284 C 550 386 530 476 484 526 C 458 556 420 552 398 528 "
        "C 386 514 374 516 362 528 C 330 556 310 556 278 528 C 266 516 254 514 242 528 "
        "C 220 552 182 556 156 526 C 110 476 90 386 94 284 C 102 126 192 26 320 26 Z", hair, "torso")
    legs(r, skin, "#C2455C")
    r.P("neck", limb(CX, 418, CX, 492, 23, 23, 0), skin, "torso", 0)
    r.P("neck_shadow", ellipse(CX, 448, 30, 12), "#E0A878", "torso", 0)
    r.P("skirt", "M 224 566 C 212 618 198 662 184 702 Q 320 726 456 702 C 442 662 428 618 416 566 Q 320 588 224 566 Z", dress, "pelvis")
    r.P("bodice", "M 232 486 Q 320 454 408 486 C 416 528 422 560 426 594 Q 320 618 214 594 C 218 560 224 528 232 486 Z", dress, "torso")
    r.P("belt", "M 216 584 Q 320 608 424 584 L 426 604 Q 320 628 214 604 Z", "#A34A63", "torso")
    r.P("collar", ellipse(CX, 472, 52, 20), "#FFFFFF", "torso")
    face_base(r, skin, "#6B4226", blush=True, eye_rx=54, eye_ry=60, iris_r=40)
    for side, sgn in (("L", -1), ("R", 1)):
        # maria-chiquinhas: buquê lateral + lacinho
        r.P(f"pigtail_{side}", ellipse(CX + sgn * 188, 258, 42, 82), hair, "head")
        r.P(f"pigtail_tip_{side}", ellipse(CX + sgn * 188, 332, 26, 30), hair, "head", 0)
        r.P(f"tie_{side}", circle(CX + sgn * 172, 176, 14), "#E84B6B", "head")
        r.P(f"tie2_{side}", circle(CX + sgn * 196, 168, 11), "#E84B6B", "head", 0)
        ex, ey = EYE[side]
        r.P(f"brow_{side}", f"M {ex - sgn * 38} {ey - 80} Q {ex} {ey - 92} {ex + sgn * 40} {ey - 84}", hair, "head", 6)
    # franja reta de criança
    r.P("hair_front",
        "M 152 208 C 154 112 224 40 320 36 C 416 40 486 112 488 208 "
        "C 420 168 220 168 152 208 Z", hair, "head")
    r.P("fringe_shine", "M 220 92 C 260 62 318 54 364 66 C 318 82 264 96 228 118 C 210 128 206 106 220 92 Z", hair_l, "head", 0)
    r.P("nose", "M 315 334 Q 325 345 319 354", "#D98E63", "head", 4)
    mouth_parts(r)
    arms(r, skin, skin, sleeve_fill=dress, hand_fill=skin)
    rig2, bones2 = transform_rig(r, human_bones(), 0.72)
    save("lia", rig2, bones2, MOUTH)


# -------------------------------------------------------------------- BIDU
def bidu():
    fur, fur_d, cream, pink = "#E8933C", "#C46A1B", "#FBE8C8", "#F2A0A0"
    r = Rig()
    def ang(a, b):
        return round(math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])), 3)
    def bone(n, p, a, b):
        return (n, p, a, b, {"parent": p, "x": a[0], "y": a[1], "rest": ang(a, b),
                             "len": round(math.hypot(b[0] - a[0], b[1] - a[1]), 2)})
    bones = dict()
    for n, p, a, b, d in [
        bone("body", None, (320, 700), (320, 560)),          # raiz: sentada
        bone("head", "body", (320, 560), (320, 400)),        # pescoço
        bone("tail", "body", (452, 742), (562, 796)),        # rabo no chão à direita
        bone("paw_R", "body", (392, 704), (392, 796)),       # patinha dianteira dir.
        bone("paw_L", "body", (248, 704), (248, 796)),       # patinha dianteira esq.
    ]:
        bones[n] = d
    # rabo (atrás do corpo) com faixa escura na ponta
    r.P("tail", limb(452, 742, 562, 796, 30, 24, 10), fur, "tail")
    r.P("tail_tip", ellipse(545, 790, 26, 22), fur_d, "tail", 0)
    # patas traseiras sentadas (laterais na base) + corpo pêra
    for side, sgn in (("L", -1), ("R", 1)):
        r.P(f"hindpaw_{side}", ellipse(CX + sgn * 168, 772, 62, 34), fur, "body")
        r.P(f"toe_{side}", circle(CX + sgn * 150, 758, 7), fur_d, "body", 0)
    r.P("body",
        "M 320 548 C 420 548 482 640 486 736 C 488 792 446 822 320 822 C 194 822 152 792 154 736 "
        "C 158 640 220 548 320 548 Z", fur, "body")
    r.P("chest", ellipse(CX, 700, 86, 108), cream, "body", 0)
    # patinhas dianteiras (a direita levanta no aceno)
    for side, sgn in (("L", -1), ("R", 1)):
        jx = CX + sgn * 72
        r.P(f"pawleg_{side}", limb(jx, 704, jx, 792, 26, 24, 3), fur, f"paw_{side}", 0)
        r.P(f"paw_{side}", ellipse(jx, 798, 34, 22), cream, f"paw_{side}")
    # cabeça: orelhas triangulares, rosto, focinho
    for side, sgn in (("L", -1), ("R", 1)):
        ex = CX + sgn * 132
        r.P(f"ear_{side}",
            f"M {ex - sgn * 62} 268 L {ex + sgn * 6} 128 L {ex + sgn * 66} 252 "
            f"C {ex + sgn * 40} 282 {ex - sgn * 34} 288 {ex - sgn * 62} 268 Z", fur, "head")
        r.P(f"ear_in_{side}",
            f"M {ex - sgn * 34} 250 L {ex + sgn * 2} 170 L {ex + sgn * 38} 242 "
            f"C {ex + sgn * 18} 262 {ex - sgn * 16} 264 {ex - sgn * 34} 250 Z", pink, "head", 0)
    r.P("cheek_l", ellipse(CX - 118, 452, 44, 30), "#F6B98A", "head", 0)
    r.P("cheek_r", ellipse(CX + 118, 452, 44, 30), "#F6B98A", "head", 0)
    r.P("head", ellipse(CX, 412, 196, 172), fur, "head")
    r.P("muzzle", ellipse(CX, 486, 96, 62), cream, "head", 0)
    for i, dx in enumerate((-52, 0, 52)):  # listras da testa
        r.P(f"stripe_{i}", f"M {CX + dx - 8} 272 Q {CX + dx} 296 {CX + dx + 8} 272", fur_d, "head", 9)
    # (sem listras na bochecha: competiam com os bigodes)
    # olhos verdes grandes (pupila vertical) + brilhos
    for side, sgn in (("L", -1), ("R", 1)):
        ex, ey = CX + sgn * 88, 402
        r.P(f"eye_{side}", ellipse(ex, ey, 44, 54), "#57B368", "head", 4.5)
        r.P(f"pupil_{side}", ellipse(ex, ey, 11, 34), "#14100E", "head", 0)
        r.P(f"spark_{side}", circle(ex - 13, ey - 18, 10), "#FFFFFF", "head", 0)
        r.P(f"spark2_{side}", circle(ex + 12, ey + 16, 4.5), "#FFFFFF", "head", 0)
        r.P(f"lid_{side}", f"M {ex - sgn * 40} {ey - 38} Q {ex} {ey - 60} {ex + sgn * 40} {ey - 38}", fur_d, "head", 7)
    # nariz + focinho: boca em ω (fechada), aberta, miado grande
    r.P("nose", "M 306 458 Q 320 450 334 458 Q 332 476 320 480 Q 308 476 306 458 Z", "#E86A7A", "head")
    r.P("mouth_closed", "M 320 480 L 320 492 M 320 492 Q 304 508 288 496 M 320 492 Q 336 508 352 496", "#7A3B12", "head", 5)
    r.P("mouth_open", "M 298 492 Q 320 502 342 492 Q 340 524 320 528 Q 300 524 298 492 Z", "#8E2F38", "head", 0)
    r.P("tongue_open", "M 308 514 Q 320 528 332 514 Q 320 520 308 514 Z", "#F28B9A", "head", 0)
    r.P("mouth_big", "M 288 490 Q 320 502 352 490 Q 350 536 320 542 Q 290 536 288 490 Z", "#8E2F38", "head", 0)
    r.P("tongue_big", "M 304 522 Q 320 540 336 522 Q 320 530 304 522 Z", "#F28B9A", "head", 0)
    # bigodes (3 por lado)
    for side, sgn in (("L", -1), ("R", 1)):
        for i, dy in enumerate((-16, 0, 16)):
            r.P(f"whisker_{side}{i}", f"M {CX + sgn * 84} {472 + dy} L {CX + sgn * 196} {458 + dy * 2}", "#7A3B12", "head", 6)
    # gato sentado = ~48% da altura adulta (era 81% — tamanho de gente)
    rig2, bones2 = transform_rig(r, bones, 0.59, ay=822.0, dy=58.0)
    save("bidu", rig2, bones2, MOUTH)


if __name__ == "__main__":
    ernesto(); clara(); lia(); bidu()
