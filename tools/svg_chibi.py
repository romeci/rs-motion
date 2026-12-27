#!/usr/bin/env python3
"""Beatriz chibi AUTORADA v2 em SVG (resultado final limpo).

Formas Bézier lisas modeladas na silhueta aprovada (seed 17), peças por
membro com overlap nos joints; pele SEM contorno (emendas invisíveis),
contorno só em cabelo/rosto/vestido/sapatos. Rig BoneDry FK (bonedry_story).
Saídas: assets/bonedry-src/beatriz.svg + beatriz.bones.json (metros Y-up, ppu=100).
Proporção: total 856px, cabeça (cabelo→queixo) 406px ≈ 2,1 cabeças (chibi extremo)."""
import json, math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "bonedry-src"
W, Himg = 640, 900
CX = 320
SKIN, HAIR, DRESS, SHOE, INK = "#FFCFB0", "#6B3A24", "#17A589", "#7A4A2B", "#33231B"
ST = f'stroke="{INK}" stroke-width="5" stroke-linejoin="round"'
NST = 'stroke="none"'

def M(x, y):
    return [round(x / 100.0, 4), round((Himg - y) / 100.0, 4)]

def ellipse(cx, cy, rx, ry, n=48):
    pts = [f"{cx + rx * math.cos(2 * math.pi * i / n):.1f} {cy + ry * math.sin(2 * math.pi * i / n):.1f}" for i in range(n)]
    return "M " + " L ".join(pts) + " Z"

def circle(cx, cy, r):
    k = 0.5523 * r
    return (f"M {cx - r:.1f} {cy} C {cx - r:.1f} {cy - k:.1f} {cx - k:.1f} {cy - r:.1f} {cx:.1f} {cy - r:.1f} "
            f"C {cx + k:.1f} {cy - r:.1f} {cx + r:.1f} {cy - k:.1f} {cx + r:.1f} {cy} "
            f"C {cx + r:.1f} {cy + k:.1f} {cx + k:.1f} {cy + r:.1f} {cx:.1f} {cy + r:.1f} "
            f"C {cx - k:.1f} {cy + r:.1f} {cx - r:.1f} {cy + k:.1f} {cx - r:.1f} {cy} Z")

def capsule(x1, y1, x2, y2, w1, w2):
    dx, dy = x2 - x1, y2 - y1
    L = max(1e-6, math.hypot(dx, dy)); ux, uy = -dy / L, dx / L
    p = [(x1 + ux * w1, y1 + uy * w1), (x2 + ux * w2, y2 + uy * w2),
         (x2 - ux * w2, y2 - uy * w2), (x1 - ux * w1, y1 - uy * w1)]
    return (f"M {p[0][0]:.1f} {p[0][1]:.1f} L {p[1][0]:.1f} {p[1][1]:.1f} "
            f"Q {x2 + dx / L * w2:.1f} {y2 + dy / L * w2:.1f} {p[2][0]:.1f} {p[2][1]:.1f} "
            f"L {p[3][0]:.1f} {p[3][1]:.1f} Q {x1 - dx / L * w1:.1f} {y1 - dy / L * w1:.1f} {p[0][0]:.1f} {p[0][1]:.1f} Z")

def tapered(x1, y1, x2, y2, w1, w2):
    """Limb segment: lados retos, pontas arredondadas via capsule()."""
    return capsule(x1, y1, x2, y2, w1, w2)

NECK_Y, SHOULDER_Y, WAIST_Y, HIP_Y, KNEE_Y, ANKLE_Y = 430, 475, 575, 605, 725, 822
SH = {"L": (228, 478), "R": (412, 478)}
EL = {"L": (196, 592), "R": (444, 592)}
WR = {"L": (188, 660), "R": (452, 660)}
TIP = {"L": (186, 705), "R": (454, 705)}
HIPX = {"L": 268, "R": 372}
KNEEX = {"L": 260, "R": 380}
ANKX = {"L": 258, "R": 382}
TOE = {"L": (208, 866), "R": (432, 866)}
EYE_CY = 278

parts = []  # (pid, d, fill, bone, styled?)
def P(pid, d, fill, bone, styled=True):
    parts.append((pid, d, fill, bone, styled))

# cabelo de fundo (atrás de tudo)
P("hair_back",
  "M 320 26 C 450 26 538 128 544 285 C 548 390 526 482 476 528 C 440 560 392 544 368 512 "
  "L 272 512 C 248 544 200 560 164 528 C 114 482 92 390 96 285 C 102 128 190 26 320 26 Z",
  HAIR, "torso")
# pernas (pele sem contorno) + sapatos chunky com contorno
for side, sgn in (("L", -1), ("R", 1)):
    P(f"leg_upper_{side}", tapered(HIPX[side], HIP_Y - 14, KNEEX[side], KNEE_Y + 10, 23, 19), SKIN, f"leg_upper_{side}", False)
    P(f"shin_{side}", tapered(KNEEX[side], KNEE_Y - 8, ANKX[side], ANKLE_Y + 14, 19, 16), SKIN, f"shin_{side}", False)
    P(f"shoe_{side}", ellipse(ANKX[side] + sgn * 10, 850, 56, 29), SHOE, f"foot_{side}")
