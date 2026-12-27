#!/usr/bin/env python3
"""Beatriz chibi AUTORADA v3 — formas Bézier orgânicas por peça (sem malha,
sem trace, sem foto): cabelo com brilho/franja recortada, jaqueta preta
sobre vestido verde, membros afunilados curvos, mão mitten com polegar
integrado, boca em 3 estados redesenhados. FK no componente (BeatrizTest).
Saídas: assets/chibi/beatriz-rig.json + beatriz.svg (preview)."""
import json, math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "chibi"
W, Himg, CX = 640, 900, 320
SKIN, HAIR, HAIR_L, DRESS, JACKET, SHOE, INK = "#FFCFB0", "#6B3A24", "#96684A", "#17A589", "#2B2B30", "#7A4A2B", "#33231B"

def M(x, y):
    return [round(x / 100.0, 4), round((Himg - y) / 100.0, 4)]

def ellipse(cx, cy, rx, ry):
    kx, ky = 0.5523 * rx, 0.5523 * ry
    return (f"M {cx - rx:.1f} {cy:.1f} C {cx - rx:.1f} {cy - ky:.1f} {cx - kx:.1f} {cy - ry:.1f} {cx:.1f} {cy - ry:.1f} "
            f"C {cx + kx:.1f} {cy - ry:.1f} {cx + rx:.1f} {cy - ky:.1f} {cx + rx:.1f} {cy:.1f} "
            f"C {cx + rx:.1f} {cy + ky:.1f} {cx + kx:.1f} {cy + ry:.1f} {cx:.1f} {cy + ry:.1f} "
            f"C {cx - kx:.1f} {cy + ry:.1f} {cx - rx:.1f} {cy + ky:.1f} {cx - rx:.1f} {cy:.1f} Z")

def circle(cx, cy, r):
    return ellipse(cx, cy, r, r)

def limb(x1, y1, x2, y2, w1, w2, bend=6):
    """Segmento afunilado com lados curvados (ponta arredondada nos joints)."""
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

parts = []  # (id, d, fill, bone, strokeWidth, strokeColor, opacity)
def P(pid, d, fill, bone, sw=5.0, sc=INK, opacity=1):
    parts.append({"id": pid, "d": d, "fill": fill, "bone": bone, "sw": sw, "sc": sc, "op": opacity})

# cabelo de fundo (torso) com pontas onduladas
P("hair_back",
  "M 320 26 C 448 26 538 126 546 284 C 550 386 530 476 484 526 C 458 556 420 552 398 528 "
  "C 386 514 374 516 362 528 C 330 556 310 556 278 528 C 266 516 254 514 242 528 "
  "C 220 552 182 556 156 526 C 110 476 90 386 94 284 C 102 126 192 26 320 26 Z", HAIR, "torso")
P("hair_back_shine",
  "M 180 120 C 230 70 300 52 360 62 C 310 92 240 108 186 140 C 172 148 166 138 180 120 Z", HAIR_L, "torso", 0)
# pernas (pele afunilada curva, sem contorno) + sapatos mocassim
for side, sgn in (("L", -1), ("R", 1)):
    P(f"leg_upper_{side}", limb(HIPX[side], HIP_Y - 16, KNEEX[side], KNEE_Y + 8, 24, 19, 4), SKIN, f"leg_upper_{side}", 0)
    P(f"shin_{side}", limb(KNEEX[side], KNEE_Y - 6, ANKX[side], ANKLE_Y + 16, 19, 16, 4), SKIN, f"shin_{side}", 0)
    sx = ANKX[side] + sgn * 8
    P(f"shoe_{side}",
      f"M {sx - 54} 854 C {sx - 56} 830 {sx - 30} 820 {sx + 6} 822 C {sx + 38} 824 {sx + 56} 838 {sx + 54} 856 "
      f"C {sx + 40} 874 {sx - 30} 876 {sx - 46} 866 C {sx - 56} 860 {sx - 54} 854 Z", SHOE, f"foot_{side}")
    P(f"sole_{side}", ellipse(sx, 868, 48, 13), "#5E3A20", f"foot_{side}", 0)
# pescoço + sombra do queixo
P("neck", limb(CX, 418, CX, 492, 23, 23, 0), SKIN, "torso", 0)
P("neck_shadow", ellipse(CX, 448, 30, 12), "#E8A37C", "torso", 0)
# saia (pelve) + corpete (torso) + painéis da jaqueta (torso)
P("skirt", "M 224 566 C 212 618 198 662 184 702 Q 320 726 456 702 C 442 662 428 618 416 566 Q 320 588 224 566 Z", DRESS, "pelvis")
P("bodice", "M 232 486 Q 320 454 408 486 C 416 528 422 560 426 594 Q 320 618 214 594 C 218 560 224 528 232 486 Z", DRESS, "torso")
for side, sgn in (("L", -1), ("R", 1)):
    x0 = CX + sgn * 58
    P(f"jacket_{side}",
      f"M {x0 + sgn * 44} 470 C {x0 + sgn * 78} 486 {x0 + sgn * 84} 530 {x0 + sgn * 80} 584 "
      f"C {x0 + sgn * 52} 592 {x0 + sgn * 30} 578 {x0 + sgn * 34} 530 C {x0 + sgn * 30} 500 {x0 + sgn * 26} 484 {x0 + sgn * 44} 470 Z",
      JACKET, "torso")