# pescoço (sem contorno, atrás do corpete)
P("neck", capsule(CX, 416, CX, 490, 23, 23), SKIN, "torso", False)
# saia (pelve) depois corpete (torso) sobre ela
P("skirt", "M 222 566 L 418 566 L 456 700 Q 320 724 184 700 Z", DRESS, "pelvis")
P("bodice", "M 230 484 Q 320 452 410 484 L 424 592 Q 320 616 216 592 Z", DRESS, "torso")
# braços: pele (upper com aba no antebraço, fore com aba na mão) + manga por cima
for side, sgn in (("L", -1), ("R", 1)):
    sx, sy = SH[side]; ex, ey = EL[side]; wx, wy = WR[side]; tx, ty = TIP[side]
    # aba além do cotovelo (20px ao longo do antebraço) fica sob o fore
    P(f"arm_upper_{side}", tapered(sx - sgn * 4, sy + 4, ex + (wx - ex) * 0.18, ey + (wy - ey) * 0.18, 21, 18), SKIN, f"arm_upper_{side}", False)
    mx, my = (sx + ex) / 2 + sgn * 6, (sy + ey) / 2 + 8
    P(f"sleeve_{side}", capsule(sx, sy - 6, mx, my, 33, 29), DRESS, f"arm_upper_{side}")
    P(f"arm_fore_{side}", tapered(ex - (wx - ex) * 0.22, ey - (wy - ey) * 0.22, wx + (tx - wx) * 0.35, wy + (ty - wy) * 0.35, 18, 15), SKIN, f"arm_fore_{side}", False)
    P(f"hand_{side}", ellipse(wx + sgn * 1, wy + 27, 25, 32), SKIN, f"hand_{side}", False)
    P(f"thumb_{side}", ellipse(wx - sgn * 21, wy + 16, 11, 15), SKIN, f"hand_{side}", False)
# orelhas, rosto, mechas, franja
for side, sgn in (("L", -1), ("R", 1)):
    P(f"ear_{side}", ellipse(CX + sgn * 172, 292, 21, 30), SKIN, "head")
P("face",
  "M 320 58 C 420 58 492 130 494 235 C 496 335 440 415 355 435 C 335 441 305 441 285 435 "
  "C 200 415 144 335 146 235 C 148 130 220 58 320 58 Z", SKIN, "head")
for side, sgn in (("L", -1), ("R", 1)):
    P(f"hair_lock_{side}", ellipse(CX + sgn * 182, 362, 52, 188), HAIR, "head")
P("hair_front",
  "M 152 212 C 152 118 222 38 320 34 C 418 38 488 118 488 212 "
  "C 430 166 382 154 320 158 C 258 162 210 166 152 212 Z", HAIR, "head")
# bochechas (sem contorno)
for side, sgn in (("L", -1), ("R", 1)):
    P(f"blush_{side}", ellipse(CX + sgn * 108, 350, 30, 18), "#F6A79B", "head", False)
# olhos: esclera com contorno, pupila sólida, brilho
for side, sgn in (("L", -1), ("R", 1)):
    ex = CX + sgn * 92
    P(f"sclera_{side}", circle(ex, EYE_CY, 52), "#FFFFFF", "head")
    P(f"pupil_{side}", circle(ex, EYE_CY, 38), "#14100E", "head", False)
    P(f"spark_{side}", circle(ex - 11, EYE_CY - 14, 10), "#FFFFFF", "head", False)
    P(f"brow_{side}", capsule(ex - sgn * 38, EYE_CY - 76, ex + sgn * 40, EYE_CY - 86, 6, 5), HAIR, "head", False)
# nariz mínimo + boca aberta + língua (sem contorno)
P("nose", ellipse(CX, 338, 7, 5), "#E8A37C", "head", False)
P("mouth", "M 284 384 Q 320 432 356 384 Q 320 398 284 384 Z", "#8E2F38", "head", False)
P("tongue", "M 298 404 Q 320 428 342 404 Q 320 414 298 404 Z", "#F28B9A", "head", False)

svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {Himg}">' + "".join(
    f'<path id="{pid}" d="{d}" fill="{fill}" {ST if styled else NST}/>' for pid, d, fill, _b, styled in parts) + "</svg>"
(OUT / "beatriz.svg").write_text(svg)

bones = [
    ("pelvis", None, (CX, HIP_Y), (CX, WAIST_Y)),
    ("torso", "pelvis", (CX, WAIST_Y), (CX, NECK_Y)),
    ("head", "torso", (CX, NECK_Y), (CX, 92)),
]
for side in ("L", "R"):
    bones.append((f"arm_upper_{side}", "torso", SH[side], EL[side]))
    bones.append((f"arm_fore_{side}", f"arm_upper_{side}", EL[side], WR[side]))
    bones.append((f"hand_{side}", f"arm_fore_{side}", WR[side], TIP[side]))
for side in ("L", "R"):
    bones.append((f"leg_upper_{side}", "pelvis", (HIPX[side], HIP_Y), (KNEEX[side], KNEE_Y)))
    bones.append((f"shin_{side}", f"leg_upper_{side}", (KNEEX[side], KNEE_Y), (ANKX[side], ANKLE_Y)))
    bones.append((f"foot_{side}", f"shin_{side}", (ANKX[side], ANKLE_Y), TOE[side]))
spec_bones = [{"name": nm, "parent": par, "head_m": M(h[0], h[1]), "tail_m": M(t[0], t[1])} for nm, par, h, t in bones]
binds = {pid: [bone] for pid, _d, _f, bone, _s in parts}
head_frac = round((NECK_Y - 24) / (880 - 24), 3)
(OUT / "beatriz.bones.json").write_text(json.dumps(
    {"bones": spec_bones, "binds": binds, "mouth_parts": ["mouth", "tongue"],
     "H": round((880 - 24) / 100, 3), "headFrac": head_frac}, indent=1))
print(f"beatriz chibi autorada v2: {len(parts)} peças, {len(bones)} ossos, headFrac={head_frac} -> beatriz.svg")