# orelhas (atrás das mechas)
for side, sgn in (("L", -1), ("R", 1)):
    P(f"ear_{side}", ellipse(CX + sgn * 176, 294, 21, 30), SKIN, "head")
# rosto (bochechas curvas, queixo pequeno)
P("face",
  "M 320 52 C 422 52 494 128 496 234 C 498 332 444 412 360 434 C 338 440 302 440 280 434 "
  "C 196 412 142 332 144 234 C 146 128 218 52 320 52 Z", SKIN, "head")
# mechas laterais onduladas + brilho
for side, sgn in (("L", -1), ("R", 1)):
    cx = CX + sgn * 186
    P(f"hair_lock_{side}",
      f"M {cx - sgn * 30} 150 C {cx - sgn * 58} 240 {cx - sgn * 60} 360 {cx - sgn * 44} 470 "
      f"C {cx - sgn * 30} 528 {cx + sgn * 8} 556 {cx + sgn * 34} 540 C {cx + sgn * 46} 528 {cx + sgn * 34} 500 "
      f"C {cx + sgn * 22} 420 {cx + sgn * 26} 280 {cx + sgn * 6} 190 C {cx - sgn * 2} 162 {cx - sgn * 16} 146 {cx - sgn * 30} 150 Z",
      HAIR, "head")
    P(f"lock_shine_{side}", ellipse(cx + sgn * 14, 300, 13, 74), HAIR_L, "head", 0)
# franja recortada (3 ondulações) + brilho do topo
P("hair_front",
  "M 152 216 C 154 116 224 40 320 36 C 416 40 486 116 488 216 "
  "C 452 172 420 158 384 162 C 396 138 374 116 338 120 C 330 122 310 122 302 120 "
  "C 266 116 244 138 256 162 C 220 158 188 172 152 216 Z", HAIR, "head")
P("fringe_shine",
  "M 210 96 C 250 64 310 54 360 66 C 316 84 258 98 220 122 C 202 132 196 112 210 96 Z", HAIR_L, "head", 0)
# bochechas
for side, sgn in (("L", -1), ("R", 1)):
    P(f"blush_{side}", ellipse(CX + sgn * 110, 354, 31, 18), "#F6A79B", "head", 0, 0.85)
# olhos: esclera / íris marrom / pupila / brilhos / cílios / sobrancelha arqueada
for side, sgn in (("L", -1), ("R", 1)):
    ex, ey = EYE[side]
    P(f"sclera_{side}", ellipse(ex, ey, 52, 58), "#FFFFFF", "head", 4.5)
    P(f"iris_{side}", circle(ex, ey, 37), "#6B4226", "head", 0)
    P(f"pupil_{side}", circle(ex, ey, 21), "#14100E", "head", 0)
    P(f"spark_{side}", circle(ex - 12, ey - 15, 10), "#FFFFFF", "head", 0)
    P(f"spark2_{side}", circle(ex + 13, ey + 12, 4.5), "#FFFFFF", "head", 0)
    P(f"lash_{side}",
      f"M {ex - sgn * 46} {ey - 26} Q {ex - sgn * 12} {ey - 58} {ex + sgn * 34} {ey - 42}",
      "none", "head", 7)
    P(f"brow_{side}",
      f"M {ex - sgn * 40} {ey - 76} Q {ex} {ey - 90} {ex + sgn * 42} {ey - 80}",
      HAIR, "head", 8)
# nariz mínimo (curva)
P("nose", "M 315 334 Q 325 345 319 354", "#D98E63", "head", 4)
# boca em 3 estados redesenhados
P("mouth_closed", "M 292 394 Q 320 408 348 394", "#8E2F38", "head", 5)
P("mouth_open", "M 292 392 Q 320 402 348 392 Q 346 418 320 422 Q 294 418 292 392 Z", "#8E2F38", "head", 0)
P("tongue_open", "M 304 410 Q 320 424 336 410 Q 320 416 304 410 Z", "#F28B9A", "head", 0)
P("mouth_big", "M 282 390 Q 320 402 358 390 Q 356 430 320 438 Q 284 430 282 390 Z", "#8E2F38", "head", 0)
P("teeth_big", "M 292 394 Q 320 404 348 394 Q 346 406 320 408 Q 294 406 292 394 Z", "#FFFFFF", "head", 0)
P("tongue_big", "M 302 420 Q 320 436 338 420 Q 320 428 302 420 Z", "#F28B9A", "head", 0)
# braços DEPOIS do cabelo: pele afunilada curva + manga da jaqueta (torso do braço) + mão mitten c/ polegar
for side, sgn in (("L", -1), ("R", 1)):
    s_, e_, w_, t_ = SH[side], EL[side], WR[side], TIP[side]
    P(f"arm_upper_{side}", limb(lerp(s_, e_, 0.08)[0], lerp(s_, e_, 0.08)[1], lerp(e_, w_, 0.20)[0], lerp(e_, w_, 0.20)[1], 21, 17, 5), SKIN, f"arm_upper_{side}", 0)
    mx, my = lerp(s_, e_, 0.38)
    P(f"sleeve_{side}", limb(s_[0], s_[1] - 10, mx + sgn * 4, my + 6, 30, 24, 5), JACKET, f"arm_upper_{side}")
    P(f"arm_fore_{side}", limb(lerp(e_, w_, -0.16)[0], lerp(e_, w_, -0.16)[1], lerp(w_, t_, 0.36)[0], lerp(w_, t_, 0.36)[1], 17, 14, 5), SKIN, f"arm_fore_{side}", 0)
    hx, hy = lerp(w_, t_, 0.42)
    # mão mitten: blob com polegar integrado (contorno único)
    P(f"hand_{side}",
      f"M {hx - 24} {hy - 6} C {hx - 26} {hy - 26} {hx - 8} {hy - 36} {hx + 12} {hy - 30} "
      f"C {hx + 26} {hy - 22} {hx + 28} {hy + 4} {hx + 18} {hy + 20} "
      f"C {hx + 8} {hy + 34} {hx - 14} {hy + 34} {hx - 22} {hy + 18} "
      f"C {hx - 34} {hy + 14} {hx - 36} {hy - 2} {hx - 24} {hy - 6} Z", SKIN, f"hand_{side}", 0)

svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {Himg}">' + "".join(
    f'<path id="{p["id"]}" d="{p["d"]}" fill="{p["fill"]}" '
    + (f'stroke="{p["sc"]}" stroke-width="{p["sw"]}" stroke-linejoin="round" stroke-linecap="round"' if p["sw"] else 'stroke="none"')
    + (f' opacity="{p["op"]}"' if p["op"] != 1 else "") + "/>"
    for p in parts) + "</svg>"

def ang(a, b):
    return round(math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])), 3)

bone_def = [
    ("pelvis", None, (CX, HIP_Y), (CX, WAIST_Y)),
    ("torso", "pelvis", (CX, WAIST_Y), (CX, NECK_Y)),
    ("head", "torso", (CX, NECK_Y), (CX, 92)),
]
for side in ("L", "R"):
    bone_def.append((f"arm_upper_{side}", "torso", SH[side], EL[side]))
    bone_def.append((f"arm_fore_{side}", f"arm_upper_{side}", EL[side], WR[side]))
    bone_def.append((f"hand_{side}", f"arm_fore_{side}", WR[side], TIP[side]))
for side in ("L", "R"):
    bone_def.append((f"leg_upper_{side}", "pelvis", (HIPX[side], HIP_Y), (KNEEX[side], KNEE_Y)))
    bone_def.append((f"shin_{side}", f"leg_upper_{side}", (KNEEX[side], KNEE_Y), (ANKX[side], ANKLE_Y)))
    bone_def.append((f"foot_{side}", f"shin_{side}", (ANKX[side], ANKLE_Y), TOE[side]))

rig_bones = {}
for nm, par, a, b in bone_def:
    rig_bones[nm] = {"parent": par, "x": a[0], "y": a[1], "rest": ang(a, b),
                     "len": round(math.hypot(b[0] - a[0], b[1] - a[1]), 2)}
out_parts = [{"id": p["id"], "d": p["d"], "fill": p["fill"], "bone": p["bone"],
              "strokeWidth": p["sw"], "strokeColor": p["sc"], "opacity": p["op"]} for p in parts]
rig = {"w": W, "h": Himg, "stroke": INK, "parts": out_parts, "bones": rig_bones,
       "mouthStates": {"closed": ["mouth_closed"], "open": ["mouth_open", "tongue_open"],
                       "big": ["mouth_big", "teeth_big", "tongue_big"]},
       "landmarks": {}}
OUT.mkdir(parents=True, exist_ok=True)
(OUT / "beatriz-rig.json").write_text(json.dumps(rig, ensure_ascii=False))
(OUT / "beatriz.svg").write_text(svg)
print(f"beatriz v3: {len(parts)} peças, {len(rig_bones)} ossos -> assets/chibi/")
